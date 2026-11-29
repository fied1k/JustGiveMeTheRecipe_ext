$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$profileDir = Join-Path $env:LOCALAPPDATA "RecipeCardStudio-ChromeProfile"

$chromeCandidates = @(
    "C:\Program Files\Google\Chrome\Application\chrome.exe",
    "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    (Join-Path $env:LOCALAPPDATA "Google\Chrome\Application\chrome.exe")
)

$chromeExe = $chromeCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $chromeExe) {
    Write-Error "Google Chrome was not found in standard installation paths."
    exit 1
}

Start-Process -FilePath $chromeExe -ArgumentList @(
    "--load-extension=$repoRoot",
    "--user-data-dir=$profileDir"
)
