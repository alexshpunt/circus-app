// The worktrees of this repository and the chats that work in them, for the other tools.
import { execFileSync, spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const BRANCH = 'develop', REMOTE = 'origin/' + BRANCH;
// The view Changes reads it, see src/real/changes.mjs.
export const WORKTREES = join(homedir(), '.circus/worktrees');

// A hook gets variables that bind each Git below it to the worktree of the hook.
export const gitEnv = Object.fromEntries(Object.entries(process.env).filter(([name]) => !['GIT_DIR', 'GIT_INDEX_FILE', 'GIT_WORK_TREE', 'GIT_PREFIX'].includes(name)));

export const git = (folder, ...args) => execFileSync('git', ['-C', folder, ...args], { encoding: 'utf8', maxBuffer: Infinity, env: gitEnv, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
export const ask = (folder, ...args) => spawnSync('git', ['-C', folder, ...args], { encoding: 'utf8', maxBuffer: Infinity, env: gitEnv });
export const lines = text => text.split('\n').filter(Boolean);

/** The worktrees of the repository: [{folder, branch}]. The first one is the shared checkout. */
export const readWorktrees = folder => git(folder, 'worktree', 'list', '--porcelain').split('\n\n').map(part => ({
  folder: /^worktree (.+)$/m.exec(part)[1], branch: /^branch refs\/heads\/(.+)$/m.exec(part)?.[1],
}));

/** The chats with their worktrees: [{key, session, folder}]. key is the name in the file of the worktrees. */
export function readChats() {
  const { stdout } = spawnSync('git', ['config', '--file', WORKTREES, '--get-regexp', '^chat\\..*\\.folder$'], { encoding: 'utf8' });
  return lines(stdout ?? '').map(line => {
    const key = line.slice(0, line.indexOf(' '));
    return { key, session: key.split('.')[1], folder: line.slice(line.indexOf(' ') + 1) };
  });
}
