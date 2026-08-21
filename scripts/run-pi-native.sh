#!/usr/bin/env bash
# Run the locally built binary with Nix GTK4/glibc (UOS host glibc is too old).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export PI_NATIVE_ROOT="$ROOT"
export DISPLAY="${DISPLAY:-:0}"
exec nix-shell -I nixpkgs=flake:nixpkgs -p gtk4 pkg-config --run \
  "cd '$ROOT' && export PI_NATIVE_ROOT='$ROOT' DISPLAY='$DISPLAY' && \
   mapfile -t LFLAGS < <(pkg-config --libs-only-L gtk4 | tr ' ' '\n' | sed 's/^-L//' | grep -v '^$' || true); \
   LIBPATH=\$(IFS=:; echo \"\${LFLAGS[*]}\"); \
   GLIBC=\$(nix eval --raw nixpkgs#glibc.outPath); \
   export LD_LIBRARY_PATH=\"\${LIBPATH}:\$GLIBC/lib:\${LD_LIBRARY_PATH:-}\"; \
   exec '$ROOT/zig-out/bin/pi-native' \"\$@\""
