# One-key installer for Pi Native (Windows x64 + ARM64).
# Usage (PowerShell):
#   irm https://raw.githubusercontent.com/linuxing3/pi-native/main/scripts/install.ps1 | iex
#   $env:PI_NATIVE_VERSION = "0.2.3"; .\scripts\install.ps1
[CmdletBinding()]
param(
  [string]$Repo = $(if ($env:PI_NATIVE_REPO) { $env:PI_NATIVE_REPO } else { "linuxing3/pi-native" }),
  [string]$Prefix = $(if ($env:PI_NATIVE_PREFIX) { $env:PI_NATIVE_PREFIX } else { (Join-Path $env:USERPROFILE ".local") }),
  [string]$Version = $(if ($env:PI_NATIVE_VERSION) { $env:PI_NATIVE_VERSION } else { "" })
)

$ErrorActionPreference = "Stop"

function Get-ArtifactId {
  $arch = [System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture.ToString().ToLowerInvariant()
  switch ($arch) {
    "x64" { return "windows-x64" }
    "arm64" { return "windows-arm64" }
    default { throw "Unsupported Windows architecture: $arch" }
  }
}

$artifact = Get-ArtifactId
$shareDir = Join-Path $Prefix "share\pi-native"
$binDir = Join-Path $Prefix "bin"
$tmpDir = Join-Path ([System.IO.Path]::GetTempPath()) ("pi-native-install-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Force -Path $tmpDir | Out-Null

try {
  $api = "https://api.github.com/repos/$Repo/releases"
  $headers = @{
    "User-Agent" = "pi-native-install"
    "Accept"     = "application/vnd.github+json"
  }

  if ($Version) {
    $ver = $Version.TrimStart("v")
    $tag = "v$ver"
    Write-Host "Resolving release $tag…"
    $release = Invoke-RestMethod -Headers $headers -Uri "$api/tags/$tag"
  } else {
    Write-Host "Resolving latest release…"
    $release = Invoke-RestMethod -Headers $headers -Uri "$api/latest"
    $tag = $release.tag_name
    $ver = $tag.TrimStart("v")
  }

  $candidates = @(
    "pi-native-$ver-$artifact.zip",
    "pi-native-$artifact.zip"
  )
  $asset = $null
  foreach ($name in $candidates) {
    $asset = $release.assets | Where-Object { $_.name -eq $name } | Select-Object -First 1
    if ($asset) { break }
  }
  if (-not $asset) {
    $names = ($release.assets | ForEach-Object { $_.name }) -join ", "
    throw "No asset for $artifact in $tag. Available: $names"
  }

  $archive = Join-Path $tmpDir $asset.name
  Write-Host "Downloading $($asset.name)…"
  Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $archive -UseBasicParsing

  $sumsUrl = "https://github.com/$Repo/releases/download/$tag/SHA256SUMS.txt"
  try {
    $sumsPath = Join-Path $tmpDir "SHA256SUMS.txt"
    Invoke-WebRequest -Uri $sumsUrl -OutFile $sumsPath -UseBasicParsing
    $line = Get-Content $sumsPath | Where-Object { $_ -match [regex]::Escape($asset.name) } | Select-Object -First 1
    if ($line) {
      $expected = ($line -split "\s+")[0].ToLowerInvariant()
      $actual = (Get-FileHash -Algorithm SHA256 -Path $archive).Hash.ToLowerInvariant()
      if ($expected -ne $actual) {
        throw "Checksum mismatch for $($asset.name)"
      }
      Write-Host "$($asset.name): OK"
    }
  } catch {
    if ($_.Exception.Message -match "Checksum") { throw }
    Write-Warning "SHA256SUMS.txt missing or unreadable; skipping checksum"
  }

  $stage = Join-Path $tmpDir "stage"
  New-Item -ItemType Directory -Force -Path $stage | Out-Null
  Expand-Archive -Path $archive -DestinationPath $stage -Force

  $exe = Get-ChildItem -Path $stage -Recurse -Filter "pi-native.exe" |
    Where-Object { $_.Directory.Name -eq "bin" } |
    Select-Object -First 1
  if (-not $exe) {
    throw "Archive did not contain bin\pi-native.exe"
  }
  $appRoot = $exe.Directory.Parent.FullName

  Write-Host "Installing to $shareDir…"
  New-Item -ItemType Directory -Force -Path $binDir | Out-Null
  $newDir = "$shareDir.new"
  $oldDir = "$shareDir.old"
  if (Test-Path $newDir) { Remove-Item -Recurse -Force $newDir }
  New-Item -ItemType Directory -Force -Path $newDir | Out-Null
  Copy-Item -Path (Join-Path $appRoot "*") -Destination $newDir -Recurse -Force
  if (Test-Path $oldDir) { Remove-Item -Recurse -Force $oldDir }
  if (Test-Path $shareDir) { Move-Item $shareDir $oldDir }
  Move-Item $newDir $shareDir
  if (Test-Path $oldDir) { Remove-Item -Recurse -Force $oldDir }

  $launcher = Join-Path $binDir "pi-native.cmd"
  @"
@echo off
set "PI_NATIVE_ROOT=$shareDir"
if not defined HOME set "HOME=%USERPROFILE%"
"%PI_NATIVE_ROOT%\bin\pi-native.exe" %*
"@ | Set-Content -Path $launcher -Encoding ASCII

  $launcherPs1 = Join-Path $binDir "pi-native.ps1"
  @"
`$env:PI_NATIVE_ROOT = '$shareDir'
if (-not `$env:HOME) { `$env:HOME = `$env:USERPROFILE }
& "`$env:PI_NATIVE_ROOT\bin\pi-native.exe" @args
"@ | Set-Content -Path $launcherPs1 -Encoding UTF8

  Write-Host ""
  Write-Host "Installed Pi Native $tag ($artifact)"
  Write-Host "  app:      $shareDir"
  Write-Host "  launcher: $launcher"
  Write-Host ""

  if (-not (Get-Command pi -ErrorAction SilentlyContinue)) {
    Write-Warning "pi not found on PATH — install https://github.com/earendil-works/pi"
  }
  if (-not (Get-Command python3 -ErrorAction SilentlyContinue)) {
    Write-Warning "python3 not found on PATH — required for the session bridge"
  }

  $pathUser = [Environment]::GetEnvironmentVariable("Path", "User")
  if (-not ($pathUser -split ";" | Where-Object { $_ -and ($_ -ieq $binDir) })) {
    Write-Host "Adding $binDir to your User PATH…"
    $newPath = if ([string]::IsNullOrWhiteSpace($pathUser)) { $binDir } else { "$binDir;$pathUser" }
    [Environment]::SetEnvironmentVariable("Path", $newPath, "User")
    $env:Path = "$binDir;$env:Path"
    Write-Host "Open a new terminal (or refresh PATH) so ``pi-native`` resolves."
  }

  Write-Host "Run:  pi-native"
}
finally {
  if (Test-Path $tmpDir) {
    Remove-Item -Recurse -Force $tmpDir -ErrorAction SilentlyContinue
  }
}
