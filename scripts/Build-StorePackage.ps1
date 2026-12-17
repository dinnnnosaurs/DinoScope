#requires -Version 7.2
[CmdletBinding(DefaultParameterSetName = 'Store')]
param(
    [Parameter(Mandatory, ParameterSetName = 'Preflight')][switch]$Preflight,
    [Parameter(Mandatory, ParameterSetName = 'Store')][ValidateLength(3, 50)][ValidatePattern('^[a-zA-Z0-9.-]+$')][string]$IdentityName,
    [Parameter(Mandatory, ParameterSetName = 'Store')][ValidatePattern('^CN=.+')][string]$Publisher,
    [Parameter(Mandatory, ParameterSetName = 'Store')][ValidateLength(1, 256)][string]$PublisherDisplayName,
    [ValidatePattern('^[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}\.0$')][string]$Version = '1.6.1.0',
    [string]$BuildDirectory = 'artifacts/DinoScope-Windows',
    [string]$OutputDirectory = 'artifacts/DinoScope-Store',
    [string]$MakeAppxPath
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'StoreManifest.ps1')
if (-not $IsWindows) { throw 'Windows and the Windows SDK are required to create an MSIX package.' }
$packageVersion = [version]$Version
$outOfRange = @(@($packageVersion.Major, $packageVersion.Minor, $packageVersion.Build) | Where-Object { $_ -gt 65535 })
if ($packageVersion.Major -eq 0 -or $outOfRange.Count) {
    throw 'Use a four-part Store version, with major 1-65535, other parts 0-65535, and final part 0.'
}
if ($Preflight) {
    $IdentityName = 'DinoScope.CIPreflight'
    $Publisher = 'CN=00000000-0000-0000-0000-000000000000'
    $PublisherDisplayName = 'DinoScope CI - not a verified publisher'
} elseif ($IdentityName -eq 'DinoScope.CIPreflight' -or $Publisher -match '00000000-0000-0000-0000-000000000000|REQUIRES-PARTNER-CENTER') {
    throw 'CI placeholder identities cannot be used for a Store submission.'
}
[System.Security.Cryptography.X509Certificates.X500DistinguishedName]::new($Publisher) | Out-Null
$root = Split-Path $PSScriptRoot -Parent
$source = (Resolve-Path -LiteralPath $BuildDirectory).ProviderPath.TrimEnd('\')
foreach ($required in @('DinoScopeIsland.exe', 'assets/index.html', 'assets/island.html', 'assets/notes.js', 'assets/sw.js')) {
    if (-not (Test-Path -LiteralPath (Join-Path $source $required) -PathType Leaf)) { throw "Build is incomplete: $required" }
}
$output = [System.IO.Path]::GetFullPath($OutputDirectory, (Get-Location).ProviderPath)
if ($output.Equals($source, [StringComparison]::OrdinalIgnoreCase) -or $output.StartsWith($source + '\', [StringComparison]::OrdinalIgnoreCase)) {
    throw 'The output directory must be outside the application build directory.'
}
if (Test-Path -LiteralPath $output) { throw 'Use a new output directory to avoid mixing different packages.' }
if (-not $MakeAppxPath) {
    $sdkBin = Join-Path ${env:ProgramFiles(x86)} 'Windows Kits/10/bin'
    $candidates = @(Get-ChildItem -Path "$sdkBin/*/x64/makeappx.exe" -File | Sort-Object { [version]$_.Directory.Parent.Name } -Descending)
    if (-not $candidates.Count) { throw 'Install the Windows SDK, or supply MakeAppxPath.' }
    $MakeAppxPath = $candidates[0].FullName
}
$makeAppx = Get-Item -LiteralPath $MakeAppxPath
if ($makeAppx.PSIsContainer -or $makeAppx.Name -ne 'makeappx.exe') { throw 'Select makeappx.exe from the Windows SDK.' }
$stage = Join-Path $output 'package'
New-Item -ItemType Directory -Path $stage -Force | Out-Null
Get-ChildItem -LiteralPath $source -Force | Where-Object { $_.Name -notin @('SHA256SUMS.txt', 'README-WINDOWS.md') } | Copy-Item -Destination $stage -Recurse
Copy-Item -LiteralPath (Join-Path $root 'native/store/README-STORE.md') -Destination (Join-Path $stage 'README-STORE.md')

[xml]$manifest = Get-Content -LiteralPath (Join-Path $root 'native/store/AppxManifest.xml') -Raw
$manifest.Package.Identity.Name = $IdentityName
$manifest.Package.Identity.Publisher = $Publisher
$manifest.Package.Identity.Version = $Version
$manifest.Package.Properties.PublisherDisplayName = $PublisherDisplayName
Assert-StoreCapabilities -Manifest $manifest -Context 'Staging manifest'
$manifest.Save((Join-Path $stage 'AppxManifest.xml'))

# Produce exact Store icon sizes from the existing application icon.
Add-Type -AssemblyName System.Drawing
$icon = [System.Drawing.Image]::FromFile((Join-Path $root 'icons/icon-512.png'))
$iconDirectory = Join-Path $stage 'StoreAssets'
New-Item -ItemType Directory -Path $iconDirectory | Out-Null
try {
    foreach ($entry in @{ 'StoreLogo.png' = 50; 'Square44x44Logo.png' = 44; 'Square150x150Logo.png' = 150 }.GetEnumerator()) {
        $bitmap = [System.Drawing.Bitmap]::new([int]$entry.Value, [int]$entry.Value)
        $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
        try {
            $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $graphics.DrawImage($icon, 0, 0, [int]$entry.Value, [int]$entry.Value)
            $bitmap.Save((Join-Path $iconDirectory $entry.Key), [System.Drawing.Imaging.ImageFormat]::Png)
        } finally { $graphics.Dispose(); $bitmap.Dispose() }
    }
} finally { $icon.Dispose() }

$kind = if ($Preflight) { 'preflight' } else { 'submission' }
$packagePath = Join-Path $output "DinoScope-$Version-x64-$kind-unsigned.msix"
& $makeAppx.FullName pack /d $stage /p $packagePath | Out-Host
if ($LASTEXITCODE -ne 0) { throw 'MakeAppx validation or packaging failed.' }

# Read the actual package, not just the staging directory, before accepting it.
$archive = [System.IO.Compression.ZipFile]::OpenRead($packagePath)
try {
    if ($archive.GetEntry('AppxSignature.p7x')) { throw 'This submission build must not claim to be Store-signed.' }
    $manifestEntry = $archive.GetEntry('AppxManifest.xml')
    if (-not $manifestEntry) { throw 'The package manifest is missing.' }
    $reader = [System.IO.StreamReader]::new($manifestEntry.Open())
    try { [xml]$packedManifest = $reader.ReadToEnd() } finally { $reader.Dispose() }
    Assert-StoreCapabilities -Manifest $packedManifest -Context 'Packaged manifest'
    if ($packedManifest.Package.Identity.Name -cne $IdentityName -or $packedManifest.Package.Identity.Publisher -cne $Publisher -or $packedManifest.Package.Identity.Version -ne $Version -or $packedManifest.Package.Properties.PublisherDisplayName -cne $PublisherDisplayName) {
        throw 'Packaged identity differs from the requested identity.'
    }
    foreach ($entryName in @('DinoScopeIsland.exe', 'assets/index.html', 'assets/island.html', 'assets/notes.js', 'assets/sw.js')) {
        $entry = $archive.GetEntry($entryName)
        if (-not $entry) { throw "Required payload is missing from MSIX: $entryName" }
        $stream = $entry.Open()
        $algorithm = [System.Security.Cryptography.SHA256]::Create()
        try { $packedHash = [Convert]::ToHexString($algorithm.ComputeHash($stream)) } finally { $stream.Dispose(); $algorithm.Dispose() }
        if ($packedHash -ne (Get-FileHash -LiteralPath (Join-Path $source $entryName) -Algorithm SHA256).Hash) { throw "Packaged payload changed: $entryName" }
    }
} finally { $archive.Dispose() }

$hash = (Get-FileHash -LiteralPath $packagePath -Algorithm SHA256).Hash.ToLowerInvariant()
"$hash  $([IO.Path]::GetFileName($packagePath))" | Set-Content -LiteralPath "$packagePath.sha256" -Encoding utf8
[ordered]@{
    purpose = $kind
    signatureStatus = 'NotSigned - Microsoft signs after Store certification'
    identityName = $IdentityName
    publisher = $Publisher
    publisherDisplayName = $PublisherDisplayName
    version = $Version
    sourceCommit = $env:GITHUB_SHA
    capabilities = @($packedManifest.Package.Capabilities.ChildNodes | Where-Object { $_ -is [System.Xml.XmlElement] } | ForEach-Object {
        [ordered]@{ name = $_.GetAttribute('Name'); namespace = $_.NamespaceURI }
    })
    sha256 = $hash
} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $output 'SUBMISSION.json') -Encoding utf8
Copy-Item -LiteralPath (Join-Path $root 'native/store/RESUBMISSION.md') -Destination (Join-Path $output 'RESUBMISSION.md')
Write-Host "MSIX $kind validated: $packagePath"
Write-Host 'This is unsigned submission material. Do not distribute it as a signed installer.'
