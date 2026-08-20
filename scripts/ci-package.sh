#!/usr/bin/env bash
# Package zig-out binary (+ bridge) for CI / GitHub Releases.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

ARTIFACT="${ARTIFACT:?set ARTIFACT e.g. linux-x64}"
PLATFORM="${PLATFORM:?set PLATFORM linux|macos|windows}"
VERSION="${VERSION:-}"
if [[ -z "$VERSION" ]]; then
  VERSION="$(node -p "require('./app.json').version")"
fi

mkdir -p dist
STAGE="dist/stage-${ARTIFACT}"
rm -rf "$STAGE"
mkdir -p "$STAGE"

BIN_DIR="zig-out/bin"
if [[ -x "$BIN_DIR/pi-native.exe" ]]; then
  BIN="$BIN_DIR/pi-native.exe"
elif [[ -x "$BIN_DIR/pi-native" ]]; then
  BIN="$BIN_DIR/pi-native"
else
  echo "missing binary under $BIN_DIR" >&2
  ls -la "$BIN_DIR" >&2 || true
  exit 1
fi

# Prefer native package when available; fall back to a portable layout.
packaged=0
case "$PLATFORM" in
  macos)
    if npx --no-install native package --target macos --signing adhoc --archive --output "$STAGE" 2>"$STAGE/package.err"; then
      packaged=1
    else
      echo "native package macos failed; using portable layout" >&2
      cat "$STAGE/package.err" >&2 || true
    fi
    ;;
  linux)
    if npx --no-install native package --target linux --output "$STAGE" 2>"$STAGE/package.err"; then
      packaged=1
    else
      echo "native package linux failed; using portable layout" >&2
      cat "$STAGE/package.err" >&2 || true
    fi
    ;;
  windows)
    if npx --no-install native package --target windows --output "$STAGE" 2>"$STAGE/package.err"; then
      packaged=1
    else
      echo "native package windows failed; using portable layout" >&2
      cat "$STAGE/package.err" >&2 || true
    fi
    ;;
esac

if [[ "$packaged" -eq 0 ]]; then
  mkdir -p "$STAGE/bin" "$STAGE/scripts"
  cp -a "$BIN" "$STAGE/bin/"
  cp -a scripts/pi_bridge.py "$STAGE/scripts/"
  cat > "$STAGE/README.txt" <<EOF
Pi Native ${VERSION} (${ARTIFACT})

1. Keep this directory intact (bin/ + scripts/).
2. export PI_NATIVE_ROOT=/path/to/this/directory
3. Ensure \`pi\` and \`python3\` are on PATH.
4. Run: ./bin/pi-native   (or pi-native.exe on Windows)
EOF
fi

# Always ensure the Python bridge is present for CLI-driven sessions.
if [[ ! -f "$STAGE/scripts/pi_bridge.py" ]]; then
  mkdir -p "$STAGE/scripts"
  cp -a scripts/pi_bridge.py "$STAGE/scripts/"
fi

OUT_BASE="dist/pi-native-${VERSION}-${ARTIFACT}"
rm -f "${OUT_BASE}".* dist/pi-native-"${ARTIFACT}".*

archive_stage() {
  local ext="$1"
  case "$ext" in
    zip)
      if command -v zip >/dev/null 2>&1; then
        (cd dist && zip -r "pi-native-${VERSION}-${ARTIFACT}.zip" "stage-${ARTIFACT}")
      else
        (cd dist && powershell.exe -NoProfile -Command "Compress-Archive -Path 'stage-${ARTIFACT}' -DestinationPath 'pi-native-${VERSION}-${ARTIFACT}.zip'")
      fi
      cp "dist/pi-native-${VERSION}-${ARTIFACT}.zip" "dist/pi-native-${ARTIFACT}.zip"
      ;;
    tar.gz)
      (cd dist && tar -czf "pi-native-${VERSION}-${ARTIFACT}.tar.gz" "stage-${ARTIFACT}")
      cp "dist/pi-native-${VERSION}-${ARTIFACT}.tar.gz" "dist/pi-native-${ARTIFACT}.tar.gz"
      ;;
  esac
}

case "$PLATFORM" in
  windows)
    archive_stage zip
    ;;
  macos)
    if compgen -G "$STAGE"/*.dmg >/dev/null; then
      cp "$STAGE"/*.dmg "${OUT_BASE}.dmg"
      cp "${OUT_BASE}.dmg" "dist/pi-native-${ARTIFACT}.dmg"
    else
      # Bundle .app tree or portable layout
      archive_stage zip
    fi
    ;;
  *)
    archive_stage tar.gz
    ;;
esac

rm -rf "$STAGE"
echo "Packaged:"
ls -la dist/
