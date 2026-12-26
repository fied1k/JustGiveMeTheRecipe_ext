param (
    [string]$ExtensionDir = ".",
    [string]$ReleaseDir = ".\release"
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.IO.Compression.FileSystem

$resolvedExtDir     = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($ExtensionDir)
$resolvedReleaseDir = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($ReleaseDir)

if (-not (Test-Path $resolvedReleaseDir)) {
    New-Item -ItemType Directory -Path $resolvedReleaseDir -Force | Out-Null
}

$manifest = Get-Content (Join-Path $resolvedExtDir "manifest.json") -Raw | ConvertFrom-Json
$version  = if ($manifest.version) { $manifest.version } else { "1.0.0" }

# Strict allowlist matching your exact runtime files
$allowlist = @(
    "manifest.json",
    "background.js",
    "workspace.html",
    "workspace.js",
    "unit-conversions.js",
    "themes.css",
    "skin.css",
    "images\logo-horizontal.png",
    "images\backgrounds\linen.webp",
    "images\backgrounds\maple.webp",
    "images\backgrounds\marble.webp",
    "images\backgrounds\oak.webp",
    "images\backgrounds\slate.webp",
    "images\backgrounds\subway.webp",
    "images\backgrounds\terracotta.webp",
    "images\backgrounds\terrazzo.webp",
    "images\backgrounds\walnut.webp",
    "fonts\atkinson-hyperlegible-latin-400-normal.woff2",
    "fonts\atkinson-hyperlegible-latin-700-normal.woff2",
    "fonts\lexend-latin-400-normal.woff2",
    "fonts\lexend-latin-700-normal.woff2",
    "fonts\opendyslexic-latin-400-normal.woff2",
    "fonts\opendyslexic-latin-700-normal.woff2",
    "icons\icon-16.png",
    "icons\icon-32.png",
    "icons\icon-48.png",
    "icons\icon-128.png"
)

$stagingDir = Join-Path $env:TEMP ("cws-clean-" + [Guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $stagingDir -Force | Out-Null

foreach ($relPath in $allowlist) {
    $src = Join-Path $resolvedExtDir $relPath
    if (-not (Test-Path $src)) {
        Remove-Item $stagingDir -Recurse -Force
        throw "Missing required extension file: $relPath"
    }
    $dest = Join-Path $stagingDir $relPath
    $destParent = Split-Path -Path $dest -Parent
    if (-not (Test-Path $destParent)) {
        New-Item -ItemType Directory -Path $destParent -Force | Out-Null
    }
    Copy-Item -Path $src -Destination $dest -Force
}

$zipPath = Join-Path $resolvedReleaseDir "jgmtr-extension-v$version.zip"
if (Test-Path $zipPath) { Remove-Item $zipPath -Force }

[System.IO.Compression.ZipFile]::CreateFromDirectory($stagingDir, $zipPath)
Remove-Item $stagingDir -Recurse -Force

$zipSizeKB = [Math]::Round((Get-Item $zipPath).Length / 1KB, 1)
Write-Host "Packaged clean upload zip ($zipSizeKB KB): $zipPath" -ForegroundColor Green
