// Opens an address in the browser of the user. In WSL this is the one of Windows.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { once } from 'node:events';

/** A browser that starts stays in the foreground. So after this time it runs. */
const STARTED_MS = 10000;
const POWERSHELL = 'WindowsPowerShell/v1.0/powershell.exe';
const quoted = text => `'${text.replaceAll("'","''")}'`;
// Only these open a window without tabs and an address bar.
const OF_WINDOWS = ['msedge','chrome'];
const OF_MAC = ['Google Chrome','Microsoft Edge','Chromium'];
const OF_LINUX = ['google-chrome','google-chrome-stable','chromium','chromium-browser','microsoft-edge','microsoft-edge-stable'];

function system() {
  if (process.platform !== 'linux') return process.platform;
  return /microsoft/i.test(readFileSync('/proc/version','utf8')) ? 'wsl' : 'linux';
}
/** Resolves with whether the program started and did not fail. */
async function run(program, ...words) {
  const child = spawn(program,words,{detached:true,stdio:'ignore',windowsHide:true});
  child.unref();
  const timer = Promise.withResolvers(),wait = setTimeout(() => timer.resolve([0]),STARTED_MS);
  try {
    const [code] = await Promise.race([once(child,'exit'),timer.promise]);
    return code === 0;
  } catch {
    return false;
  } finally {
    clearTimeout(wait);
  }
}
async function runFirst(tries) {
  for (const words of tries) if (await run(...words)) return true;
  return false;
}
function powershell(script) {
  // The PATH of WSL can be without Windows.
  const inWsl = '/mnt/c/Windows/System32/' + POWERSHELL,program = existsSync(inWsl) ? inWsl : 'powershell.exe';
  const code = Buffer.from(`$ErrorActionPreference='Stop';${script}`,'utf16le').toString('base64');
  return [program,'-NoProfile','-NonInteractive','-EncodedCommand',code];
}

/** Opens a tab in the browser of the system, or in the program that BROWSER names. Resolves with whether it worked. */
export function openTab(address) {
  if (process.env.BROWSER) return run(process.env.BROWSER,address);
  return run(...{
    win32:() => powershell(`Start-Process ${quoted(address)}`),
    wsl:() => powershell(`Start-Process ${quoted(address)}`),
    darwin:() => ['open',address],
    linux:() => ['xdg-open',address]
  }[system()]());
}
/** Opens a window without tabs and an address bar, in Edge, Chrome or Chromium. Resolves with whether it worked. */
export function openWindow(address) {
  const word = '--app=' + address;
  const ofWindows = () => OF_WINDOWS.map(name => powershell(`Start-Process ${name} -ArgumentList ${quoted(word)}`));
  return runFirst({
    win32:ofWindows,
    wsl:ofWindows,
    darwin:() => OF_MAC.map(name => ['open','-na',name,'--args',word]),
    linux:() => OF_LINUX.map(name => [name,word])
  }[system()]());
}
