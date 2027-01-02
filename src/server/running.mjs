// The server that runs already. Only one runs for a user, and a second start talks with it.
import { spawn } from 'node:child_process';
import { closeSync } from 'node:fs';
import { homedir } from 'node:os';
import { setTimeout as pause } from 'node:timers/promises';
import { openLog, readKept } from './kept.mjs';

const START_MS = 30000,STOP_MS = 10000,STEP_MS = 100;

async function post({key,port}, path, value) {
  try {
    const answer = await fetch(`http://127.0.0.1:${port}${path}`,{
      method:'POST',headers:{authorization:'Bearer ' + key,origin:`http://127.0.0.1:${port}`},body:value && JSON.stringify(value)
    });
    return answer.ok ? answer : undefined;
  } catch { /* Nobody listens there. */ }
}
/** Resolves with {ticket, version}, or with nothing if no server runs. */
export async function askRunning(kept) {
  return (await post(kept,'/tickets'))?.json();
}
/** Resolves with whether one ran. Its port is free then. */
export async function stopRunning(kept) {
  if (!await post(kept,'/stop')) return false;
  for (const end = Date.now() + STOP_MS;Date.now() < end && await askRunning(kept);) await pause(STEP_MS);
  return true;
}
/** Lets other devices in at an address. Resolves with the code for the next one. */
export async function openOutside(kept, address) {
  return (await (await post(kept,'/outside',{address})).json()).code;
}
/** Takes the access from all other devices. */
export const closeOutside = kept => post(kept,'/outside',{});
/** Starts a server that has no terminal and outlives this process. Resolves with {kept, running} when it answers, or with nothing. */
export async function startInBackground(entry, words) {
  const log = openLog();
  // Its folder must not be one that the user wants to remove.
  const child = spawn(process.execPath,[entry,'--no-open',...words],{detached:true,windowsHide:true,stdio:['ignore',log,log],cwd:homedir()});
  closeSync(log);
  child.unref();
  for (const end = Date.now() + START_MS;Date.now() < end && child.exitCode === null;await pause(STEP_MS)) {
    const kept = readKept(),running = await askRunning(kept);
    if (running) return {kept,running};
  }
}
