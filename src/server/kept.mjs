import { mkdirSync, openSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createKey } from './access.mjs';

const FOLDER = join(process.env.XDG_STATE_HOME ?? join(homedir(),'.local','state'),'circus'),FILE = join(FOLDER,'server.json');
/** The browser keeps the windows by the address, so the server must have the same port each time. */
const PORT = 41780;

/** What the server keeps for its next start: {key, port, outside}, see access.mjs. A page that is still open goes on after it. */
export function readKept() {
  try {
    const {key,port,outside} = JSON.parse(readFileSync(FILE,'utf8'));
    if (key && port) return {key,port,outside};
  } catch (error) {
    // A broken file gets a new key.
    if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
  }
  return {key:createKey(),port:PORT};
}
const makeFolder = () => mkdirSync(FOLDER,{recursive:true,mode:0o700});
/** Returns the open file for what a server without a terminal tells. */
export function openLog() {
  makeFolder();
  return openSync(join(FOLDER,'server.log'),'w',0o600);
}
export function keep(kept) {
  makeFolder();
  const draft = FILE + '.' + process.pid;
  writeFileSync(draft,JSON.stringify(kept),{mode:0o600});
  renameSync(draft,FILE);
}
