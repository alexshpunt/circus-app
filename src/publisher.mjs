// Builds each commit that changes a part of the installed app, so that the app finds it as an update.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { closeSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { git } from './committed.mjs';

const CACHE = join(process.env.XDG_CACHE_HOME ?? join(homedir(),'.cache'),'circus');
const RECIPE = 'windows/publish.sh';
const WATCHER_FILES = 'windows/watcher-files.txt';
const PACKAGED = ['windows'];
const SHOWN_ERRORS = 3;
/** For a build that ends without an error line, such as a missing compiler. */
const SHOWN_LINES = 6;

/**
 * feed: the folder of the manifest. tell: gets {state,commit,error}, where state is building, ready or failed.
 * Returns {check(), retry()}. check() builds the last commit when the feed has an older one. retry() also
 * builds a commit that failed.
 */
export function createPublisher({feed,tell}) {
  let running,again = false,failed;

  function check() {
    if (running) {
      again = true;
      return;
    }
    const commit = git('rev-parse','HEAD');
    if (commit === failed) return;
    if (!changesApp(publishedCommit(feed),commit)) {
      // The commit that failed was reverted, so its error is over.
      if (failed) tell({state:'ready',commit});
      failed = undefined;
      return;
    }
    running = commit;
    tell({state:'building',commit});
    build(commit,feed).then(() => tell({state:'ready',commit}),error => {
      failed = commit;
      tell({state:'failed',commit,error:error.message});
    }).then(next);
  }
  function next() {
    running = undefined;
    if (!again) return;
    again = false;
    check();
  }
  return {check,retry() {
    failed = undefined;
    check();
  }};
}

function publishedCommit(feed) {
  try {
    return JSON.parse(readFileSync(join(feed,'manifest.json'),'utf8')).commit;
  } catch {
    return undefined;
  }
}
function changesApp(published, commit) {
  if (!published) return true;
  if (published === commit) return false;
  try {
    const watcher = git('show',`${commit}:${WATCHER_FILES}`).split('\n');
    return git('diff','--name-only',published,commit,'--',...PACKAGED,...watcher) !== '';
  } catch {
    // The published commit is gone, or this one has no recipe. Then the build tells the error.
    return true;
  }
}

/** The recipe comes from the commit too: a commit can change what belongs to a package. */
async function build(commit, feed) {
  const recipe = git('show',`${commit}:${RECIPE}`),checkout = git('rev-parse','--show-toplevel');
  // The app starts this without the profile of the user, and the shell finds the compilers there.
  const command = `exec bash -c ${[recipe,RECIPE,checkout,commit,feed].map(quote).join(' ')}`;

  // Two installed apps can build at the same time, so each has a log of its own.
  const logFile = join(CACHE,`publish-${basename(feed,'.feed')}.log`);
  mkdirSync(CACHE,{recursive:true});
  writeFileSync(logFile,'');
  // The build goes on after the app closes, so that the next start has the update. A pipe to this process would end it.
  const log = openSync(logFile,'a');
  const child = spawn(process.env.SHELL ?? '/bin/bash',['-lic',command],{detached:true,stdio:['ignore',log,log]});
  closeSync(log);

  const [code] = await once(child,'close');
  if (code !== 0) throw new Error(`${reasonOf(readFileSync(logFile,'utf8'))}\nThe whole log: ${logFile}`);
}
/** The log starts with the greeting of the shell and the progress of the compilers. */
function reasonOf(output) {
  const lines = output.replaceAll(join(CACHE,'source/'),'').split('\n').map(line => line.trim()).filter(Boolean);
  const errors = [...new Set(lines.filter(line => /\berror\b/i.test(line)))];
  return (errors.length ? errors.slice(0,SHOWN_ERRORS) : lines.slice(-SHOWN_LINES)).join('\n');
}
const quote = text => `'${text.replaceAll("'","'\\''")}'`;
