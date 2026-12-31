import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, watch } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CHECKOUT } from './checkout.mjs';

/** The folders from which the page is built. */
const SOURCES = ['src', 'kit'];

export const git = (...args) => execFileSync('git', ['-C', CHECKOUT, ...args], {encoding: 'utf8'}).trim();

/**
 * Returns the version of the page of a commit: the number of commits up to the last one that changed the page. It grows
 * like the version of the app, and a commit that leaves the page as it is does not change it.
 */
export function versionOf(commit = 'HEAD') {
  // A copy of the files, such as the one of a check on another machine.
  if (!existsSync(join(CHECKOUT, '.git'))) return 0;
  return Number(git('rev-list', '--count', git('rev-list', '-1', commit, '--', ...SOURCES)));
}

/**
 * Gives the sources of the last commit, the version of their page and the commit to a function. The sources are the URL of a folder
 * that exists only during the call.
 */
export async function withCommit(use) {
  const commit = git('rev-parse', 'HEAD'), folder = mkdtempSync(join(tmpdir(), 'circus-commit-'));
  try {
    const archive = execFileSync('git', ['-C', CHECKOUT, 'archive', commit, ...SOURCES], {maxBuffer: Infinity});
    execFileSync('tar', ['-x', '-C', folder], {input: archive});
    return await use(pathToFileURL(folder + '/'), versionOf(commit), commit);
  } finally {
    rmSync(folder, {recursive: true});
  }
}
// Git writes each move of the checked out commit to this log, also when another worktree makes it.
export function watchCommits(refresh) {
  return watch(join(git('rev-parse', '--absolute-git-dir'), 'logs'), (_, name) => { if (name === 'HEAD') refresh(); });
}
