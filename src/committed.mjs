import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, watch } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CHECKOUT } from './checkout.mjs';

export const git = (...args) => execFileSync('git', ['-C', CHECKOUT, ...args], {encoding: 'utf8'}).trim();

/** Gives the sources of the last commit to a function, as the URL of a folder that exists only during the call. */
export async function withCommit(use) {
  const folder = mkdtempSync(join(tmpdir(), 'circus-commit-'));
  try {
    const archive = execFileSync('git', ['-C', CHECKOUT, 'archive', 'HEAD', 'src', 'kit'], {maxBuffer: Infinity});
    execFileSync('tar', ['-x', '-C', folder], {input: archive});
    return await use(pathToFileURL(folder + '/'));
  } finally {
    rmSync(folder, {recursive: true});
  }
}
// Git writes each move of the checked out commit to this log, also when another worktree makes it.
export function watchCommits(refresh) {
  return watch(join(git('rev-parse', '--absolute-git-dir'), 'logs'), (_, name) => { if (name === 'HEAD') refresh(); });
}
