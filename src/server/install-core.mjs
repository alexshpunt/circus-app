// Circus Core for a computer that has none, or the reason why it cannot run there.
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { promisify } from 'node:util';
import { findProgram } from '../real/core.mjs';
import { powershell } from './system.mjs';

const FILES = 'https://github.com/alexshpunt/circus-core/releases/latest/download/';
const IS_WINDOWS = process.platform === 'win32';
/** What Windows says about a program that a rule of the computer or a scanner refuses. */
const REFUSED = ['EPERM','EACCES','UNKNOWN'];
const BY_WSL = `Circus also runs in WSL, the Linux in Windows. In PowerShell run
  wsl --install
and then in the terminal of WSL, with Node.js 22 or later:
  npx circus-app@latest`;

/** Resolves with nothing if Circus Core runs here, or with the reason why not. */
export async function prepareCore() {
  const isThere = await findProgram().then(() => true,() => false);
  if (!isThere) {
    console.log('Circus Core runs the agents and is not on this computer. Installing it...');
    if (!await install()) return 'Circus Core could not be installed.' + (IS_WINDOWS ? '\n' + BY_WSL : '');
  }
  try {
    await promisify(execFile)(await findProgram(),['--version']);
  } catch (error) {
    if (IS_WINDOWS && REFUSED.includes(error.code)) return `Windows does not let Circus Core run on this computer.\n${BY_WSL}`;
    return `Circus Core does not run: ${error.message}`;
  }
}
async function install() {
  try {
    if (IS_WINDOWS) return await succeeds(powershell(`& ([scriptblock]::Create((Invoke-RestMethod '${FILES}fork-install.ps1')))`));
    const answer = await fetch(FILES + 'fork-install.sh');
    if (!answer.ok) throw new Error(`${answer.url} answered ${answer.status}`);
    return await succeeds(['sh','-s'],await answer.text());
  } catch (error) {
    console.error(error.cause?.message ?? error.message);
    return false;
  }
}
/** The user sees what the program tells. */
async function succeeds([program,...words], input = '') {
  const child = spawn(program,words,{stdio:['pipe','inherit','inherit'],windowsHide:true});
  child.stdin.on('error',() => {}).end(input);
  const [code] = await once(child,'exit');
  return code === 0;
}
