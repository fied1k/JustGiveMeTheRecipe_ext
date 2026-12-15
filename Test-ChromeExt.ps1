#Requires -Version 5.1
[CmdletBinding()]
param(
    [Parameter()]
    [string]$Path = 'C:\Users\pcpro\Dropbox\App-Development\JustGiveMeTheRecipe\beta-notebook'
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$findings = [System.Collections.Generic.List[object]]::new()

function Add-Finding {
    param(
        [ValidateSet('FAIL', 'WARN', 'PASS')]
        [string]$Severity,
        [string]$Check,
        [string]$Detail
    )
    $findings.Add([pscustomobject]@{
        Severity = $Severity
        Check    = $Check
        Detail   = $Detail
    })
}

if (-not (Test-Path -LiteralPath $Path -PathType Container)) {
    throw "Folder not found: $Path"
}

# 1. Manifest location & strict JSON validation (no comments)
$manifestPath = Join-Path -Path $Path -ChildPath 'manifest.json'
if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) {
    Add-Finding 'FAIL' 'Manifest Root' 'manifest.json is missing from the folder root (required at ZIP root).'
} else {
    Add-Finding 'PASS' 'Manifest Root' 'manifest.json found in root directory.'
    $rawManifest = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8

    if ($rawManifest -match '(?m)^\s*//' -or $rawManifest -match '/\*') {
        Add-Finding 'FAIL' 'Manifest Comments' 'JSON comments detected; Chrome Web Store will reject with "Cannot parse the manifest".'
    }

    $manifest = $null
    try {
        $manifest = $rawManifest | ConvertFrom-Json -ErrorAction Stop
        Add-Finding 'PASS' 'Manifest JSON' 'Valid JSON syntax.'
    } catch {
        Add-Finding 'FAIL' 'Manifest JSON' "Invalid JSON: $($_.Exception.Message)"
    }

    if ($null -ne $manifest) {
        # Manifest V3 check
        $mv = if ($manifest.PSObject.Properties['manifest_version']) { $manifest.manifest_version } else { '<missing>' }
        if ($mv -eq 3) {
            Add-Finding 'PASS' 'Manifest Version' 'Uses Manifest V3.'
        } else {
            Add-Finding 'FAIL' 'Manifest Version' "Expected manifest_version 3; found '$mv'."
        }

        # Required prepare-page fields
        foreach ($field in @('name', 'version', 'description', 'icons')) {
            if (-not $manifest.PSObject.Properties[$field] -or [string]::IsNullOrWhiteSpace("$($manifest.$field)")) {
                Add-Finding 'FAIL' "Field: $field" "Missing or empty '$field' in manifest.json."
            }
        }

        # Description <= 132 chars
        if ($manifest.PSObject.Properties['description']) {
            $descLen = ([string]$manifest.description).Length
            if ($descLen -gt 132) {
                Add-Finding 'FAIL' 'Description Length' "Description is $descLen chars (max allowed is 132)."
            } else {
                Add-Finding 'PASS' 'Description Length' "Description is $descLen / 132 chars."
            }
        }

        # Version format (1-4 dot-separated integers)
        if ($manifest.PSObject.Properties['version']) {
            if ($manifest.version -match '^\d+(\.\d+){0,3}$') {
                Add-Finding 'PASS' 'Version Format' "Version '$($manifest.version)' is valid."
            } else {
                Add-Finding 'FAIL' 'Version Format' "Version '$($manifest.version)' must be 1-4 dot-separated integers (e.g., 0.0.0.1)."
            }
        }

        # Verify icon files exist (128x128 recommended for store)
        if ($manifest.PSObject.Properties['icons'] -and $null -ne $manifest.icons) {
            $iconProps = @($manifest.icons.PSObject.Properties)
            $iconSizes = @($iconProps | ForEach-Object { $_.Name })
            if ($iconSizes -notcontains '128') {
                Add-Finding 'WARN' 'Store Icon' 'No 128x128 icon declared in manifest.icons (recommended for Chrome Web Store).'
            }
            foreach ($prop in $iconProps) {
                $iconFull = Join-Path -Path $Path -ChildPath ([string]$prop.Value)
                if (-not (Test-Path -LiteralPath $iconFull -PathType Leaf)) {
                    Add-Finding 'FAIL' 'Icon File' "Icon $($prop.Name)px missing at '$($prop.Value)'."
                }
            }
        }

        # Broad host permissions check
        $hostPerms = [System.Collections.Generic.List[string]]::new()
        if ($manifest.PSObject.Properties['host_permissions']) {
            foreach ($hp in @($manifest.host_permissions)) {
                $hostPerms.Add([string]$hp)
            }
        }
        if ($manifest.PSObject.Properties['permissions']) {
            foreach ($p in @($manifest.permissions)) {
                if ($p -match '://|<all_urls>') {
                    $hostPerms.Add([string]$p)
                }
            }
        }
        $broadHits = @($hostPerms | Where-Object { $_ -match '<all_urls>|\*://\*/\*|https?://\*/\*' })
        if ($broadHits.Count -gt 0) {
            Add-Finding 'WARN' 'Broad Host Access' "Broad host permissions detected ($($hostPerms -join ', ')). Prefer 'activeTab' if extraction is user-triggered to avoid slower reviews."
        }
    }
}

# 2. Scan JS/HTML files for MV3 security & policy red flags
$codeFiles = @(Get-ChildItem -LiteralPath $Path -Recurse -File -Include '*.js', '*.mjs', '*.html' |
    Where-Object { $_.FullName -notmatch '\\(node_modules|\.git|dist|build)\\' })

$remoteScriptHits = [System.Collections.Generic.List[string]]::new()
$evalHits         = [System.Collections.Generic.List[string]]::new()
$mv2ApiHits       = [System.Collections.Generic.List[string]]::new()

foreach ($file in $codeFiles) {
    $content = Get-Content -LiteralPath $file.FullName -Raw -Encoding UTF8
    if ([string]::IsNullOrEmpty($content)) {
        continue
    }

    $relPath = $file.FullName.Substring($Path.Length).TrimStart('\')

    if ($content -match '<script[^>]+src\s*=\s*["'']https?://') {
        $remoteScriptHits.Add($relPath)
    }
    if ($content -match '\b(eval|new\s+Function)\s*\(') {
        $evalHits.Add($relPath)
    }
    if ($content -match '\bchrome\.(tabs\.executeScript|browserAction|pageAction)\b') {
        $mv2ApiHits.Add($relPath)
    }
}

if ($remoteScriptHits.Count -gt 0) {
    Add-Finding 'FAIL' 'Remotely Hosted Code' "External <script src> found in: $($remoteScriptHits -join ', '). MV3 bans remote code."
} else {
    Add-Finding 'PASS' 'Remotely Hosted Code' 'No external <script src="http..."> tags found.'
}

if ($evalHits.Count -gt 0) {
    Add-Finding 'FAIL' 'Dynamic Code Execution' "eval()/new Function() found in: $($evalHits -join ', '). Blocked under MV3 CSP."
} else {
    Add-Finding 'PASS' 'Dynamic Code Execution' 'No eval() or new Function() calls detected.'
}

if ($mv2ApiHits.Count -gt 0) {
    Add-Finding 'FAIL' 'Deprecated MV2 APIs' "Deprecated MV2 APIs found in: $($mv2ApiHits -join ', ')."
}

# 3. Check for junk files that should be excluded from the submission ZIP
$junkDirs = @(@('.git', 'node_modules', '.vscode', '__pycache__') | Where-Object {
    Test-Path -LiteralPath (Join-Path -Path $Path -ChildPath $_)
})
if ($junkDirs.Count -gt 0) {
    Add-Finding 'WARN' 'Packaging Hygiene' "Exclude dev folders before zipping: $($junkDirs -join ', ')."
}

$findings | Format-Table -AutoSize -Wrap
