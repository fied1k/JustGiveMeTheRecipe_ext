param (
    [string]$ExtensionDir = ".",
    [string]$IconSource = ".\icon-source.png",
    [string]$PromoSource = ".\promo-source.png",
    [string]$ReleaseDir = ".\release",
    [int]$Tolerance = 25,
    [switch]$SkipVersionBump,
    [switch]$RegenerateIcons
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Resolve-FullPath {
    param ([string]$Path)
    return $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Path)
}

function Ensure-ParentDirectory {
    param ([string]$FilePath)
    $parent = Split-Path -Path $FilePath -Parent
    if (-not [string]::IsNullOrWhiteSpace($parent) -and -not (Test-Path $parent)) {
        New-Item -ItemType Directory -Path $parent -Force | Out-Null
        Write-Host "Created missing folder: $parent" -ForegroundColor Yellow
    }
}

# 1. Resolve all paths against PowerShell's current working directory
$resolvedExtDir     = Resolve-FullPath $ExtensionDir
$resolvedIcon       = Resolve-FullPath $IconSource
$resolvedPromo      = Resolve-FullPath $PromoSource
$resolvedReleaseDir = Resolve-FullPath $ReleaseDir
$iconsOutDir        = Join-Path $resolvedExtDir "icons"

foreach ($dir in @($resolvedExtDir, $iconsOutDir, $resolvedReleaseDir)) {
    if (-not (Test-Path $dir)) {
        New-Item -ItemType Directory -Path $dir -Force | Out-Null
        Write-Host "Created missing folder: $dir" -ForegroundColor Yellow
    }
}

# 2. Ensure IconSource exists (generate placeholder if missing)
Ensure-ParentDirectory -FilePath $resolvedIcon
if (-not (Test-Path $resolvedIcon)) {
    Write-Host "Icon source not found. Generating placeholder at $resolvedIcon..." -ForegroundColor Yellow
    $placeholderIcon = New-Object System.Drawing.Bitmap(128, 128, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $ig = [System.Drawing.Graphics]::FromImage($placeholderIcon)
    $ig.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $ig.Clear([System.Drawing.Color]::FromArgb(245, 247, 250))
    $brush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(220, 38, 38))
    $ig.FillEllipse($brush, 16, 16, 96, 96)
    $brush.Dispose(); $ig.Dispose()
    $placeholderIcon.Save($resolvedIcon, [System.Drawing.Imaging.ImageFormat]::Png)
    $placeholderIcon.Dispose()
}

# 3. Strip outer background and export 16, 32, 48, and 128px transparent PNGs
$srcImg = [System.Drawing.Image]::FromFile($resolvedIcon)
$bmp = New-Object System.Drawing.Bitmap($srcImg.Width, $srcImg.Height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.DrawImage($srcImg, 0, 0, $srcImg.Width, $srcImg.Height)
$g.Dispose(); $srcImg.Dispose()

$width = $bmp.Width
$height = $bmp.Height
$rect = New-Object System.Drawing.Rectangle(0, 0, $width, $height)
$bmpData = $bmp.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadWrite, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$stride = $bmpData.Stride
$byteCount = $stride * $height
$pixels = New-Object byte[] $byteCount
[System.Runtime.InteropServices.Marshal]::Copy($bmpData.Scan0, $pixels, 0, $byteCount)

$bgB = $pixels[0]; $bgG = $pixels[1]; $bgR = $pixels[2]
$visited = New-Object bool[] ($width * $height)
$queue = New-Object System.Collections.Generic.Queue[int]

foreach ($seed in @(0, ($width - 1), (($height - 1) * $width), ($height * $width - 1))) {
    $visited[$seed] = $true
    $queue.Enqueue($seed)
}

while ($queue.Count -gt 0) {
    $idx = $queue.Dequeue()
    $x = $idx % $width
    $y = [Math]::Floor($idx / $width)
    $offset = ($y * $stride) + ($x * 4)

    if ([Math]::Abs([int]$pixels[$offset] - [int]$bgB) -le $Tolerance -and
        [Math]::Abs([int]$pixels[$offset + 1] - [int]$bgG) -le $Tolerance -and
        [Math]::Abs([int]$pixels[$offset + 2] - [int]$bgR) -le $Tolerance) {
        $pixels[$offset + 3] = 0
        if ($x -gt 0 -and -not $visited[$idx - 1]) { $visited[$idx - 1] = $true; $queue.Enqueue($idx - 1) }
        if ($x -lt ($width - 1) -and -not $visited[$idx + 1]) { $visited[$idx + 1] = $true; $queue.Enqueue($idx + 1) }
        if ($y -gt 0 -and -not $visited[$idx - $width]) { $visited[$idx - $width] = $true; $queue.Enqueue($idx - $width) }
        if ($y -lt ($height - 1) -and -not $visited[$idx + $width]) { $visited[$idx + $width] = $true; $queue.Enqueue($idx + $width) }
    }
}

$minX = $width; $minY = $height; $maxX = 0; $maxY = 0
for ($y = 0; $y -lt $height; $y++) {
    for ($x = 0; $x -lt $width; $x++) {
        if ($pixels[($y * $stride) + ($x * 4) + 3] -gt 0) {
            if ($x -lt $minX) { $minX = $x }; if ($x -gt $maxX) { $maxX = $x }
            if ($y -lt $minY) { $minY = $y }; if ($y -gt $maxY) { $maxY = $y }
        }
    }
}

[System.Runtime.InteropServices.Marshal]::Copy($pixels, 0, $bmpData.Scan0, $byteCount)
$bmp.UnlockBits($bmpData)

if ($maxX -lt $minX -or $maxY -lt $minY) {
    $minX = 0; $minY = 0; $maxX = $width - 1; $maxY = $height - 1
}

$cropW = $maxX - $minX + 1; $cropH = $maxY - $minY + 1
$croppedBmp = $bmp.Clone((New-Object System.Drawing.Rectangle($minX, $minY, $cropW, $cropH)), $bmp.PixelFormat)
$bmp.Dispose()

foreach ($size in @(128, 48, 32, 16)) {
    $canvas = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $cg = [System.Drawing.Graphics]::FromImage($canvas)
    $cg.Clear([System.Drawing.Color]::Transparent)
    $cg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $cg.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality

    $scale = [Math]::Min($size / $cropW, $size / $cropH)
    $drawW = [int][Math]::Round($cropW * $scale); $drawH = [int][Math]::Round($cropH * $scale)
    $posX = [int][Math]::Floor(($size - $drawW) / 2); $posY = [int][Math]::Floor(($size - $drawH) / 2)

    $cg.DrawImage($croppedBmp, $posX, $posY, $drawW, $drawH)
    $cg.Dispose()

    $outFile = Join-Path $iconsOutDir "icon-$size.png"
    # Committed icons are kept unless -RegenerateIcons is passed (the committed 128px icon differs from a fresh render)
    if ($RegenerateIcons -or -not (Test-Path $outFile)) {
        if (Test-Path $outFile) { Remove-Item $outFile -Force }
        $canvas.Save($outFile, [System.Drawing.Imaging.ImageFormat]::Png)
    }
    $canvas.Dispose()
}
$croppedBmp.Dispose()
Write-Host "1. Icons ready in $iconsOutDir (existing files kept; use -RegenerateIcons to rebuild)" -ForegroundColor Green

# 4. Ensure PromoSource exists and export 440x280 24-bit RGB PNG
Ensure-ParentDirectory -FilePath $resolvedPromo
if (-not (Test-Path $resolvedPromo)) {
    Write-Host "Promo source not found. Generating 440x280 placeholder at $resolvedPromo..." -ForegroundColor Yellow
    $placeholderPromo = New-Object System.Drawing.Bitmap(440, 280, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $ppg = [System.Drawing.Graphics]::FromImage($placeholderPromo)
    $ppg.Clear([System.Drawing.Color]::FromArgb(245, 247, 250))
    $font = New-Object System.Drawing.Font("Arial", 28, [System.Drawing.FontStyle]::Bold)
    $textBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(220, 38, 38))
    $ppg.DrawString("JGMTR!", $font, $textBrush, 145, 115)
    $textBrush.Dispose(); $font.Dispose(); $ppg.Dispose()
    $placeholderPromo.Save($resolvedPromo, [System.Drawing.Imaging.ImageFormat]::Png)
    $placeholderPromo.Dispose()
}

$promoSrcImg = [System.Drawing.Image]::FromFile($resolvedPromo)
$promoCanvas = New-Object System.Drawing.Bitmap(440, 280, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
$pg = [System.Drawing.Graphics]::FromImage($promoCanvas)
$pg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$pg.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality

$targetRatio = 440.0 / 280.0
$srcRatio = $promoSrcImg.Width / $promoSrcImg.Height
if ($srcRatio -gt $targetRatio) {
    $srcH = $promoSrcImg.Height
    $srcW = [int][Math]::Round($srcH * $targetRatio)
    $srcX = [int][Math]::Floor(($promoSrcImg.Width - $srcW) / 2)
    $srcY = 0
} else {
    $srcW = $promoSrcImg.Width
    $srcH = [int][Math]::Round($srcW / $targetRatio)
    $srcX = 0
    $srcY = [int][Math]::Floor(($promoSrcImg.Height - $srcH) / 2)
}

$pg.DrawImage($promoSrcImg, (New-Object System.Drawing.Rectangle(0, 0, 440, 280)), $srcX, $srcY, $srcW, $srcH, [System.Drawing.GraphicsUnit]::Pixel)
$pg.Dispose(); $promoSrcImg.Dispose()

$promoOut = Join-Path $resolvedReleaseDir "promo-tile-440x280.png"
if (Test-Path $promoOut) { Remove-Item $promoOut -Force }
$promoCanvas.Save($promoOut, [System.Drawing.Imaging.ImageFormat]::Png)
$promoCanvas.Dispose()
Write-Host "2. Saved 440x280 promo tile to $promoOut" -ForegroundColor Green

# 5. Create/update manifest.json and auto-increment patch version
$manifestPath = Join-Path $resolvedExtDir "manifest.json"
$iconsConfig = [ordered]@{
    "16"  = "icons/icon-16.png"
    "32"  = "icons/icon-32.png"
    "48"  = "icons/icon-48.png"
    "128" = "icons/icon-128.png"
}

if (-not (Test-Path $manifestPath)) {
    $manifestObj = [ordered]@{
        manifest_version = 3
        name             = "JGMTR!"
        version          = "1.0.0"
        description      = "JGMTR! Chrome Extension"
        icons            = $iconsConfig
    }
    $newVersion = "1.0.0"
    $utf8NoBomNew = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($manifestPath, ($manifestObj | ConvertTo-Json -Depth 10), $utf8NoBomNew)
} else {
    # Edit only the version values so the rest of the manifest keeps its formatting.
    # The icons block already exists in the committed manifest and is left as is.
    $manifestText = [System.IO.File]::ReadAllText($manifestPath)
    $versionPattern = '"version"\s*:\s*"([^"]*)"'
    $versionMatch = [regex]::Match($manifestText, $versionPattern)
    if (-not $versionMatch.Success) { throw "No version field found in $manifestPath" }

    $currentVersion = $versionMatch.Groups[1].Value
    if (-not $SkipVersionBump) {
        $parts = $currentVersion.Split('.')
        while ($parts.Count -lt 3) { $parts += "0" }
        $parts[-1] = ([int]$parts[-1] + 1).ToString()
        $newVersion = $parts -join '.'
    } else {
        $newVersion = $currentVersion
    }

    $manifestText = [regex]::new($versionPattern).Replace($manifestText, ('"version": "' + $newVersion + '"'), 1)
    # Chrome displays version_name, so keep it in step. Custom labels such as "1.1.1-beta.1" are left alone.
    $versionNamePattern = '"version_name"\s*:\s*"' + [regex]::Escape($currentVersion) + '"'
    $manifestText = [regex]::new($versionNamePattern).Replace($manifestText, ('"version_name": "' + $newVersion + '"'), 1)
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($manifestPath, $manifestText, $utf8NoBom)
}
Write-Host "3. Updated manifest.json (version $newVersion)" -ForegroundColor Green

# Keep the README and the Android app on the same version number
$utf8Plain = New-Object System.Text.UTF8Encoding($false)
$readmePath = Join-Path $resolvedExtDir "README.md"
if (Test-Path $readmePath) {
    $readme = [System.IO.File]::ReadAllText($readmePath)
    $readme = [regex]::Replace($readme, '(\*\*Version:\*\*[ \t]*)[0-9][^\s]*', ('${1}' + $newVersion))
    [System.IO.File]::WriteAllText($readmePath, $readme, $utf8Plain)
}

$gradlePath = [System.IO.Path]::GetFullPath((Join-Path $resolvedExtDir "../JustGiveMetheRecipeApp2/app/build.gradle.kts"))
if (Test-Path $gradlePath) {
    $gradle = [System.IO.File]::ReadAllText($gradlePath)
    $nameMatch = [regex]::Match($gradle, 'versionName\s*=\s*"([^"]*)"')
    $codeMatch = [regex]::Match($gradle, 'versionCode\s*=\s*(\d+)')
    if ($nameMatch.Success -and $codeMatch.Success -and $nameMatch.Groups[1].Value -ne $newVersion) {
        $newCode = [int]$codeMatch.Groups[1].Value + 1
        $gradle = [regex]::Replace($gradle, 'versionName\s*=\s*"[^"]*"', ('versionName = "' + $newVersion + '"'))
        $gradle = [regex]::Replace($gradle, 'versionCode\s*=\s*\d+', ('versionCode = ' + $newCode))
        [System.IO.File]::WriteAllText($gradlePath, $gradle, $utf8Plain)
        Write-Host "   Android app set to $newVersion (versionCode $newCode)" -ForegroundColor Green
    }
} else {
    Write-Warning "Android app not found at $gradlePath; its version was not changed."
}

# 6. Package extension into clean Chrome Web Store .zip
$zipPath = Join-Path $resolvedReleaseDir "jgmtr-extension-v$newVersion.zip"
if (Test-Path $zipPath) { Remove-Item $zipPath -Force }

$stagingDir = Join-Path $env:TEMP ("cws-stage-" + [Guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $stagingDir -Force | Out-Null

$excludePatterns = @("*.ps1", "*.py", "*.md", "icon-source.png", "promo-source.png", "release", ".*", "node_modules", "beta-notebook", "OldVersions", "tests", "skills", "store-assets", "test-extension.js", "validate-submission.js", "design-mockups.html", "screenshot1.png", "package*.json", "unit-conversions.txt", "colorscheme.jpeg")
Get-ChildItem -Path $resolvedExtDir -Exclude $excludePatterns | Copy-Item -Destination $stagingDir -Recurse -Force
# Keep only the four manifest icons in the staged copy (source and working files are untouched)
Get-ChildItem -Path (Join-Path $stagingDir "icons") -File -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -notin @("icon-16.png", "icon-32.png", "icon-48.png", "icon-128.png") } |
    Remove-Item -Force

# Write entries with forward slashes (Windows backslashes are not valid in zip entry names)
$zipArchive = [System.IO.Compression.ZipFile]::Open($zipPath, [System.IO.Compression.ZipArchiveMode]::Create)
try {
    Get-ChildItem -Path $stagingDir -Recurse -File | ForEach-Object {
        $entryName = $_.FullName.Substring($stagingDir.Length).TrimStart('\', '/') -replace '\\', '/'
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zipArchive, $_.FullName, $entryName, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
    }
} finally {
    $zipArchive.Dispose()
}
Remove-Item $stagingDir -Recurse -Force

Write-Host "4. Packaged Chrome Web Store upload zip: $zipPath" -ForegroundColor Cyan
