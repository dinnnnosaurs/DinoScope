#requires -Version 7.2
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
. (Join-Path $root 'scripts/StoreManifest.ps1')
[xml]$template = Get-Content -LiteralPath (Join-Path $root 'native/store/AppxManifest.xml') -Raw
Assert-StoreCapabilities -Manifest $template

function Move-CapabilityNamespace {
    param([xml]$Document, [string]$Name, [string]$Namespace, [string]$Prefix)
    $node = $Document.SelectSingleNode("//*[local-name()='Capabilities']/*[@Name='$Name']")
    $replacement = $Document.CreateElement($Prefix, 'Capability', $Namespace)
    $replacement.SetAttribute('Name', $Name)
    $node.ParentNode.ReplaceChild($replacement, $node) | Out-Null
}

function Assert-Rejected {
    param([string]$Name, [scriptblock]$Mutate)
    [xml]$candidate = $template.OuterXml
    & $Mutate $candidate
    $rejected = $false
    try { Assert-StoreCapabilities -Manifest $candidate -Context $Name } catch { $rejected = $true }
    if (-not $rejected) { throw "Regression: invalid manifest was accepted: $Name" }
    Write-Host "Rejected invalid manifest: $Name"
}

Assert-Rejected 'globalMediaControl in rescap (Store rejection 10.6.3)' {
    param($document)
    Move-CapabilityNamespace $document 'globalMediaControl' 'http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities' 'rescap'
}
Assert-Rejected 'missing globalMediaControl' {
    param($document)
    $node = $document.SelectSingleNode("//*[local-name()='Capabilities']/*[@Name='globalMediaControl']")
    $node.ParentNode.RemoveChild($node) | Out-Null
}
Assert-Rejected 'runFullTrust in a general-use namespace' {
    param($document)
    Move-CapabilityNamespace $document 'runFullTrust' 'http://schemas.microsoft.com/appx/manifest/uap/windows10/7' 'uap7'
}
Assert-Rejected 'missing runFullTrust' {
    param($document)
    $node = $document.SelectSingleNode("//*[local-name()='Capabilities']/*[@Name='runFullTrust']")
    $node.ParentNode.RemoveChild($node) | Out-Null
}
Assert-Rejected 'unexpected additional restricted capability' {
    param($document)
    $node = $document.SelectSingleNode("//*[local-name()='Capabilities']/*[@Name='runFullTrust']")
    $extra = $node.CloneNode($true)
    $extra.SetAttribute('Name', 'broadFileSystemAccess')
    $node.ParentNode.AppendChild($extra) | Out-Null
}

# Prefix spelling is irrelevant; the expanded XML namespace controls classification.
[xml]$aliased = $template.OuterXml
Move-CapabilityNamespace $aliased 'globalMediaControl' 'http://schemas.microsoft.com/appx/manifest/uap/windows10/7' 'media'
Assert-StoreCapabilities -Manifest $aliased -Context 'Equivalent namespace alias'
Write-Host 'Store manifest regression tests passed (7 cases).'
