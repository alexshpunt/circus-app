# Installs Circus on Windows, or repairs it. No administrator, WSL or .NET is needed.
#
#   irm https://github.com/alexshpunt/circus-app/releases/latest/download/install.ps1 | iex
#
# Circus goes into %LOCALAPPDATA%\Programs\Circus and Circus Core, which runs the agents, into a folder next to it.
# If a part of them does not download, nothing is installed. Later Circus updates itself and Circus Core.
# To go back to an older release, close Circus and set its version first:
#
#   $env:CIRCUS_VERSION = '0.2.1017'
#
# CIRCUS_RELEASES is another address of the releases, for the tests.

# Its own scope: `irm | iex` would otherwise set the variables of the caller. Errors are thrown, because `exit` would
# close the window of the user.
& {
$ErrorActionPreference = 'Stop'
# The progress bar of Windows PowerShell makes a download many times slower.
$ProgressPreference = 'SilentlyContinue'

$releases = if ($env:CIRCUS_RELEASES) { $env:CIRCUS_RELEASES } else { 'https://github.com/alexshpunt/circus-app/releases' }
$programs = Join-Path $env:LOCALAPPDATA 'Programs'
$app = Join-Path $programs 'Circus'
$exe = Join-Path $app 'Circus.exe'
$core = Join-Path $programs 'circus-core\circus-core.exe'
# An older core is there until it moves itself. An original Herdr Core has the same path.
$formerCore = Join-Path $programs 'herdr-core\herdr-core.exe'
$work = Join-Path $programs "Circus.install-$PID"

function Get-Manifest([string]$Path) {
    # GitHub sends the file as binary data, and then Invoke-RestMethod does not read it as JSON.
    Save-File "$releases/$Path/manifest.json" 'manifest.json'
    Get-Content 'manifest.json' -Raw -Encoding UTF8 | ConvertFrom-Json
}

function Save-File([string]$Address, [string]$Name) {
    try { Invoke-WebRequest $Address -OutFile $Name -UseBasicParsing }
    catch { throw "Circus was not installed. The download of $Address failed: $($_.Exception.Message)" }
}

function Save-Package($Package, [string]$Name) {
    Save-File $Package.url $Name
    if ((Get-FileHash $Name -Algorithm SHA256).Hash -ne $Package.sha256) {
        throw 'Circus was not installed. The download is damaged. Run the command again.'
    }
}

function Expand-Package($Package, [string]$Folder) {
    $name = 'package.tar.gz'
    Save-Package $Package $name
    # The tar of Windows by its full path: another one can be first on PATH. It gets no path of the user, only names.
    & (Join-Path $env:SystemRoot 'System32\tar.exe') -xzf $name -C $Folder
    if ($LASTEXITCODE) { throw 'Circus was not installed. The package could not be unpacked.' }
    Remove-Item $name
}

function Test-Older([string]$Version, [string]$Other) {
    # Numbers of the same length compare as text.
    $padded = foreach ($one in $Version, $Other) { [regex]::Replace($one, '\d+', { $args[0].Value.PadLeft(10, '0') }) }
    [string]::CompareOrdinal($padded[0], $padded[1]) -lt 0
}

function Get-CoreVersion {
    # It answers with its name and its version.
    if (Test-Path -LiteralPath $core) { return "$(& $core --version)".Split(' ')[-1] }
    if (Test-Path -LiteralPath $formerCore) {
        $version = "$(& $formerCore --version)".Split(' ')[-1]
        if ($version -like '*-fork.*') { return $version }
    }
}

function Install-Core($Release) {
    # The one of the newest release, also for an older Circus. Each Circus works with a newer core.
    $package = $Release.targets.'windows-x86_64'.core
    $installed = Get-CoreVersion
    if ($installed) {
        # A newer one stays.
        if (Test-Older $installed $package.version) {
            # Circus updates it at its start, and the terminals work on. Core in core.mjs looks for this file.
            Save-Package $package 'app\wsl\core.zip'
        }
        return
    }
    Write-Host "Installing Circus Core $($package.version)..."
    $files = "$releases/download/v$($Release.version)"
    Save-File "$files/fork-install.ps1" 'core.ps1'
    $before = $env:HC_FORK_RELEASE_BASE
    $env:HC_FORK_RELEASE_BASE = $files
    try { & ([scriptblock]::Create((Get-Content 'core.ps1' -Raw -Encoding UTF8))) }
    catch { throw "Circus was not installed. Circus Core could not be installed: $($_.Exception.Message)" }
    finally { $env:HC_FORK_RELEASE_BASE = $before }
}

function Install-WebView {
    # Windows 11 has it. The two places are the computer and the user.
    $id = '{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
    foreach ($key in "HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\$id", "HKCU:\Software\Microsoft\EdgeUpdate\Clients\$id") {
        $version = (Get-ItemProperty $key -ErrorAction SilentlyContinue).pv
        if ($version -and $version -ne '0.0.0.0') { return }
    }
    Write-Host 'Installing the WebView2 Runtime of Microsoft...'
    Save-File 'https://go.microsoft.com/fwlink/p/?LinkId=2124703' 'webview.exe'
    $signature = Get-AuthenticodeSignature 'webview.exe'
    if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notlike '*O=Microsoft Corporation,*') {
        throw 'Circus was not installed. The installer of WebView2 is not signed by Microsoft.'
    }
    $setup = Start-Process (Join-Path $PWD 'webview.exe') -ArgumentList '/silent', '/install' -Wait -PassThru
    if ($setup.ExitCode) { throw "Circus was not installed. The installer of WebView2 failed with code $($setup.ExitCode)." }
}

function Install-Files {
    New-Item $app -ItemType Directory -Force | Out-Null
    # The projects, chats and drafts are in WebView2.
    Get-ChildItem $app -Force | Where-Object Name -ne 'WebView2' | Remove-Item -Recurse -Force
    Get-ChildItem 'app' -Force | Move-Item -Destination $app
    # An update that waits, and the note about a build that did not start. InstallFolder.cs names the files.
    foreach ($old in "$app.new.json", "$app.new", "$app.failed.json") {
        if (Test-Path -LiteralPath $old) { Remove-Item -LiteralPath $old -Recurse -Force }
    }
}

function Save-Shortcuts {
    $shell = New-Object -ComObject WScript.Shell
    foreach ($folder in 'Programs', 'DesktopDirectory') {
        $link = Join-Path ([Environment]::GetFolderPath($folder)) 'Circus.lnk'
        $shortcut = $shell.CreateShortcut($link)
        # A Circus from the source has the same name.
        if ((Test-Path -LiteralPath $link) -and $shortcut.TargetPath -ne $exe) {
            Write-Host "Another program has the shortcut $link, so it stays."
            continue
        }
        $shortcut.TargetPath = $exe
        $shortcut.WorkingDirectory = $app
        $shortcut.Description = 'Circus'
        $shortcut.IconLocation = "$app\Circus.ico,0"
        $shortcut.Save()
        Start-Process $exe -ArgumentList '--mark-shortcut', "`"$link`"", 'Circus.Released' -Wait
    }
}

if (-not [Environment]::Is64BitOperatingSystem -or $env:PROCESSOR_ARCHITECTURE -eq 'ARM64' -or $env:PROCESSOR_ARCHITEW6432 -eq 'ARM64') {
    throw 'Circus needs a Windows for x64 processors.'
}
$protection = Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\CI\Policy' -ErrorAction SilentlyContinue
if ($protection.VerifiedAndReputablePolicyState -eq 1) {
    throw 'Smart App Control of Windows is on. It blocks Circus, because Circus is not signed yet. Nothing was installed.'
}
if (Get-Process Circus -ErrorAction SilentlyContinue | Where-Object Path -eq $exe) {
    throw 'Circus is running. Close its windows and run the command again. The agents work on.'
}

New-Item $work -ItemType Directory -Force | Out-Null
Push-Location -LiteralPath $work
try {
    $latest = Get-Manifest 'latest/download'
    $manifest = if ($env:CIRCUS_VERSION) { Get-Manifest "download/v$env:CIRCUS_VERSION" } else { $latest }
    $target = $manifest.targets.'windows-x86_64'
    Install-WebView
    Write-Host "Downloading Circus $($manifest.version)..."
    New-Item 'app' -ItemType Directory | Out-Null
    Expand-Package $target 'app'
    Expand-Package $target.runtime 'app'
    Install-Core $latest
    Install-Files
    if ($manifest.commit -ne $latest.commit) {
        # Circus would bring the newest release back at once. It takes the one after it.
        @{ version = $latest.version; commit = $latest.commit; left = $true } | ConvertTo-Json -Compress |
            Set-Content -LiteralPath "$app.failed.json" -Encoding ASCII
    }
    Save-Shortcuts
}
finally {
    Pop-Location
    Remove-Item -LiteralPath $work -Recurse -Force
}

Write-Host "Circus $($manifest.version) is installed. Start it from the desktop or the Start menu."
}
