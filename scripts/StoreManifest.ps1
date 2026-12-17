# Shared by packaging and regression tests. Validate XML namespace URIs, not prefixes.
function Assert-StoreCapabilities {
    param(
        [Parameter(Mandatory)][xml]$Manifest,
        [string]$Context = 'Store manifest'
    )
    $namespaces = [System.Xml.XmlNamespaceManager]::new($Manifest.NameTable)
    $namespaces.AddNamespace('f', 'http://schemas.microsoft.com/appx/manifest/foundation/windows10')
    $namespaces.AddNamespace('uap7', 'http://schemas.microsoft.com/appx/manifest/uap/windows10/7')
    $namespaces.AddNamespace('rescap', 'http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities')
    $capabilities = @($Manifest.SelectNodes('/f:Package/f:Capabilities/*', $namespaces))
    $media = @($Manifest.SelectNodes('/f:Package/f:Capabilities/uap7:Capability[@Name="globalMediaControl"]', $namespaces))
    $desktop = @($Manifest.SelectNodes('/f:Package/f:Capabilities/rescap:Capability[@Name="runFullTrust"]', $namespaces))
    if ($media.Count -ne 1) {
        throw "${Context}: globalMediaControl must appear exactly once as a general-use uap7:Capability; it must not use rescap."
    }
    if ($desktop.Count -ne 1 -or $capabilities.Count -ne 2) {
        throw "${Context}: runFullTrust must be the only restricted capability, alongside general-use globalMediaControl."
    }
}
