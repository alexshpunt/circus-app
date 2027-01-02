// Moves a checkout forward with its branch on the server. The one of Circus belongs to the app, see windows/install.sh. In the one
// of Circus Dev, people and agents can have open work, and then it waits. watchCommits() sees each move.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { CHECKOUT } from './checkout.mjs';

const EVERY_MS = 60_000;
/** A connection that hangs must not stop the updates. */
const LIMIT_MS = 5 * 60_000;
const run = promisify(execFile);
// Nobody can answer a question for a password here.
const git = (...args) => run('git',['-C',CHECKOUT,...args],{timeout:LIMIT_MS,env:{...process.env,GIT_TERMINAL_PROMPT:'0'}});

export async function follow(branch, last) {
  const problem = await moveForward(branch).then(() => undefined,error => error.message);
  // Open work can stand in the way for hours.
  if (problem && problem !== last) console.error(`Cannot follow ${branch}:`,problem);
  setTimeout(follow,EVERY_MS,branch,problem);
}

/** Only forward, and only on this branch: in a checkout where somebody works on another one, nothing moves. */
export async function moveForward(branch) {
  const {stdout} = await git('rev-parse','--abbrev-ref','HEAD');
  if (stdout.trim() !== branch) throw new Error(`The checkout is on ${stdout.trim()}.`);
  await git('fetch','--quiet','origin',branch);
  await git('merge','--quiet','--ff-only','FETCH_HEAD');
}
