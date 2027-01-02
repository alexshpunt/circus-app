#!/usr/bin/env node
// One change of Circus from its start to develop, in a worktree of its own. docs/development.md, "A change", has the reasons.
//   node tools/change.mjs start <name>        makes the worktree ../<checkout>-<name> with the branch <name> from develop
//   node tools/change.mjs finish [--checked]  in that worktree: merges develop, tests, pushes to develop and removes the worktree
//   node tools/change.mjs list                the worktrees, and what each has that develop does not have
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, symlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { parseArgs, parseEnv } from 'node:util';
import { sessionOf } from '../.githooks/chat.mjs';

const BRANCH = 'develop', REMOTE = 'origin/' + BRANCH;
// The view Changes reads it, see src/real/changes.mjs.
const WORKTREES = join(homedir(), '.circus/worktrees');
/** Another agent can push between a merge and its push. */
const TRIES = 8;
/** A shorter line, such as a bracket, says nothing about whose work it is. */
const LEAST_LETTERS = 6, MOST_SHOWN = 40;
const HELP = `Usage:
  node tools/change.mjs start <name>
  node tools/change.mjs finish [--checked]
  node tools/change.mjs list`;

const git = (folder, ...args) => execFileSync('git', ['-C', folder, ...args], { encoding: 'utf8', maxBuffer: Infinity, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const ask = (folder, ...args) => spawnSync('git', ['-C', folder, ...args], { encoding: 'utf8', maxBuffer: Infinity });
const lines = text => text.split('\n').filter(Boolean);
const fail = text => { throw Object.assign(new Error(text), { isAnswer: true }); };

/** The worktrees of the repository. The first one is the shared checkout. */
const readWorktrees = folder => git(folder, 'worktree', 'list', '--porcelain').split('\n\n').map(part => ({
  folder: /^worktree (.+)$/m.exec(part)[1], branch: /^branch refs\/heads\/(.+)$/m.exec(part)?.[1],
}));

/** The chats with their worktrees: [{key, folder}]. */
function readChats() {
  const { stdout } = spawnSync('git', ['config', '--file', WORKTREES, '--get-regexp', '^chat\\..*\\.folder$'], { encoding: 'utf8' });
  return lines(stdout ?? '').map(line => ({ key: line.slice(0, line.indexOf(' ')), folder: line.slice(line.indexOf(' ') + 1) }));
}
function rememberChat(folder) {
  let session;
  try {
    session = sessionOf(process.env.HC_TERMINAL_ID);
  } catch {
    console.error('Circus Core does not tell the chat, so its view Changes shows the shared checkout.');
  }
  if (!session) return;
  mkdirSync(dirname(WORKTREES), { recursive: true });
  execFileSync('git', ['config', '--file', WORKTREES, `chat.${session}.folder`, folder]);
}

function start(name) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name ?? '')) fail('Give the change a short name of small letters, digits and hyphens, such as: start keep-the-cart');
  const [shared] = readWorktrees('.'), folder = `${shared.folder}-${name}`;
  if (existsSync(folder)) fail(`${folder} is there already. Take another name.`);
  git(shared.folder, 'fetch', '--quiet', 'origin', BRANCH);
  const { status, stderr } = ask(shared.folder, 'worktree', 'add', '--quiet', '--no-track', '-b', name, folder, REMOTE);
  if (status) fail(stderr.trim());
  const settings = join(shared.folder, '.local/checks.env');
  if (existsSync(settings)) {
    mkdirSync(join(folder, '.local'), { recursive: true });
    symlinkSync(settings, join(folder, '.local/checks.env'));
  }
  rememberChat(folder);
  console.log(`${folder}\nChange and commit only there. Then run in it: node tools/change.mjs finish`);
}

/** Merges develop. A conflict stays in the worktree for the agent. */
function takeDevelop(folder) {
  git(folder, 'fetch', '--quiet', 'origin', BRANCH);
  const { status, stdout, stderr } = ask(folder, 'merge', '--quiet', '--no-edit', REMOTE);
  if (!status) return;
  const files = lines(git(folder, 'diff', '--name-only', '--diff-filter=U'));
  if (!files.length) fail(`${stdout}${stderr}`.trim());
  fail(`Your change and ${BRANCH} meet in:
${files.map(file => '  ' + file).join('\n')}
Keep the work of both sides, commit the merge, and run finish again.`);
}

const wordsIn = text => text.split('\n').map(line => line.trim()).filter(line => line.length >= LEAST_LETTERS);
/**
 * The lines that came to develop and are not in the result, although this branch never had them: [{file, line}]. Only a merge by
 * hand can lose them. One that Git makes again in the same way is proven.
 */
function lostLines(folder) {
  const byHand = lines(git(folder, 'rev-list', '--merges', '--first-parent', '--parents', `${REMOTE}..HEAD`)).map(line => line.split(' '))
    .filter(([merge, own, other]) => lines(ask(folder, 'merge-tree', '--write-tree', own, other).stdout)[0] !== git(folder, 'rev-parse', merge + '^{tree}'));
  if (!byHand.length) return [];
  const textOf = (commit, file) => ask(folder, 'show', `${commit}:${file}`).stdout;
  const changed = (...range) => lines(git(folder, 'diff', '--name-only', '--no-renames', ...range));
  const found = new Map();
  for (const [, own, other] of byHand) {
    const base = git(folder, 'merge-base', own, other), files = changed(base, other);
    // A line can move to another file.
    const now = new Set([...new Set([...files, ...changed(base, 'HEAD')])].flatMap(file => wordsIn(textOf('HEAD', file))));
    for (const file of files) {
      const before = new Set(wordsIn(textOf(base, file)));
      for (const line of wordsIn(textOf(other, file))) if (!before.has(line) && !now.has(line)) found.set(file + '\n' + line, { file, line });
    }
  }
  return [...found.values()];
}

function checkMerge(folder) {
  const lost = lostLines(folder);
  if (!lost.length) return;
  const shown = Object.entries(Object.groupBy(lost.slice(0, MOST_SHOWN), ({ file }) => file));
  fail(`You merged by hand, and these lines of ${BRANCH} are not in the result:
${shown.map(([file, entries]) => [file, ...entries.map(({ line }) => '  ' + line.slice(0, 200))].join('\n')).join('\n')}${lost.length > MOST_SHOWN ? `\nand ${lost.length - MOST_SHOWN} more` : ''}
Bring back the work of others that is missing and commit. If a line is only written in another way now, run: finish --checked`);
}

/** Builds the page, starts the program and tries it. Documents need none of it. */
function smokeTest(folder) {
  const files = lines(git(folder, 'diff', '--name-only', REMOTE, 'HEAD'));
  if (files.every(file => /\.(md|drawio)$/.test(file))) return;
  console.log('The smoke test runs…');
  const settings = join(folder, '.local/checks.env'), other = existsSync(settings) && parseEnv(readFileSync(settings, 'utf8')).CHECKS_SMOKE;
  const [program, ...words] = other ? [other] : [process.execPath, 'checks/run.mjs', 'live'];
  const { status, stdout, stderr, error } = spawnSync(program, words, { cwd: folder, encoding: 'utf8', maxBuffer: Infinity, env: { ...process.env, CHECKS_MACHINE: '1' } });
  if (error) fail(`The smoke test did not start: ${error.message}`);
  if (status) fail(`${stdout}${stderr}\nThe smoke test failed, so nothing was pushed.`);
}

function push(folder) {
  for (let left = TRIES; left; left--) {
    const { status, stderr } = ask(folder, 'push', '--quiet', 'origin', 'HEAD:' + BRANCH);
    if (!status) return;
    git(folder, 'fetch', '--quiet', 'origin', BRANCH);
    // A hook or the server refused it. Without that, somebody was faster.
    if (!ask(folder, 'merge-base', '--is-ancestor', REMOTE, 'HEAD').status) fail(`${stderr.trim()}\nThe push failed. Your commits are still here.`);
    takeDevelop(folder);
  }
  fail(`${BRANCH} moved before each of ${TRIES} pushes. Run finish again.`);
}

/** The app reads the shared checkout. Its watcher moves it too, but only once in a minute. */
function moveShared({ folder, branch }) {
  if (branch !== BRANCH) return;
  const { status, stderr } = ask(folder, 'merge', '--quiet', '--ff-only', REMOTE);
  if (status) console.error(`${folder} did not move forward, because it has other changes:\n${stderr.trim()}`);
}

function finish({ checked }) {
  const folder = git('.', 'rev-parse', '--show-toplevel'), [shared, ...rest] = readWorktrees(folder);
  const own = rest.find(tree => tree.folder === folder);
  if (!own) fail('This is the shared checkout. Run finish in the worktree of your change.');
  if (!own.branch || [BRANCH, 'main'].includes(own.branch)) fail('This worktree has no branch of its own.');
  const open = git(folder, 'status', '--porcelain');
  if (open) fail(`Commit your work first, or remove it:\n${open}`);

  takeDevelop(folder);
  const count = lines(git(folder, 'rev-list', '--no-merges', REMOTE + '..HEAD')).length;
  if (count) {
    if (!checked) checkMerge(folder);
    smokeTest(folder);
    push(folder);
  }
  const commit = git(folder, 'rev-parse', '--short', 'HEAD');
  if (ask(folder, 'rev-parse', '--verify', '--quiet', 'refs/remotes/origin/' + own.branch).stdout) ask(folder, 'push', '--quiet', 'origin', '--delete', own.branch);
  moveShared(shared);
  // Git does not run in a folder that is gone.
  process.chdir(shared.folder);
  git(shared.folder, 'worktree', 'remove', folder);
  git(shared.folder, 'branch', '--quiet', '-D', own.branch);
  for (const { key, folder: other } of readChats()) if (other === folder) spawnSync('git', ['config', '--file', WORKTREES, '--remove-section', key.replace(/\.folder$/, '')]);
  console.log(count ? `${commit} is on ${BRANCH}, and ${folder} is gone.` : `There was nothing to push. ${folder} is gone.`);
}

function list() {
  const [shared, ...rest] = readWorktrees('.'), chats = readChats();
  if (!rest.length) console.log('No worktrees.');
  for (const { folder, branch } of rest) {
    const [count, age] = [git(shared.folder, 'rev-list', '--count', '--no-merges', `${REMOTE}..${branch ?? git(folder, 'rev-parse', 'HEAD')}`), git(folder, 'log', '-1', '--format=%cr')];
    const open = lines(git(folder, 'status', '--porcelain')).length, chat = chats.find(entry => entry.folder === folder)?.key.split('.')[1];
    console.log([basename(folder), count === '0' ? 'all in develop' : `${count} commits not in develop`, `${open} files without a commit`, `last commit ${age}`, ...(chat ? ['chat ' + chat] : [])].join(' · '));
  }
}

try {
  const { values, positionals: [command, ...words] } = parseArgs({ allowPositionals: true, options: { checked: { type: 'boolean' } } });
  if (command === 'start' && words.length < 2) start(words[0]);
  else if (command === 'finish' && !words.length) finish(values);
  else if (command === 'list' && !words.length) list();
  else fail(HELP);
} catch (error) {
  console.error(error.isAnswer ? error.message : error.stderr || error.stack);
  process.exitCode = 1;
}
