# Puts the build from Circus.next in the place of Circus and creates the shortcut, which launches the Windows
# executable and not a terminal. A running Circus stays as it is: it takes the same build as an update.
param(
    [Parameter(Mandatory)][string]$Distribution,
    [Parameter(Mandatory)][string]$Checkout
)
$ErrorActionPreference = 'Stop'
$folder = Join-Path $env:LOCALAPPDATA 'Circus'
$next = "$folder.next"
$exe = Join-Path $folder 'Circus.exe'
$link = Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'Circus.lnk'

function Install-Files {
    # The projects, chats and drafts are in WebView2.
    New-Item $folder -ItemType Directory -Force | Out-Null
    Get-ChildItem $folder -Force | Where-Object Name -ne 'WebView2' | Remove-Item -Recurse -Force
    Get-ChildItem $next -Force | Move-Item -Destination $folder
    # An update that waited can be older than this build. InstallFolder.cs names the files.
    foreach ($waiting in "$folder.new.json", "$folder.new") {
        if (Test-Path $waiting) { Remove-Item $waiting -Recurse -Force }
    }
}

function Save-Shortcut {
    $shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
    if ((Test-Path $link) -and $shortcut.TargetPath -ne $exe) { throw "Another program already owns $link." }
    $shortcut.TargetPath = $exe
    $shortcut.Arguments = '--live "{0}" "{1}"' -f $Distribution, $Checkout
    $shortcut.WorkingDirectory = $folder
    $shortcut.Description = 'Circus'
    $shortcut.IconLocation = "$exe,0"
    $shortcut.Save()
}

Save-Shortcut
if (Get-Process Circus -ErrorAction SilentlyContinue | Where-Object Path -eq $exe) {
    Write-Host 'Circus runs. It finds this build as an update and installs it in a pause, or at its next start.'
}
else {
    Install-Files
    Write-Host 'Installed. Start Circus from its shortcut.'
}
if (Test-Path $next) { Remove-Item $next -Recurse -Force }
