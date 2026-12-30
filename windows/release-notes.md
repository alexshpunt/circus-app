Circus for Windows x64, built from the last commit of `main` that passed all checks. It needs no WSL and no administrator.

**Install** — open PowerShell and run:

```powershell
irm https://github.com/alexshpunt/circus-app/releases/latest/download/install.ps1 | iex
```

An installed Circus updates itself. You need this page only for the first installation, for a repair or to go back.

**This program is not signed.** Windows does not know who made it. If Smart App Control of Windows 11 is on, Windows blocks Circus, and the command says so and installs nothing. If you download a file here in the browser and open it, Windows can show "Windows protected your PC". The command above does not cause this message.

**Go back to an older version** — close Circus and run this with the version that you want. The page keeps the last 14 releases. Circus stays on it until the next release.

```powershell
$env:CIRCUS_VERSION = '0.2.1017'
irm https://github.com/alexshpunt/circus-app/releases/latest/download/install.ps1 | iex
```
