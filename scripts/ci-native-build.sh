#!/usr/bin/env bash
# native build wrapper for CI. Optional TARGET=x86_64-windows-gnu for cross builds.
set -euo pipefail

ROOT="${GITHUB_WORKSPACE:-$(pwd)}"
mkdir -p "$ROOT/.tmp" "$ROOT/.zig-cache"

export TMPDIR="${TMPDIR:-$ROOT/.tmp}"
export TMP="${TMP:-$ROOT/.tmp}"
export TEMP="${TEMP:-$ROOT/.tmp}"
mkdir -p "$TMP"

if [[ -n "${LLVM_PATH:-}" ]]; then
  if [[ -x "${LLVM_PATH}/bin/clang.exe" ]]; then
    export PATH="${LLVM_PATH}/bin:${PATH}"
    export CC="${LLVM_PATH}/bin/clang.exe"
  elif [[ -x "${LLVM_PATH}/bin/clang" ]]; then
    export PATH="${LLVM_PATH}/bin:${PATH}"
    export CC="${LLVM_PATH}/bin/clang"
  fi
fi

echo "zig=$(command -v zig || true) $(zig version 2>/dev/null || true)"
echo "clang=$(command -v clang || command -v clang.exe || true)"
echo "TMP=$TMP TEMP=$TEMP TMPDIR=$TMPDIR"
node -e "console.log('node.tmpdir='+require('os').tmpdir())"

build_args=(build --yes)
if [[ -n "${TARGET:-}" ]]; then
  echo "cross-target=${TARGET}"
  build_args+=(-Dtarget="${TARGET}")
fi

attempts="${NATIVE_BUILD_ATTEMPTS:-3}"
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
