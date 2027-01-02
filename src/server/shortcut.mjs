// The shortcut of Circus: on the desktop and in the start menu of Windows, also for a server in WSL, or in the menu of Linux.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHECKOUT } from '../checkout.mjs';
import { VERSION } from './release.mjs';
import { powershell, quoted, run, system } from './system.mjs';

/** The app for Windows has the name Circus alone. */
const NAME = 'Circus in the browser',ABOUT = 'The chats with the agents of this computer';
const DATA = process.env.XDG_DATA_HOME ?? join(homedir(),'.local','share');
/** npx removes its own copy of the package at some time, so a shortcut starts this one. */
const COPY = join(DATA,'circus-app');
const MENU = join(DATA,'applications','circus-app.desktop');
const OPTIONS = ['--background','--window'];

const windowsPath = path => execFileSync('wslpath',['-w',path],{encoding:'utf8'}).trim();
/** The root has a path as \\\\wsl.localhost\\Ubuntu\\. A session over SSH has no variable with the name. */
const distribution = () => windowsPath('/').split('\\')[3];

/** Puts this package into the place of the copy. */
function copyPackage() {
  const draft = COPY + '.new';
  rmSync(draft,{recursive:true,force:true});
  cpSync(CHECKOUT,draft,{recursive:true});
  rmSync(COPY,{recursive:true,force:true,maxRetries:10});
  renameSync(draft,COPY);
}
/** A start of a newer package renews the one of the shortcut. */
export function renewCopy() {
  if (VERSION && existsSync(COPY) && join(COPY,'/') !== CHECKOUT) copyPackage();
}
/** Resolves with whether it worked. */
export async function createShortcut() {
  if (VERSION && join(COPY,'/') !== CHECKOUT) copyPackage();
  const folder = VERSION ? COPY : CHECKOUT,file = name => join(folder,'src',name);
  const words = [process.execPath,file('server.mjs'),...OPTIONS];
  return {
    win32:() => onWindows({target:quoted(words[0]),words:words.slice(1),icon:file('server/icon.ico')}),
    wsl:() => onWindows({
      // Only this one opens no terminal.
      target:"(@((Join-Path $env:ProgramFiles 'WSL\\wslg.exe'),(Join-Path $env:SystemRoot 'System32\\wslg.exe'),(Join-Path $env:SystemRoot 'System32\\wsl.exe'))|Where-Object {Test-Path $_})[0]",
      words:['--distribution',distribution(),'--user',userInfo().username,'--cd','~','--exec',...words],
      icon:windowsPath(file('server/icon.ico'))
    }),
    linux:() => inMenu(words,file('server/icon.svg')),
    darwin:() => false
  }[system()]();
}
/** Resolves with whether it worked. */
export async function removeShortcut() {
  rmSync(MENU,{force:true});
  if (join(COPY,'/') !== CHECKOUT) rmSync(COPY,{recursive:true,force:true,maxRetries:10});
  return !['win32','wsl'].includes(system()) || run(...powershell(`${PLACES}|Where-Object {Test-Path $_}|Remove-Item;Remove-Item (Join-Path $env:LOCALAPPDATA 'circus-app') -Recurse -Force -ErrorAction SilentlyContinue;exit 0`));
}

const PLACES = `'Desktop','Programs'|ForEach-Object {Join-Path ([Environment]::GetFolderPath($_)) ${quoted(NAME + '.lnk')}}`;
// Windows reads the icon also when WSL does not run, so it gets a copy. 7 is a minimized window: Node has a console for a moment.
function onWindows({target,words,icon}) {
  const told = words.map(word => /\s/.test(word) ? `"${word}"` : word).join(' ');
  return run(...powershell(`$folder=Join-Path $env:LOCALAPPDATA 'circus-app'
New-Item -ItemType Directory -Force $folder|Out-Null
Copy-Item -LiteralPath ${quoted(icon)} -Destination (Join-Path $folder 'circus.ico') -Force
$shell=New-Object -ComObject WScript.Shell
${PLACES}|ForEach-Object {
  $link=$shell.CreateShortcut($_)
  $link.TargetPath=${target}
  $link.Arguments=${quoted(told)}
  $link.IconLocation=Join-Path $folder 'circus.ico'
  $link.Description=${quoted(ABOUT)}
  $link.WindowStyle=7
  $link.Save()
}`));
}
function inMenu(words, icon) {
  const command = words.map(word => `"${word.replace(/[\\"`$]/g,'\\$&')}"`).join(' ');
  mkdirSync(join(DATA,'applications'),{recursive:true});
  writeFileSync(MENU,`[Desktop Entry]\nType=Application\nName=${NAME}\nComment=${ABOUT}\nExec=${command}\nIcon=${icon}\nTerminal=false\nCategories=Development;\n`);
  return true;
}
/** Where the user finds it. */
export const PLACE = ['win32','wsl'].includes(system()) ? 'on the desktop and in the start menu' : 'in the menu of your applications';
export { NAME };
