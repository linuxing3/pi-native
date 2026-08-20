#!/usr/bin/env bash
# Windows-friendly native build: workspace TEMP + retries for scriptc EPERM.
set -euo pipefail

ROOT="${GITHUB_WORKSPACE:-$(pwd)}"
# Prefer a short path on Windows (Defender + MAX_PATH quirks).
if [[ "${RUNNER_OS:-}" == "Windows" ]]; then
  ROOT_WIN="$(cygpath -w "$ROOT" 2>/dev/null || echo "$ROOT")"
  TMP_ROOT="${ROOT}/.tmp"
  mkdir -p "$TMP_ROOT"
  # Node os.tmpdir() on Windows reads TMP then TEMP (not TMPDIR).
  export TMP="$TMP_ROOT"
  export TEMP="$TMP_ROOT"
  export TMPDIR="$TMP_ROOT"
  # Also clear user temp leftovers that may still be referenced.
  export USERPROFILE_TMP="$TMP_ROOT"
else
  mkdir -p "$ROOT/.tmp" "$ROOT/.zig-cache"
  export TMPDIR="$ROOT/.tmp"
  export TMP="$ROOT/.tmp"
  export TEMP="$ROOT/.tmp"
fi

mkdir -p "$ROOT/.zig-cache"

# Prefer LLVM clang when install-llvm-action set LLVM_PATH.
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
echo "TMP=$TMP"
echo "TEMP=$TEMP"
node -e "console.log('node.tmpdir='+require('os').tmpdir())"

attempts="${NATIVE_BUILD_ATTEMPTS:-5}"
n=1
while true; do
  echo "::group::native build attempt ${n}/${attempts}"
  set +e
  npx --no-install native build --yes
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
  # Drop temp objects; ignore busy files.
  find "$ROOT/.tmp" -mindepth 1 -delete 2>/dev/null || true
  mkdir -p "$ROOT/.tmp"
  n=$((n + 1))
  sleep $((n * 2))
done
