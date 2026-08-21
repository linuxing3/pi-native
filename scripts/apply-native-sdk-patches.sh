#!/usr/bin/env bash
# Apply local patches to node_modules/@native-sdk/cli.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PKG="$ROOT/node_modules/@native-sdk/cli"
COFF_TARGET="$PKG/build/app.zig"
COFF_PATCH="$ROOT/patches/@native-sdk+cli+0.9.5.patch"
A11Y_PATCH="$ROOT/patches/@native-sdk+cli+0.9.5-a11y-focus.patch"

if [[ ! -d "$PKG" ]]; then
  echo "skip: $PKG missing (run npm ci first)" >&2
  exit 0
fi

if ! command -v patch >/dev/null 2>&1; then
  echo "patch(1) required" >&2
  exit 1
fi

if [[ -f "$COFF_TARGET" ]]; then
  if grep -q 'Windows/COFF cannot fold multiple inputs into one object' "$COFF_TARGET"; then
    echo "native-sdk Windows COFF patch already applied"
  else
    (cd "$PKG" && patch -p1 --forward --batch < "$COFF_PATCH")
    echo "applied native-sdk Windows COFF patch"
  fi
fi

EVENTS="$PKG/src/runtime/canvas_widget_events.zig"
if [[ -f "$EVENTS" ]]; then
  if grep -q 'Only republish a11y when the focused widget changes' "$EVENTS"; then
    echo "native-sdk a11y-focus patch already applied"
  else
    (cd "$PKG" && patch -p1 --forward --batch < "$A11Y_PATCH")
    echo "applied native-sdk a11y-focus patch"
  fi
fi
