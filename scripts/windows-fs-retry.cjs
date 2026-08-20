// Patch fs unlink/rm/rename with short retries — scriptc hits EPERM on Windows
// when Defender/indexer still holds clang's .o.tmp during atomic publish.
"use strict";

const fs = require("node:fs");
const fsp = require("node:fs/promises");

const MAX_TRIES = 12;
const BASE_MS = 40;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryable(err) {
  if (!err || typeof err !== "object") return false;
  const code = err.code;
  return code === "EPERM" || code === "EACCES" || code === "EBUSY";
}

function wrapSync(fn) {
  return function patched(...args) {
    let last;
    for (let i = 0; i < MAX_TRIES; i++) {
      try {
        return fn.apply(this, args);
      } catch (err) {
        last = err;
        if (!isRetryable(err) || i === MAX_TRIES - 1) throw err;
        const wait = BASE_MS * (i + 1);
        const end = Date.now() + wait;
        while (Date.now() < end) {
          /* busy wait — sync APIs cannot sleep */
        }
      }
    }
    throw last;
  };
}

function wrapAsync(fn) {
  return async function patched(...args) {
    let last;
    for (let i = 0; i < MAX_TRIES; i++) {
      try {
        return await fn.apply(this, args);
      } catch (err) {
        last = err;
        if (!isRetryable(err) || i === MAX_TRIES - 1) throw err;
        await sleep(BASE_MS * (i + 1));
      }
    }
    throw last;
  };
}

for (const name of ["unlinkSync", "rmSync", "renameSync", "rmdirSync"]) {
  if (typeof fs[name] === "function") {
    fs[name] = wrapSync(fs[name]);
  }
}

for (const name of ["unlink", "rm", "rename", "rmdir"]) {
  if (typeof fsp[name] === "function") {
    fsp[name] = wrapAsync(fsp[name]);
  }
}

process.stderr.write("[windows-fs-retry] installed unlink/rm/rename retries\n");
