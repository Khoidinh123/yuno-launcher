param(
    [string]$Archive,
    [string]$Output,
    [switch]$InventoryOnly
)
$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
if (!$Archive) { $Archive = Join-Path $projectRoot 'apps/app/resources/caconmod.zip' }
if (!$Output) { $Output = Join-Path $projectRoot 'docs/signing/bundled-mods.json' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
$items = @()
$pack = [IO.Compression.ZipFile]::OpenRead($Archive)
try {
    foreach ($entry in $pack.Entries) {
        if (!$entry.FullName.EndsWith('.jar', [StringComparison]::OrdinalIgnoreCase)) { continue }
        if ($entry.Length -gt 300MB) { throw "JAR exceeds inventory limit: $($entry.FullName)" }
        $buffer = [IO.MemoryStream]::new()
        $inputStream = $entry.Open()
        try { $inputStream.CopyTo($buffer) } finally { $inputStream.Dispose() }
        $buffer.Position = 0
        $jar = $null
        try {
            $jar = [IO.Compression.ZipArchive]::new($buffer, [IO.Compression.ZipArchiveMode]::Read)
            $meta = $null
            $metadataEntry = $jar.GetEntry('fabric.mod.json')
            if ($metadataEntry) {
                if ($metadataEntry.Length -gt 1MB) { throw 'Oversized Fabric metadata' }
                $reader = [IO.StreamReader]::new($metadataEntry.Open())
                try { $meta = $reader.ReadToEnd() | ConvertFrom-Json } finally { $reader.Dispose() }
            }
            $licenses = @($meta.license | Where-Object { $_ })
            $reason = 'Needs source, license and redistribution review; metadata alone is insufficient.'
            if (!$licenses.Count) { $reason = 'No license declared in Fabric metadata.' }
            elseif (($licenses -join ' ') -match 'Polyform|Protective') {
                $reason = 'Custom/restrictive license; do not treat as OSI-approved for SignPath.'
            }
            $items += [ordered]@{
                file = $entry.FullName
                id = $meta.id
                version = $meta.version
                declaredLicenses = $licenses
                source = $meta.contact.sources
                licenseEntries = @($jar.Entries | Where-Object { $_.FullName -match '(?i)(^|/)(LICENSE|COPYING|NOTICE)' } | ForEach-Object { $_.FullName })
                reviewedForSignPath = $false
                reviewReason = $reason
            }
        } finally {
            if ($jar) { $jar.Dispose() }
            $buffer.Dispose()
        }
    }
} finally { $pack.Dispose() }
if (!$items.Count) { throw 'Archive did not contain any inspectable JARs.' }
$report = [ordered]@{
    archiveName = [IO.Path]::GetFileName($Archive)
    archiveSHA256 = (Get-FileHash -LiteralPath $Archive -Algorithm SHA256).Hash.ToLowerInvariant()
    readiness = 'blocked-pending-source-and-license-review'
    meaning = 'Metadata inventory only. No third-party license has been changed or approved by this script.'
    mods = $items
}
$outputParent = Split-Path -Parent ([IO.Path]::GetFullPath($Output))
New-Item -ItemType Directory -Path $outputParent -Force | Out-Null
$report | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $Output -Encoding utf8
Write-Output "Inventoried $($items.Count) mods. SignPath readiness remains BLOCKED; see $Output."
if (!$InventoryOnly) { exit 2 }
