#!/usr/bin/env bash
# Windows-friendly native build: workspace TEMP + retries for scriptc EPERM.
set -euo pipefail

ROOT="${GITHUB_WORKSPACE:-$(pwd)}"
mkdir -p "$ROOT/.tmp" "$ROOT/.zig-cache"

# Keep scriptc's mkdtemp(os.tmpdir()) off Defender-hot system Temp.
export TMPDIR="$ROOT/.tmp"
export TMP="$ROOT/.tmp"
export TEMP="$ROOT/.tmp"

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
echo "TMPDIR=$TMPDIR"

attempts="${NATIVE_BUILD_ATTEMPTS:-3}"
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
  rm -rf "$ROOT/.tmp"/* "$ROOT/.native/build" 2>/dev/null || true
  # Keep zig package cache; drop object temps that may be locked.
  find "$ROOT/.tmp" -mindepth 1 -delete 2>/dev/null || true
  mkdir -p "$ROOT/.tmp"
  n=$((n + 1))
  sleep 2
done
