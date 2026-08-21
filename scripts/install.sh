#!/usr/bin/env bash
# One-key installer for Pi Native (Linux + macOS).
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/linuxing3/pi-native/main/scripts/install.sh | bash
#   PI_NATIVE_VERSION=0.2.3 bash scripts/install.sh
set -euo pipefail

REPO="${PI_NATIVE_REPO:-linuxing3/pi-native}"
PREFIX="${PI_NATIVE_PREFIX:-$HOME/.local}"
SHARE_DIR="${PREFIX}/share/pi-native"
BIN_DIR="${PREFIX}/bin"
TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/pi-native-install.XXXXXX")"
trap 'rm -rf "$TMP_DIR"' EXIT

need() {
  command -v "$1" >/dev/null 2>&1 || {
    echo "error: need \`$1\` on PATH" >&2
    exit 1
  }
}

need curl
need tar
need uname

os="$(uname -s | tr '[:upper:]' '[:lower:]')"
arch="$(uname -m)"
case "$os" in
  linux) os_key=linux ;;
  darwin) os_key=macos ;;
  *)
    echo "error: unsupported OS '$os' (use install.ps1 on Windows)" >&2
    exit 1
    ;;
esac
case "$arch" in
  x86_64|amd64) arch_key=x64 ;;
  aarch64|arm64) arch_key=arm64 ;;
  *)
    echo "error: unsupported arch '$arch'" >&2
    exit 1
    ;;
esac

ARTIFACT="${os_key}-${arch_key}"
if [[ "$ARTIFACT" == "macos-x64" ]]; then
  echo "error: macOS Intel builds are not published yet (need macos-arm64)" >&2
  exit 1
fi

api="https://api.github.com/repos/${REPO}/releases"
if [[ -n "${PI_NATIVE_VERSION:-}" ]]; then
  ver="${PI_NATIVE_VERSION#v}"
  tag="v${ver}"
  echo "Resolving release ${tag}…"
  release_json="$(curl -fsSL "${api}/tags/${tag}")"
else
  echo "Resolving latest release…"
  release_json="$(curl -fsSL "${api}/latest")"
  tag="$(printf '%s' "$release_json" | sed -n 's/.*"tag_name":[[:space:]]*"\([^"]*\)".*/\1/p' | head -1)"
  ver="${tag#v}"
fi

if [[ -z "${tag:-}" || -z "${ver:-}" ]]; then
  echo "error: could not resolve release tag" >&2
  exit 1
fi

# Prefer versioned asset, then unversioned alias.
asset_name=""
ext=""
for candidate in \
  "pi-native-${ver}-${ARTIFACT}.tar.gz" \
  "pi-native-${ARTIFACT}.tar.gz" \
  "pi-native-${ver}-${ARTIFACT}.zip" \
  "pi-native-${ARTIFACT}.zip" \
  "pi-native-${ver}-${ARTIFACT}.dmg"
do
  if printf '%s' "$release_json" | grep -Fq "\"name\": \"${candidate}\""; then
    asset_name="$candidate"
    case "$candidate" in
      *.tar.gz) ext=tar.gz ;;
      *.zip) ext=zip ;;
      *.dmg) ext=dmg ;;
    esac
    break
  fi
done

if [[ -z "$asset_name" ]]; then
  echo "error: no asset for ${ARTIFACT} in ${tag}" >&2
  echo "Available assets:" >&2
  printf '%s' "$release_json" | sed -n 's/.*"name":[[:space:]]*"\(pi-native[^"]*\)".*/  \1/p' | sort -u >&2 || true
  exit 1
fi

if [[ "$ext" == "zip" ]]; then
  need unzip
fi

download_url="https://github.com/${REPO}/releases/download/${tag}/${asset_name}"
sums_url="https://github.com/${REPO}/releases/download/${tag}/SHA256SUMS.txt"
archive="${TMP_DIR}/${asset_name}"

echo "Downloading ${asset_name}…"
curl -fsSL "$download_url" -o "$archive"

if curl -fsSL "$sums_url" -o "${TMP_DIR}/SHA256SUMS.txt" 2>/dev/null; then
  echo "Verifying SHA256…"
  if command -v sha256sum >/dev/null 2>&1; then
    (cd "$TMP_DIR" && sha256sum -c --ignore-missing SHA256SUMS.txt)
  elif command -v shasum >/dev/null 2>&1; then
    expected="$(awk -v f="$asset_name" '$2 == f { print $1; exit }' "${TMP_DIR}/SHA256SUMS.txt")"
    actual="$(shasum -a 256 "$archive" | awk '{ print $1 }')"
    if [[ -n "$expected" && "$expected" != "$actual" ]]; then
      echo "error: checksum mismatch for ${asset_name}" >&2
      exit 1
    fi
    echo "${asset_name}: OK"
  else
    echo "warning: no sha256 tool; skipping checksum" >&2
  fi
else
  echo "warning: SHA256SUMS.txt missing; skipping checksum" >&2
fi

stage="${TMP_DIR}/stage"
mkdir -p "$stage"
case "$ext" in
  tar.gz)
    tar -xzf "$archive" -C "$stage"
    ;;
  zip)
    unzip -q "$archive" -d "$stage"
    ;;
  dmg)
    echo "error: DMG assets need manual install; download from Releases" >&2
    exit 1
    ;;
esac

# Find the directory that contains bin/pi-native (portable layout).
bin_file="$(find "$stage" \( -type f -o -type l \) \( -name pi-native -o -name pi-native.exe \) 2>/dev/null | while read -r p; do
  case "$p" in
    */bin/pi-native|*/bin/pi-native.exe) echo "$p"; break ;;
  esac
done | head -1)"
app_root=""
if [[ -n "$bin_file" ]]; then
  app_root="$(dirname "$(dirname "$bin_file")")"
fi
if [[ -z "$app_root" ]]; then
  app_root="$(find "$stage" -mindepth 1 -maxdepth 1 -type d | head -1)"
fi
if [[ -z "$app_root" || ( ! -e "${app_root}/bin/pi-native" && ! -e "${app_root}/bin/pi-native.exe" ) ]]; then
  echo "error: archive did not contain bin/pi-native" >&2
  find "$stage" -maxdepth 3 -print >&2 || true
  exit 1
fi

echo "Installing to ${SHARE_DIR}…"
mkdir -p "$SHARE_DIR" "$BIN_DIR"
# Replace previous install atomically-ish
rm -rf "${SHARE_DIR}.new"
mkdir -p "${SHARE_DIR}.new"
cp -a "$app_root"/. "${SHARE_DIR}.new/"
rm -rf "${SHARE_DIR}.old"
if [[ -d "$SHARE_DIR" ]]; then
  mv "$SHARE_DIR" "${SHARE_DIR}.old"
fi
mv "${SHARE_DIR}.new" "$SHARE_DIR"
rm -rf "${SHARE_DIR}.old"

launcher="${BIN_DIR}/pi-native"
cat > "$launcher" <<EOF
#!/usr/bin/env bash
set -euo pipefail
export PI_NATIVE_ROOT="${SHARE_DIR}"
exec "\${PI_NATIVE_ROOT}/bin/pi-native" "\$@"
EOF
chmod +x "$launcher"
chmod +x "${SHARE_DIR}/bin/pi-native" 2>/dev/null || true

echo
echo "Installed Pi Native ${tag} (${ARTIFACT})"
echo "  app:      ${SHARE_DIR}"
echo "  launcher: ${launcher}"
echo "  PI_NATIVE_ROOT is set by the launcher"
echo

if ! command -v pi >/dev/null 2>&1; then
  echo "warning: \`pi\` not found on PATH — install https://github.com/earendil-works/pi" >&2
fi
if ! command -v python3 >/dev/null 2>&1; then
  echo "warning: \`python3\` not found on PATH — required for the session bridge" >&2
fi

case ":$PATH:" in
  *":${BIN_DIR}:"*) ;;
  *)
    echo "Add to your shell profile if needed:"
    echo "  export PATH=\"${BIN_DIR}:\$PATH\""
    ;;
esac

echo "Run:  pi-native"
