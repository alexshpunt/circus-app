// Opens an address in the browser of the user. In WSL this is the one of Windows.
import { powershell, quoted, run, system } from './system.mjs';

// Only these open a window without tabs and an address bar.
const OF_WINDOWS = ['msedge','chrome'];
const OF_MAC = ['Google Chrome','Microsoft Edge','Chromium'];
const OF_LINUX = ['google-chrome','google-chrome-stable','chromium','chromium-browser','microsoft-edge','microsoft-edge-stable'];

async function runFirst(tries) {
  for (const words of tries) if (await run(...words)) return true;
  return false;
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
