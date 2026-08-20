#!/usr/bin/env bash
# Apply local patches to node_modules/@native-sdk/cli (Windows COFF workaround).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TARGET="$ROOT/node_modules/@native-sdk/cli/build/app.zig"
PATCH="$ROOT/patches/@native-sdk+cli+0.9.5.patch"

if [[ ! -f "$TARGET" ]]; then
  echo "skip: $TARGET missing (run npm ci first)" >&2
  exit 0
fi

if grep -q 'Windows/COFF cannot fold multiple inputs into one object' "$TARGET"; then
  echo "native-sdk Windows COFF patch already applied"
  exit 0
fi

if ! command -v patch >/dev/null 2>&1; then
  echo "patch(1) required to apply $PATCH" >&2
  exit 1
fi

# patch -p1 from package root
(
  cd "$ROOT/node_modules/@native-sdk/cli"
  patch -p1 --forward --batch < "$PATCH"
)
echo "applied native-sdk Windows COFF patch"
