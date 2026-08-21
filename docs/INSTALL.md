# Install Pi Native

## One-key install

Detects OS/arch, downloads the matching GitHub Release, verifies `SHA256SUMS` when present, and installs under **`~/.local`**:

| | Path |
| --- | --- |
| App | `~/.local/share/pi-native` |
| Launcher | `~/.local/bin/pi-native` (`.cmd` / `.ps1` on Windows) |

**Linux / macOS**

```sh
curl -fsSL https://raw.githubusercontent.com/linuxing3/pi-native/main/scripts/install.sh | bash
```

**Windows (PowerShell)**

```powershell
irm https://raw.githubusercontent.com/linuxing3/pi-native/main/scripts/install.ps1 | iex
```

Then ensure `~/.local/bin` is on `PATH` (the Windows script adds the User PATH for you) and run:

```sh
pi-native
```

Options:

```sh
# Pin a version
PI_NATIVE_VERSION=0.2.3 bash scripts/install.sh

# Custom prefix (still uses share/pi-native + bin under it)
PI_NATIVE_PREFIX="$HOME/.local" bash scripts/install.sh
```

```powershell
$env:PI_NATIVE_VERSION = "0.2.3"
irm https://raw.githubusercontent.com/linuxing3/pi-native/main/scripts/install.ps1 | iex
```

Still required separately: [`pi`](https://github.com/earendil-works/pi) and `python3` on `PATH`.

---

## Manual install (prebuilt archives)

Prebuilt binaries ship on [GitHub Releases](https://github.com/linuxing3/pi-native/releases) for:

| Artifact | Archive | Typical machine |
| --- | --- | --- |
| `linux-x64` | `.tar.gz` | Intel/AMD Linux |
| `linux-arm64` | `.tar.gz` | ARM64 Linux (e.g. Ampere, Pi 5, cloud aarch64) |
| `macos-arm64` | `.zip` (or `.dmg` when packaging succeeds) | Apple Silicon Mac |
| `windows-x64` | `.zip` | Windows 10/11 x64 |
| `windows-arm64` | `.zip` | Windows 11 ARM64 (Snapdragon, etc.) |

Each release also publishes `SHA256SUMS.txt`. Prefer the versioned names (`pi-native-0.2.3-linux-x64.tar.gz`); unversioned aliases (`pi-native-linux-x64.tar.gz`) track the same files.

---

## Prerequisites (all platforms)

Pi Native is a desktop shell around the existing [`pi`](https://github.com/earendil-works/pi) CLI. It does **not** bundle the agent.

1. **`pi` on `PATH`** — install and auth with the upstream pi tooling (`pi auth` / `/login` as documented there).
2. **`python3` on `PATH`** — used by `scripts/pi_bridge.py` to read `~/.pi/agent` sessions and drive the CLI.
3. **Sessions directory** — after you use `pi` at least once, data lives under:
   - Linux / macOS: `~/.pi/agent/`
   - Windows: `%USERPROFILE%\.pi\agent\` (set `HOME=%USERPROFILE%` if tools look for Unix-style `HOME`)

Optional but useful:

- **Git** — worktrees and diff views
- **bash** — in-app terminal runs `/bin/bash -l` (on Windows, Git Bash or similar)

---

## Linux (x64 and arm64)

### 1. Download

```sh
# Pick the matching arch: linux-x64 or linux-arm64
VERSION=0.2.3   # or latest from the Releases page
ARCH=linux-x64  # or linux-arm64
curl -fsSL -O "https://github.com/linuxing3/pi-native/releases/download/v${VERSION}/pi-native-${VERSION}-${ARCH}.tar.gz"
curl -fsSL -O "https://github.com/linuxing3/pi-native/releases/download/v${VERSION}/SHA256SUMS.txt"
sha256sum -c --ignore-missing SHA256SUMS.txt
```

### 2. Extract

```sh
mkdir -p ~/.local/share/pi-native
tar -xzf "pi-native-${VERSION}-${ARCH}.tar.gz" -C ~/.local/share/pi-native --strip-components=1
# Layout should include bin/pi-native and scripts/pi_bridge.py
ls ~/.local/share/pi-native/bin/pi-native ~/.local/share/pi-native/scripts/pi_bridge.py
```

If the tarball contains a single top-level folder (e.g. `stage-linux-x64/`), extract then use that folder as `PI_NATIVE_ROOT` (or move its contents into `~/.local/share/pi-native`).

### 3. Runtime deps

- A working graphical session (`DISPLAY` or Wayland with XWayland as needed)
- GTK4 / system libraries as required by the Native SDK Linux build of that release
- `pi` and `python3` on `PATH`

### 4. Run

```sh
export PI_NATIVE_ROOT="$HOME/.local/share/pi-native"
export PATH="$HOME/.local/bin:$PATH"
"$PI_NATIVE_ROOT/bin/pi-native"
```

Convenience wrapper (`~/.local/bin/pi-native`):

```sh
#!/usr/bin/env bash
export PI_NATIVE_ROOT="${PI_NATIVE_ROOT:-$HOME/.local/share/pi-native}"
exec "$PI_NATIVE_ROOT/bin/pi-native" "$@"
```

---

## macOS (Apple Silicon)

### 1. Download

```sh
VERSION=0.2.3
curl -fsSL -O "https://github.com/linuxing3/pi-native/releases/download/v${VERSION}/pi-native-${VERSION}-macos-arm64.zip"
curl -fsSL -O "https://github.com/linuxing3/pi-native/releases/download/v${VERSION}/SHA256SUMS.txt"
shasum -a 256 -c --ignore-missing SHA256SUMS.txt
```

Intel Macs are not published yet.

### 2. Install

**Zip / portable layout:**

```sh
mkdir -p ~/.local/share/pi-native
unzip -o "pi-native-${VERSION}-macos-arm64.zip" -d /tmp/pi-native-extract
# Copy the folder that contains bin/ (or a .app) and scripts/ into ~/.local/share/pi-native
```

**DMG** (when the release includes one): open the DMG and drag the app into Applications — or prefer the one-key installer above for the portable layout.

First launch may need **System Settings → Privacy & Security** to allow the ad-hoc signed binary.

### 3. Run

```sh
export PI_NATIVE_ROOT="$HOME/.local/share/pi-native"
"$PI_NATIVE_ROOT/bin/pi-native"
```

Ensure `pi` and `python3` are on `PATH` (Homebrew: `brew install python`; install `pi` per upstream docs).

---

## Windows (x64 and ARM64)

### 1. Prerequisites

- Windows 10/11 x64, or Windows 11 ARM64
- [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) (usually already present on Windows 11)
- [`pi`](https://github.com/earendil-works/pi) on `PATH`
- Python 3 with the `python3` command available in the same shell you use to start the app  
  (install from [python.org](https://www.python.org/downloads/windows/) and enable “Add to PATH”; if only `python` exists, add a `python3.cmd` shim that forwards to it)
- Optional: [Git for Windows](https://gitforwindows.org/) for `bash` (terminal tab) and `git`

### 2. Download

From [Releases](https://github.com/linuxing3/pi-native/releases), download:

- `pi-native-<version>-windows-x64.zip` **or**
- `pi-native-<version>-windows-arm64.zip`
- and `SHA256SUMS.txt`

In PowerShell:

```powershell
$Version = "0.2.3"
$Arch = "windows-x64"   # or windows-arm64
$Base = "https://github.com/linuxing3/pi-native/releases/download/v$Version"
Invoke-WebRequest "$Base/pi-native-$Version-$Arch.zip" -OutFile "pi-native-$Version-$Arch.zip"
Invoke-WebRequest "$Base/SHA256SUMS.txt" -OutFile SHA256SUMS.txt
Get-FileHash "pi-native-$Version-$Arch.zip" -Algorithm SHA256
```

### 3. Extract

```powershell
$dest = Join-Path $env:USERPROFILE ".local\share\pi-native"
Expand-Archive "pi-native-$Version-$Arch.zip" -DestinationPath "$env:TEMP\pi-native-extract" -Force
# Copy the folder that contains bin\pi-native.exe and scripts\pi_bridge.py into $dest
```

Keep `bin\` and `scripts\` together — do not move the `.exe` alone.

### 4. Run

```powershell
$env:PI_NATIVE_ROOT = Join-Path $env:USERPROFILE ".local\share\pi-native"
$env:HOME = $env:USERPROFILE
$env:Path = "$(Join-Path $env:USERPROFILE '.local\bin');$env:Path"
& "$env:PI_NATIVE_ROOT\bin\pi-native.exe"
```

Or use the one-key installer, which writes `~\.local\bin\pi-native.cmd` and updates the User PATH.

### 5. Windows notes

- Sessions/settings: `%USERPROFILE%\.pi\agent\`
- API keys in Settings write to `auth.json` there; OAuth still goes through `pi` → `/login`
- The terminal tab expects `bash -l` (Git Bash). Chat and sessions work without it if `pi` + `python3` work.

---

## Verify the install

1. `pi --version` (or equivalent) succeeds in the same environment.
2. `python3 --version` succeeds.
3. `echo $PI_NATIVE_ROOT` / `$env:PI_NATIVE_ROOT` points at the extract root (directory that contains `bin/` and `scripts/`) — the launcher sets this for you.
4. Launch the app — workspaces/sessions from `~/.pi/agent` should list after you have used `pi` in a project.

If the UI says `PI_NATIVE_ROOT missing`, the env var is unset or points at the wrong folder.

---

## Updating

Re-run the one-key installer (it replaces `~/.local/share/pi-native`), or:

1. Download the newer archive for your artifact name.
2. Replace the extract directory (or extract beside it and retarget `PI_NATIVE_ROOT`).
3. Keep your `~/.pi/agent` data — it is not inside the app directory.

---

## Building from source

For contributors and local GTK4/NixOS hosts, see the **Building from source** section in the [root README](../README.md).
