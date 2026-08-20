#!/usr/bin/env bash
# Build/run pi-native under NixOS (or any host with nix + GTK4).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export PI_NATIVE_ROOT="$ROOT"
export NIX_CONFIG="${NIX_CONFIG:-experimental-features = nix-command flakes}"
export NIX_PATH="${NIX_PATH:-nixpkgs=flake:nixpkgs}"
export HOME="${HOME:-/home/Designers}"
export DISPLAY="${DISPLAY:-:0}"
export LC_ALL="${LC_ALL:-C}"
export LANG="${LANG:-C}"

cd "$ROOT"

ensure_native() {
  if command -v native >/dev/null 2>&1; then
    return 0
  fi
  if [ ! -x "$ROOT/node_modules/@native-sdk/cli-linux-arm64-gnu/bin/native" ] \
    && [ ! -d "$ROOT/node_modules/@native-sdk/cli" ]; then
    npm install @native-sdk/cli@0.9.5 --no-fund --no-audit
  fi
  GLIBC="$(nix eval --raw nixpkgs#glibc.outPath)"
  GLIBC_LD="$GLIBC/lib/ld-linux-aarch64.so.1"
  mkdir -p "$ROOT/bin"
  cat > "$ROOT/bin/native" <<EOF
#!/usr/bin/env bash
set -euo pipefail
HERE="$ROOT"
export NATIVE_SDK_PATH="\$HERE/node_modules/@native-sdk/cli"
BIN="\$HERE/node_modules/@native-sdk/cli-linux-arm64-gnu/bin/native"
if [ ! -x "\$BIN" ]; then
  BIN="\$HERE/node_modules/@native-sdk/cli/node_modules/@native-sdk/cli-linux-arm64-gnu/bin/native"
fi
exec "$GLIBC_LD" --library-path "$GLIBC/lib" "\$BIN" "\$@"
EOF
  chmod +x "$ROOT/bin/native"
  export PATH="$ROOT/bin:$PATH"
}

run_dev() {
  ensure_native
  echo "PI_NATIVE_ROOT=$PI_NATIVE_ROOT"
  echo "gtk4=$(pkg-config --modversion gtk4)"
  native --version
  mapfile -t LFLAGS < <(pkg-config --libs-only-L gtk4 | tr ' ' '\n' | sed 's/^-L//' | grep -v '^$' || true)
  LIBPATH=$(IFS=:; echo "${LFLAGS[*]}")
  GLIBC_LIB="$(dirname "$(ldd "$(command -v cat)" | awk '/libc.so.6/{print $3}')")"
  export LIBRARY_PATH="${LIBPATH}:$GLIBC_LIB"
  export LD_LIBRARY_PATH="${LIBPATH}:$GLIBC_LIB:${LD_LIBRARY_PATH:-}"
  native check
  exec native dev --yes
}

if command -v pkg-config >/dev/null 2>&1 && pkg-config --exists gtk4 2>/dev/null; then
  run_dev
fi

exec nix-shell -I nixpkgs=flake:nixpkgs -p nodejs_24 gtk4 pkg-config clang --run \
  "cd '$ROOT' && export PI_NATIVE_ROOT='$ROOT' HOME='$HOME' DISPLAY='$DISPLAY' && bash '$ROOT/scripts/nixos-dev.sh'"
