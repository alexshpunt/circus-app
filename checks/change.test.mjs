// A change from its start to develop, with a server and two agents that work at the same time.
// Run: node --test checks/change.test.mjs
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const source = new URL('../', import.meta.url);

/** A server, the shared checkout of its branch develop, and a Circus Core that knows one chat. */
function begin(t) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'circus-change-'))), app = join(root, 'app'), home = join(root, 'home');
  t.after(() => rmSync(root, { recursive: true }));
  const env = { ...process.env, HOME: home, USERPROFILE: home, HC_TERMINAL_ID: 't1', 
    // A git that logs in by itself looks for its accounts in the home.
    PATH: [join(root, 'bin'), '/usr/local/bin', '/usr/bin', '/bin'].join(':'),
    GIT_AUTHOR_NAME: 'Ada', GIT_AUTHOR_EMAIL: 'ada@example.com', GIT_COMMITTER_NAME: 'Ada', GIT_COMMITTER_EMAIL: 'ada@example.com' };
  const git = (folder, ...args) => execFileSync('git', ['-C', folder, ...args], { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const put = (folder, files) => {
    for (const [name, text] of Object.entries(files)) writeFileSync(join(folder, name), text);
  };
  const commit = (folder, files) => {
    put(folder, files);
    git(folder, 'add', '.');
    git(folder, 'commit', '-qm', 'Work');
  };
  for (const folder of [home, join(root, 'bin'), join(app, 'tools'), join(app, '.githooks'), join(app, 'checks')]) mkdirSync(folder, { recursive: true });
  put(root, { 'bin/circus': '#!/bin/sh\nif [ "$1" = ls ]; then echo \'{"terminals":[{"address":"t7"}]}\'; else echo \'{"labels":{"circus":"session-one"}}\'; fi\n' });
  chmodSync(join(root, 'bin/circus'), 0o755);
  for (const name of ['tools/change.mjs', 'tools/overlaps.mjs', 'tools/worktrees.mjs', '.githooks/chat.mjs', '.githooks/pre-commit']) cpSync(new URL(name, source), join(app, name));
  git(root, 'init', '-q', '--bare', '-b', 'develop', 'server.git');
  git(app, 'init', '-q', '-b', 'develop');
  git(app, 'remote', 'add', 'origin', join(root, 'server.git'));
  // The smoke test of this small program.
  commit(app, { '.gitignore': '.local/\n', 'checks/run.mjs': "import { existsSync } from 'node:fs';\nif (existsSync('broken.js')) { console.log('FAIL live'); process.exitCode = 1; }\n",
    'list.txt': 'first line\nsecond line\nthird line\n' });
  git(app, 'push', '-q', '-u', 'origin', 'develop');
  mkdirSync(join(app, '.local'));
  put(app, { '.local/checks.env': 'CHROMIUM_PATH=/browser\n' });
  const run = (folder, ...args) => {
    const { status, stdout, stderr } = spawnSync(process.execPath, ['tools/change.mjs', ...args], { cwd: folder, env, encoding: 'utf8' });
    return { status, text: stdout + stderr };
  };
  const chats = () => existsSync(join(home, '.circus/worktrees')) ? readFileSync(join(home, '.circus/worktrees'), 'utf8') : '';
  const begun = name => {
    const { status, text } = run(app, 'start', name);
    assert.equal(status, 0, text);
    return `${app}-${name}`;
  };
  return { app, env, git, put, commit, run, begun, chats, develop: name => git(join(root, 'server.git'), 'show', 'develop:' + name) };
}

test('a change goes to develop, and its worktree goes away', t => {
  const { app, git, commit, run, begun, chats, develop } = begin(t), tree = begun('cart');
  assert.match(chats(), new RegExp(tree));
  assert.match(readFileSync(join(tree, '.local/checks.env'), 'utf8'), /CHROMIUM_PATH/);
  commit(tree, { 'cart.js': 'keep();' });
  assert.match(run(app, 'list').text, /app-cart · 1 commits not in develop · 0 files .* chat session-one/);
  const { status, text } = run(tree, 'finish');
  assert.equal(status, 0, text);
  assert.equal(develop('cart.js'), 'keep();');
  // The app shows it at once.
  assert.ok(existsSync(join(app, 'cart.js')));
  assert.equal(existsSync(tree), false);
  assert.equal(git(app, 'branch', '--list', 'cart'), '');
  assert.equal(chats().trim(), '');
});

test('the changes of two agents both arrive, and the files of a third one stay', t => {
  const { app, put, commit, run, begun, develop } = begin(t), one = begun('one'), two = begun('two');
  put(app, { 'list.txt': 'of a third agent\n' });
  commit(one, { 'list.txt': 'zero line\nfirst line\nsecond line\nthird line\n' });
  commit(two, { 'two.js': 'two();' });
  const first = run(one, 'finish');
  assert.equal(first.status, 0, first.text);
  assert.match(first.text, /did not move forward/);
  assert.equal(readFileSync(join(app, 'list.txt'), 'utf8'), 'of a third agent\n');
  const second = run(two, 'finish');
  assert.equal(second.status, 0, second.text);
  assert.match(develop('list.txt'), /^zero line/);
  assert.equal(develop('two.js'), 'two();');
});

test('a merge by hand cannot lose the work of another agent in silence', t => {
  const { git, commit, run, begun, develop } = begin(t), one = begun('one'), two = begun('two');
  commit(one, { 'list.txt': 'first line\nsecond line of one\nthird line\n' });
  commit(two, { 'list.txt': 'first line\nsecond line of two\nthird line\n' });
  assert.equal(run(one, 'finish').status, 0);
  const conflict = run(two, 'finish');
  assert.equal(conflict.status, 1);
  assert.match(conflict.text, /meet in:\n {2}list\.txt/);
  assert.match(run(two, 'finish').text, /Commit your work first/);
  commit(two, { 'list.txt': 'first line\nsecond line of two\nthird line\n' });
  const lost = run(two, 'finish');
  assert.equal(lost.status, 1);
  assert.match(lost.text, /list\.txt\n {2}second line of one/);
  assert.match(develop('list.txt'), /of one/);
  commit(two, { 'list.txt': 'first line\nsecond line of one\nsecond line of two\nthird line\n' });
  const { status, text } = run(two, 'finish');
  assert.equal(status, 0, text);
  assert.match(develop('list.txt'), /of one\nsecond line of two/);
  const three = begun('three');
  git(three, 'commit', '-q', '--allow-empty', '-m', 'Nothing');
  assert.equal(run(three, 'finish', '--checked').status, 0);
});

test('a failed smoke test, a file without a commit and the shared checkout stop the finish', t => {
  const { app, git, put, commit, run, begun } = begin(t), tree = begun('cart'), before = git(app, 'rev-parse', 'origin/develop');
  put(tree, { 'open.js': 'open();' });
  assert.match(run(tree, 'finish').text, /Commit your work first[^]*open\.js/);
  commit(tree, { 'broken.js': 'broken(' });
  const { status, text } = run(tree, 'finish');
  assert.equal(status, 1);
  assert.match(text, /FAIL live[^]*nothing was pushed/);
  assert.match(run(app, 'finish').text, /shared checkout/);
  assert.equal(git(app, 'ls-remote', 'origin', 'develop').split('\t')[0], before);
  assert.ok(existsSync(tree));
  assert.match(run(app, 'start', 'cart').text, /is there already/);
  assert.match(run(app, 'start', 'Two words').text, /short name/);
});

test('an agent sees who else changes its files, also before the other one commits, and nothing is refused', t => {
  const { app, env, put, git, commit, run, begun } = begin(t), one = begun('one');
  commit(one, { 'list.txt': 'first line\nsecond line of one\nthird line\n', 'one.js': 'one();' });
  const start = run(app, 'start', 'two'), two = app + '-two';
  assert.match(start.text, /Others change now:\n {2}app-one · .* · list\.txt, one\.js/);
  assert.match(run(two, 'others', 'list.txt').text, /other lines[^]*app-one · .* · list\.txt/);
  assert.match(run(two, 'others', 'new.js').text, /Nobody else/);

  put(two, { 'list.txt': 'first line\nsecond line of two\nthird line\n' });
  assert.match(run(one, 'others').text, /the same lines[^]*app-two · chat t7 · list\.txt/);
  // The hook of the commit says it too.
  git(two, 'config', 'core.hooksPath', '.githooks');
  git(two, 'add', '.');
  const { status, stderr } = spawnSync('git', ['-C', two, 'commit', '-qm', 'Work'], { encoding: 'utf8', env });
  assert.equal(status, 0, stderr);
  assert.match(stderr, /the same lines[^]*app-one · .* · list\.txt/);
  assert.equal(git(two, 'status', '--porcelain'), '');
});
