// Finds the commit that broke a check.
import {execFileSync} from 'node:child_process';
import {BUILD,BUILD_CHECK} from './alone.mjs';

export const git = (...args) => execFileSync('git',args,{encoding:'utf8',maxBuffer:Infinity,stdio:['ignore','pipe','pipe']}).trim();

/** The names of the checks that a commit has. */
export const checksIn = commit => [BUILD,BUILD_CHECK,...git('ls-tree','--name-only',commit,'checks/').split('\n')
  .filter(file => /\.(cjs|test\.mjs)$/.test(file)).map(file => file.slice('checks/'.length).replace(/\.cjs$/,''))];

/**
 * The search goes over the pushes first and then over the commits of one push. A single commit of a branch is no state of
 * develop: it can lack a repair that develop had already, and would then get the blame for an old fault.
 * @param {string[]} pushes The commits that develop had, the oldest first. The check passed in the first and fails in the last.
 * @param {(commit: string) => Promise<boolean>} passes
 * @returns {Promise<string|undefined>} Nothing if the check fails in the first push too: then no commit is the cause.
 */
export async function findCause(pushes,passes) {
  if (!await passes(pushes[0])) return;
  let good = 0,bad = pushes.length - 1;
  while (bad - good > 1) {
    const middle = Math.floor((good + bad) / 2);
    if (await passes(pushes[middle])) good = middle;
    else bad = middle;
  }
  const without = [pushes[good]];
  for (let cause = pushes[bad];;) {
    const middle = git('rev-list','--bisect',cause,'--not',...without);
    if (middle !== cause) {
      if (await passes(middle)) without.push(middle);
      else cause = middle;
      continue;
    }
    // The fault is older than the branch of this commit, so the push brought it in.
    for (const parent of parentsOf(cause)) if (!await passes(parent)) return pushes[bad];
    return cause;
  }
}

export const parentsOf = commit => git('log','-1','--format=%P',commit).split(' ').filter(Boolean);
export const isInside = (commit,later) => git('rev-list','-1',commit,'--not',later) === '';
