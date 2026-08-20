#!/usr/bin/env bash
# native build wrapper for CI.
set -euo pipefail

ROOT="${GITHUB_WORKSPACE:-$(pwd)}"
mkdir -p "$ROOT/.tmp" "$ROOT/.zig-cache"

export TMPDIR="${TMPDIR:-$ROOT/.tmp}"
export TMP="${TMP:-$ROOT/.tmp}"
export TEMP="${TEMP:-$ROOT/.tmp}"
mkdir -p "$TMP"

if [[ "${RUNNER_OS:-}" == "Windows" ]]; then
  # LLVM clang on Windows lacks POSIX ssize_t used by scriptc runtime headers.
  # Zig's bundled mingw toolchain is the supported Windows driver.
  export SCRIPTC_CC=zigcc
  unset CC || true

  RETRY_JS="$ROOT/scripts/windows-fs-retry.cjs"
  if [[ -f "$RETRY_JS" ]]; then
    if command -v cygpath >/dev/null 2>&1; then
      RETRY_JS="$(cygpath -m "$RETRY_JS")"
    fi
    export NODE_OPTIONS="${NODE_OPTIONS:+${NODE_OPTIONS} }--require=${RETRY_JS}"
  fi
fi

echo "zig=$(command -v zig || true) $(zig version 2>/dev/null || true)"
echo "SCRIPTC_CC=${SCRIPTC_CC:-}"
echo "TMP=$TMP TEMP=$TEMP TMPDIR=$TMPDIR"
echo "NODE_OPTIONS=${NODE_OPTIONS:-}"
node -e "console.log('node.tmpdir='+require('os').tmpdir())"

build_args=(build --yes)
if [[ -n "${TARGET:-}" ]]; then
  echo "cross-target=${TARGET}"
  build_args+=(-Dtarget="${TARGET}")
fi

attempts="${NATIVE_BUILD_ATTEMPTS:-5}"
n=1
while true; do
  echo "::group::native build attempt ${n}/${attempts}"
  set +e
  npx --no-install native "${build_args[@]}"
  ec=$?
  set -e
  echo "::endgroup::"
  if [[ "$ec" -eq 0 ]]; then
    exit 0
  fi
  if [[ "$n" -ge "$attempts" ]]; then
    echo "native build failed after ${attempts} attempts (exit ${ec})" >&2
    exit "$ec"
  fi
  echo "native build failed (exit ${ec}); clearing caches and retrying..." >&2
  rm -rf "$ROOT/.native/build" 2>/dev/null || true
  find "$ROOT/.tmp" -mindepth 1 -delete 2>/dev/null || true
  mkdir -p "$ROOT/.tmp"
  n=$((n + 1))
  sleep $((n * 2))
done
