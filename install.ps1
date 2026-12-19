# Install the published Nex app for the current Windows user.
#   irm https://huacnlee.github.io/nex/install.ps1 | iex
# Works in Windows PowerShell 5.1 and PowerShell 7. Keep this file ASCII: it is served without a charset.
[CmdletBinding()]
param(
    [string]$Version = $(if ($env:NEX_VERSION) { $env:NEX_VERSION } else { 'latest' }),
    [string]$InstallDir = $(if ($env:NEX_INSTALL_DIR) { $env:NEX_INSTALL_DIR } else { Join-Path $env:LOCALAPPDATA 'Programs\Nex' }),
    [switch]$Uninstall
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
if ($env:OS -ne 'Windows_NT') { throw 'This installer requires Windows. Use install.sh on macOS.' }
$architecture = if ($env:PROCESSOR_ARCHITEW6432) { $env:PROCESSOR_ARCHITEW6432 } else { $env:PROCESSOR_ARCHITECTURE }
if ($architecture -ne 'AMD64') { throw "Windows releases are for x86_64 only; this is $architecture." }
$InstallDir = [IO.Path]::GetFullPath($InstallDir)
$shortcut = Join-Path ([Environment]::GetFolderPath('Programs')) 'Nex.lnk'
$server = Join-Path $InstallDir 'nexd.exe'
# Sessions outlive the window in this server, and Windows cannot replace a
# program that is running: say how to end them, never end them unasked.
$stopFirst = "Nex is still running. Close it, end its sessions with `"$server`" --stop, then run this again."

if ($Uninstall) {
    if (-not (Test-Path -LiteralPath $InstallDir)) { throw "Nex is not installed in $InstallDir." }
    if (-not (Test-Path -LiteralPath (Join-Path $InstallDir 'Nex.exe') -PathType Leaf)) { throw "$InstallDir does not hold Nex." }
    $removed = "$InstallDir.removed-" + [Guid]::NewGuid().ToString('N')
    try { Move-Item -LiteralPath $InstallDir -Destination $removed } catch { throw $stopFirst }
    Remove-Item -LiteralPath $removed -Recurse -Force
    Remove-Item -LiteralPath $shortcut -Force -ErrorAction SilentlyContinue
    Write-Host 'Removed Nex. Settings were kept.'
    return
}

$repository = 'https://github.com/huacnlee/nex'
if ($Version -eq 'latest') {
    try { $release = Invoke-RestMethod -UseBasicParsing -Uri 'https://api.github.com/repos/huacnlee/nex/releases/latest' }
    catch { throw "Could not find a release of Nex. See $repository/releases." }
    $Version = $release.tag_name
}
$Version = $Version -replace '^v', ''
if ($Version -notmatch '^\d+\.\d+\.\d+$') { throw 'Version must be a release version such as 0.1.0 or v0.1.0.' }
# Windows on Arm gets its own build; everything else the x86_64 one.
$arch = if ($env:PROCESSOR_ARCHITEW6432) { $env:PROCESSOR_ARCHITEW6432 } else { $env:PROCESSOR_ARCHITECTURE }
$asset = if ($arch -eq 'ARM64') { 'nex-windows-aarch64.zip' } else { 'nex-windows-x86_64.zip' }
$base = "$repository/releases/download/v$Version"
$work = Join-Path ([IO.Path]::GetTempPath()) ('nex-install-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $work | Out-Null
try {
    Write-Host "Downloading Nex $Version for Windows..."
    $archive = Join-Path $work $asset
    Invoke-WebRequest -UseBasicParsing -Uri "$base/$asset" -OutFile $archive
    $checksums = Join-Path $work 'SHA256SUMS'
    Invoke-WebRequest -UseBasicParsing -Uri "$base/SHA256SUMS" -OutFile $checksums
    $expected = @(Get-Content $checksums | ForEach-Object {
        if ($_ -match '^([a-fA-F0-9]{64})\s+\*?(.+)$' -and $Matches[2] -ceq $asset) { $Matches[1] }
    })
    if ($expected.Count -ne 1) { throw "Missing or ambiguous checksum for $asset" }
    if ((Get-FileHash $archive -Algorithm SHA256).Hash -ine $expected[0]) { throw 'Checksum verification failed; nothing was installed.' }

    # Only entries inside the app's one top-level directory.
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip = [IO.Compression.ZipFile]::OpenRead($archive)
    try {
        foreach ($entry in $zip.Entries) {
            $name = $entry.FullName -replace '\\', '/'
            if (-not $name.StartsWith('Nex/') -or $name -match '(^|/)\.\.(/|$)' -or $name -match ':') {
                throw 'Release archive contains an unsafe path.'
            }
        }
    } finally { $zip.Dispose() }
    $unpacked = Join-Path $work 'unpacked'
    Expand-Archive -LiteralPath $archive -DestinationPath $unpacked
    $app = Join-Path $unpacked 'Nex'
    foreach ($file in 'Nex.exe', 'nexd.exe') {
        if (-not (Test-Path -LiteralPath (Join-Path $app $file) -PathType Leaf)) { throw "Release archive is missing $file." }
    }

    # Replace the app as a unit; put the previous version back if that fails.
    $parent = Split-Path -Parent $InstallDir
    New-Item -ItemType Directory -Path $parent -Force | Out-Null
    $staging = Join-Path $parent ('.nex-install-' + [Guid]::NewGuid().ToString('N'))
    Move-Item -LiteralPath $app -Destination $staging
    $previous = "$InstallDir.previous"
    try {
        if (Test-Path -LiteralPath $previous) { Remove-Item -LiteralPath $previous -Recurse -Force }
        if (Test-Path -LiteralPath $InstallDir) {
            try { Move-Item -LiteralPath $InstallDir -Destination $previous } catch { throw $stopFirst }
        }
        try { Move-Item -LiteralPath $staging -Destination $InstallDir }
        catch {
            if (Test-Path -LiteralPath $previous) { Move-Item -LiteralPath $previous -Destination $InstallDir }
            throw 'Could not replace the installed app; the previous version was kept.'
        }
    } finally {
        if (Test-Path -LiteralPath $staging) { Remove-Item -LiteralPath $staging -Recurse -Force -ErrorAction SilentlyContinue }
    }
    if (Test-Path -LiteralPath $previous) { Remove-Item -LiteralPath $previous -Recurse -Force }

    $shell = New-Object -ComObject WScript.Shell
    $link = $shell.CreateShortcut($shortcut)
    $link.TargetPath = Join-Path $InstallDir 'Nex.exe'
    $link.WorkingDirectory = [Environment]::GetFolderPath('UserProfile')
    $link.IconLocation = "$(Join-Path $InstallDir 'Nex.exe'),0"
    $link.Save()
    Write-Host "Installed $InstallDir. Open Nex from the Start menu; it updates itself from then on."
} finally {
    Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
}
