// Tells which files other agents change now, in their worktrees and also without a commit. It only warns: a lock would make
// the agents wait, and some agents forget to open it. docs/development.md, "A change", has the reasons.
import { execFile, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { promisify } from 'node:util';
import { addressOf, TRAILER } from '../.githooks/chat.mjs';
import { ask, git, gitEnv, lines, readChats, readWorktrees, REMOTE } from './worktrees.mjs';

const MOST_FILES = 12;
const run = promisify(execFile);

/** The files of a worktree that are not as in develop, with and without a commit. It takes no lock, because an agent works there. */
async function changedFiles(folder) {
  const read = async (...args) => lines((await run('git', ['--no-optional-locks', '-C', folder, ...args], { maxBuffer: Infinity, env: gitEnv })).stdout);
  const [changed, added] = await Promise.all([read('diff', '--name-only', '--no-renames', '--merge-base', REMOTE), read('ls-files', '--others', '--exclude-standard')]);
  return [...changed, ...added];
}

/** All other worktrees with changes: [{folder, isShared, files}]. */
async function readOthers(own) {
  const trees = readWorktrees(own).map((tree, at) => ({ ...tree, isShared: !at })).filter(({ folder }) => folder !== own && existsSync(folder));
  const read = await Promise.all(trees.map(async tree => ({ ...tree, files: await changedFiles(tree.folder) })));
  return read.filter(({ files }) => files.length);
}

/** Who works in a worktree, in words, or nothing if its chat is closed: then nobody changes these files now. */
function nameOwner({ folder, isShared }) {
  // Nobody owns the shared checkout.
  if (isShared) return 'no commit yet, chat unknown';
  const session = readChats().find(chat => chat.folder === folder)?.session
    ?? lines(git(folder, 'log', '-1', '--no-merges', `--format=%(trailers:key=${TRAILER},valueonly)`, REMOTE + '..HEAD')).at(-1);
  if (!session) return 'chat unknown';
  try {
    const address = addressOf(session);
    return address === 'closed' ? undefined : 'chat ' + address;
  } catch {
    // Without Circus Core there is still the worktree to look at.
    return 'chat ' + session;
  }
}

/** Would Git need a person to join the two versions of a file? */
function meets(own, other, file) {
  const [ours, theirs] = [join(own, file), join(other, file)];
  if (!existsSync(ours) || !existsSync(theirs)) return true;
  const base = git(own, 'merge-base', 'HEAD', git(other, 'rev-parse', 'HEAD')), folder = mkdtempSync(join(tmpdir(), 'circus-overlap-'));
  try {
    writeFileSync(join(folder, 'base'), ask(own, 'show', `${base}:${file}`).stdout);
    return spawnSync('git', ['merge-file', '--stdout', ours, join(folder, 'base'), theirs], { maxBuffer: Infinity, env: gitEnv }).status !== 0;
  } finally {
    rmSync(folder, { recursive: true });
  }
}

/** What the agent in the worktree `own` must know before it changes or commits these files. Without files: all that it changed. Empty if it is alone. */
export async function tellOverlaps(own, files) {
  const [others, mine] = await Promise.all([readOthers(own), files ?? changedFiles(own)]);
  const same = [], other = [];
  for (const tree of others) {
    const shared = mine.filter(file => tree.files.includes(file)), owner = shared.length && nameOwner(tree);
    if (!owner) continue;
    const where = `${relative(join(own, '..'), tree.folder)} · ${owner}`, { meeting = [], apart = [] } = Object.groupBy(shared, file => meets(own, tree.folder, file) ? 'meeting' : 'apart');
    if (meeting.length) same.push(`  ${where} · ${meeting.join(', ')}`);
    if (apart.length) other.push(`  ${where} · ${apart.join(', ')}`);
  }
  return [
    ...(same.length ? ['Others change the same lines now. Read their version in that folder and agree with the chat: circus send <chat> "…"', ...same] : []),
    ...(other.length ? ['Others change other lines of these files now. Git joins them, so look only if you change the same behavior:', ...other] : []),
  ].join('\n');
}

/** What all others change now, a line for each worktree. */
export async function tellOthers(own) {
  const others = await readOthers(own);
  return others.flatMap(tree => {
    const owner = nameOwner(tree), more = tree.files.length - MOST_FILES;
    return owner ? [`  ${relative(join(own, '..'), tree.folder)} · ${owner} · ${tree.files.slice(0, MOST_FILES).join(', ')}${more > 0 ? ` and ${more} more` : ''}`] : [];
  }).join('\n');
}
