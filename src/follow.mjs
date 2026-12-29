// Moves a checkout forward with its branch on the server, for the app that shows the finished versions. This checkout
// belongs to the app, see windows/install.sh. watchCommits() sees each move.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { CHECKOUT } from './checkout.mjs';

const EVERY_MS = 60_000;
/** A connection that hangs must not stop the updates. */
const LIMIT_MS = 5 * 60_000;
const run = promisify(execFile);
// Nobody can answer a question for a password here.
const git = (...args) => run('git',['-C',CHECKOUT,...args],{timeout:LIMIT_MS,env:{...process.env,GIT_TERMINAL_PROMPT:'0'}});

export async function follow(branch) {
  await moveForward(branch).catch(error => console.error(`Cannot follow ${branch}:`,error.message));
  setTimeout(follow,EVERY_MS,branch);
}

/** Only forward, and only on this branch: in a checkout where somebody works on another one, nothing moves. */
export async function moveForward(branch) {
  const {stdout} = await git('rev-parse','--abbrev-ref','HEAD');
  if (stdout.trim() !== branch) throw new Error(`The checkout is on ${stdout.trim()}.`);
  await git('fetch','--quiet','origin',branch);
  await git('merge','--quiet','--ff-only','FETCH_HEAD');
}
