#!/usr/bin/env bash
# One-shot build under NixOS enter (GTK4 + stub-ld wrap).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
export HOME="${HOME:-/home/Designers}"
export PI_NATIVE_ROOT="$ROOT"
export NATIVE_SDK_PATH="$ROOT/node_modules/@native-sdk/cli"

GLIBC="$(nix eval --raw nixpkgs#glibc.outPath)"
GLIBC_LD="$GLIBC/lib/ld-linux-aarch64.so.1"
NATIVE="$ROOT/node_modules/@native-sdk/cli-linux-arm64-gnu/bin/native"
if [ ! -x "$NATIVE" ]; then
  NATIVE="$ROOT/node_modules/@native-sdk/cli/node_modules/@native-sdk/cli-linux-arm64-gnu/bin/native"
fi

wrap() {
  "$GLIBC_LD" --library-path "$GLIBC/lib" "$NATIVE" "$@"
}

mapfile -t LFLAGS < <(pkg-config --libs-only-L gtk4 | tr ' ' '\n' | sed 's/^-L//' | grep -v '^$' || true)
LIBPATH=$(IFS=:; echo "${LFLAGS[*]}")
export LIBRARY_PATH="${LIBPATH}:$GLIBC/lib"
export LD_LIBRARY_PATH="${LIBPATH}:$GLIBC/lib:${LD_LIBRARY_PATH:-}"

echo "gtk4=$(pkg-config --modversion gtk4)"
wrap --version
wrap check
wrap build --yes
echo BUILD_OK
test -x "$ROOT/zig-out/bin/pi-native" && ls -la "$ROOT/zig-out/bin/pi-native"
