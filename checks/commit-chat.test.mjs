// A commit names the chat that made it, and the command finds this chat again.
// Run: node --test checks/commit-chat.test.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const HOOKS = fileURLToPath(new URL('../.githooks/', import.meta.url));
const OWN_ADDRESS = 't1', COMMAND_ADDRESS = 't2', PERSON_ADDRESS = 't3', OTHER_ADDRESS = 't4';

/** A repository with the hooks, and a Circus Core that knows only these terminals. */
function start(t) {
  const folder = mkdtempSync(join(tmpdir(), 'circus-commit-chat-')), programs = join(folder, 'bin'), terminals = join(folder, 'terminals.json');
  t.after(() => rmSync(folder, { recursive: true }));
  mkdirSync(programs);
  writeFileSync(join(programs, 'circus'), `#!${process.execPath}
    const all = JSON.parse(require('node:fs').readFileSync(${JSON.stringify(terminals)}, 'utf8')), [verb, name, label] = process.argv.slice(2);
    if (verb === 'get') console.log(JSON.stringify(all.find(({address}) => address === name) ?? process.exit(1)));
    else console.log(JSON.stringify({terminals: all.filter(({labels}) => 'circus=' + labels?.circus === label)}));`);
  chmodSync(join(programs, 'circus'), 0o755);
  const open = list => writeFileSync(terminals, JSON.stringify(list));
  open([
    { address: OWN_ADDRESS, labels: { circus: 'session-one' } }, { address: COMMAND_ADDRESS, parent: OWN_ADDRESS, labels: { other: 'x' } },
    { address: PERSON_ADDRESS }, { address: OTHER_ADDRESS, parent: OWN_ADDRESS, labels: { circus: 'session-two' } },
  ]);
  const { HC_TERMINAL_ID, ...env } = process.env;
  const run = (program, args, terminal) => spawnSync(program, args, {
    cwd: folder, encoding: 'utf8', env: { ...env, PATH: programs + delimiter + env.PATH, ...(terminal && { HC_TERMINAL_ID: terminal }) },
  });
  const git = (args, terminal) => run('git', ['-c', 'user.name=T', '-c', 'user.email=t@example.com', '-c', 'core.hooksPath=' + HOOKS, ...args], terminal);
  git(['init', '-q']);
  return {
    open, git,
    commit: (terminal, message = 'Work', ...more) => git(['commit', '--allow-empty', '-q', '-m', message, ...more], terminal),
    chats: () => git(['log', '-1', '--format=%(trailers:key=Chat,valueonly)']).stdout.trim().split('\n'),
    find: commit => run(process.execPath, [join(HOOKS, 'chat.mjs'), commit]),
  };
}

test('a commit names the chat of its command, and a helper names itself', t => {
  const { commit, chats, find } = start(t);
  commit(COMMAND_ADDRESS, 'Work\n\nCo-authored-by: A <a@example.com>');
  assert.deepEqual(chats(), ['session-one']);
  assert.equal(find('HEAD').stdout.trim(), OWN_ADDRESS);
  commit(OTHER_ADDRESS);
  assert.deepEqual(chats(), ['session-two']);
});
test('a chat that ended is closed', t => {
  const { commit, open, find } = start(t);
  commit(OWN_ADDRESS);
  open([]);
  assert.equal(find('HEAD').stdout.trim(), 'closed');
});
test('a chat that amends a commit comes after the first one', t => {
  const { commit, chats, find } = start(t);
  commit(OWN_ADDRESS);
  commit(OWN_ADDRESS, 'Work\n\nChat: session-one', '--amend');
  assert.deepEqual(chats(), ['session-one']);
  commit(OTHER_ADDRESS, 'Work\n\nChat: session-one', '--amend');
  assert.deepEqual(chats(), ['session-one', 'session-two']);
  assert.equal(find('HEAD').stdout.trim(), OTHER_ADDRESS);
});
test('a commit of a person or without an answer of the core names no chat', t => {
  const { commit, chats, find } = start(t);
  for (const terminal of [undefined, PERSON_ADDRESS, 'unknown']) {
    assert.equal(commit(terminal).status, 0);
    assert.deepEqual(chats(), ['']);
  }
  assert.equal(find('HEAD').status, 1);
});
test('an empty message still stops the commit', t => {
  assert.notEqual(start(t).commit(OWN_ADDRESS, '').status, 0);
});
test('a merge without a name has the chat of the merged commit', t => {
  const { commit, git, find } = start(t);
  commit(OWN_ADDRESS);
  git(['switch', '-q', '-c', 'work']);
  commit(OTHER_ADDRESS);
  git(['switch', '-q', '-']);
  git(['merge', '-q', '--no-ff', '--no-verify', '-m', 'Merge pull request', 'work']);
  assert.equal(find('HEAD').stdout.trim(), OTHER_ADDRESS);
});
