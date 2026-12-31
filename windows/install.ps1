# Puts the build from <Folder>.next in the place of the app and creates the shortcut, which launches the Windows
# executable and not a terminal. A running app stays as it is: it takes the same build as an update.
param(
    [Parameter(Mandatory)][string]$Distribution,
    [Parameter(Mandatory)][string]$Checkout,
    # The apps, see Edition.cs.
    [Parameter(Mandatory)][ValidateSet('Circus', 'CircusStable', 'CircusPrototype')][string]$Folder
)
$ErrorActionPreference = 'Stop'
$name, $icon, $taskbarId = switch ($Folder) {
    'CircusStable' { 'Circus', 'Circus.ico', 'Circus.Stable' }
    'CircusPrototype' { 'Circus Prototype', 'CircusPrototype.ico', 'Circus.Prototype' }
    default { 'Circus Dev', 'CircusDev.ico', 'Circus.Development' }
}
$app = Join-Path $env:LOCALAPPDATA $Folder
$next = "$app.next"
$exe = Join-Path $app 'Circus.exe'
$desktop = [Environment]::GetFolderPath('DesktopDirectory')
$link = Join-Path $desktop "$name.lnk"

# Outside the folder of the app, because the shortcut can come before the first build that has the icon there.
$iconFile = "$app.ico"

function Install-Files {
    # The projects, chats and drafts are in WebView2.
    New-Item $app -ItemType Directory -Force | Out-Null
    Get-ChildItem $app -Force | Where-Object Name -ne 'WebView2' | Remove-Item -Recurse -Force
    Get-ChildItem $next -Force | Move-Item -Destination $app
    # An update that waited can be older than this build. InstallFolder.cs names the files.
    foreach ($waiting in "$app.new.json", "$app.new") {
        if (Test-Path $waiting) { Remove-Item $waiting -Recurse -Force }
    }
}

function Save-Shortcut {
    $shell = New-Object -ComObject WScript.Shell
    # Before there were two apps, the shortcut of the development app had the name of the stable one.
    $former = Join-Path $desktop 'Circus.lnk'
    if ((Test-Path $former) -and $shell.CreateShortcut($former).TargetPath -eq (Join-Path $env:LOCALAPPDATA 'Circus\Circus.exe')) {
        if (Test-Path (Join-Path $desktop 'Circus Dev.lnk')) { Remove-Item $former } else { Rename-Item $former 'Circus Dev.lnk' }
    }
    $shortcut = $shell.CreateShortcut($link)
    if ((Test-Path $link) -and $shortcut.TargetPath -ne $exe) { throw "Another program already owns $link." }
    $shortcut.TargetPath = $exe
    $shortcut.Arguments = '--live "{0}" "{1}"' -f $Distribution, $Checkout
    $shortcut.WorkingDirectory = $app
    $shortcut.Description = $name
    $shortcut.IconLocation = "$iconFile,0"
    $shortcut.Save()
    Start-Process (Join-Path $next 'Circus.exe') -ArgumentList '--mark-shortcut', "`"$link`"", $taskbarId -Wait
}

Copy-Item (Join-Path $next $icon) $iconFile -Force
Save-Shortcut
if (Get-Process Circus -ErrorAction SilentlyContinue | Where-Object Path -eq $exe) {
    Write-Host "$name runs. It finds this build as an update and installs it when you press Update, or at its next start."
}
else {
    Install-Files
    Write-Host "Installed. Start $name from its shortcut."
}
if (Test-Path $next) { Remove-Item $next -Recurse -Force }
