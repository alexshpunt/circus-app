// What the server starts on the computer. In WSL the desktop is the one of Windows.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { once } from 'node:events';

/** A program that stays in the foreground runs after this time. */
const STARTED_MS = 10000;
const POWERSHELL = 'WindowsPowerShell/v1.0/powershell.exe';

/** win32, wsl, linux or darwin. */
export function system() {
  if (process.platform !== 'linux') return process.platform;
  return /microsoft/i.test(readFileSync('/proc/version','utf8')) ? 'wsl' : 'linux';
}
/** Resolves with whether the program started and did not fail. */
export async function run(program, ...words) {
  // PowerShell does nothing without a console and tells no error. What it starts outlives this process anyway.
  const child = spawn(program,words,{detached:process.platform !== 'win32',stdio:'ignore',windowsHide:true});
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
/** A text in a script of PowerShell. */
export const quoted = text => `'${text.replaceAll("'","''")}'`;
/** Returns the program and its words for a script of PowerShell. */
export function powershell(script) {
  // The PATH of WSL can be without Windows.
  const inWsl = '/mnt/c/Windows/System32/' + POWERSHELL,program = existsSync(inWsl) ? inWsl : 'powershell.exe';
  const code = Buffer.from(`$ErrorActionPreference='Stop';$ProgressPreference='SilentlyContinue';${script}`,'utf16le').toString('base64');
  return [program,'-NoProfile','-NonInteractive','-EncodedCommand',code];
}
