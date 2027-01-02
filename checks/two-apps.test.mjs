// The installed apps: the one that follows a branch, and the locks that both share. Run: node --test checks/two-apps.test.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { assemble, assembleApp } from '../src/assemble.mjs';
import { assembleStates } from '../src/states/assemble.mjs';

const createMachineLocks = createRequire(import.meta.url)('../src/machine-locks.js');
const read = file => readFileSync(new URL('../src/' + file,import.meta.url),'utf8');

test('the development app has a name of its own and the look of the finished one',() => {
  const stable = assembleApp(read),development = assembleApp(read,undefined,0,{isDevelopment:true});
  assert.equal(stable.includes('Circus Dev'),false);
  assert.ok(development.includes('Circus Dev'));
  const lookOf = html => html.match(/--head-(?:paper|strip|rule):[^;]*|exports\.tent = '[^']*'/g);
  assert.deepEqual(lookOf(development),lookOf(stable));
});

test('the prototype has a name of its own only as an app',() => {
  const example = JSON.parse(read('example.json')),app = assembleStates(read,assembleApp(read,undefined,0,{edition:'edition-prototype.js'}));
  assert.match(app,/<title>Circus Prototype/);
  assert.equal(assemble(read,example).includes('Circus Prototype'),false);
  assert.equal(assembleApp(read).includes('Circus Prototype'),false);
});

test('a checkout moves forward with its branch, and not from another one',async t => {
  const root = mkdtempSync(join(tmpdir(),'circus-test-')),work = join(root,'work'),app = join(root,'app');
  t.after(() => rmSync(root,{recursive:true}));
  const git = (folder, ...args) => execFileSync('git',['-C',folder,'-c','user.name=t','-c','user.email=t@example.com',...args],{encoding:'utf8'}).trim();
  const commit = name => {
    git(work,'commit','-q','--allow-empty','-m',name);
    return git(work,'rev-parse','HEAD');
  };
  mkdirSync(join(work,'src'),{recursive:true});
  for (const file of ['checkout.mjs','follow.mjs']) cpSync(new URL('../src/' + file,import.meta.url),join(work,'src',file));
  git(work,'init','-q','-b','main');
  git(work,'add','.');
  const first = commit('first');
  git(root,'clone','-q','--branch','main',work,app);
  const {moveForward} = await import(pathToFileURL(join(app,'src/follow.mjs')));
  const second = commit('second');
  await moveForward('main');
  assert.equal(git(app,'rev-parse','HEAD'),second);

  git(app,'checkout','-q','-b','other',first);
  await assert.rejects(moveForward('main'),/The checkout is on other/);
  assert.equal(git(app,'rev-parse','HEAD'),first);
});

/** The locks of one app. taken: the names that all apps of the computer hold. */
function createApp(taken) {
  const own = new Set();
  return createMachineLocks({
    own:{
      query:async () => ({held:[...own].map(name => ({name}))}),
      async request(name, {ifAvailable}, use) {
        if (ifAvailable && own.has(name)) return use(null);
        own.add(name);
        try {
          return await use({name});
        } finally {
          own.delete(name);
        }
      }
    },
    service:{
      async ask(op, {name}) {
        if (op === 'isTaken') return taken.has(name);
        if (op === 'leave') return taken.delete(name);
        return !taken.has(name) && !!taken.add(name);
      }
    }
  });
}

test('one app holds a lock, and the other waits for it',async () => {
  const taken = new Set(),first = createApp(taken),second = createApp(taken),done = [];
  const {promise,resolve} = Promise.withResolvers();
  const speaking = first.request('turn',async () => {
    await promise;
    done.push('first');
  });
  await new Promise(setImmediate);
  assert.equal(await second.isTaken('turn'),true);
  assert.equal(await second.request('turn',{ifAvailable:true},async lock => lock),null);
  const waiting = second.request('turn',async () => {done.push('second')});
  resolve();
  await Promise.all([speaking,waiting]);
  assert.deepEqual(done,['first','second']);
  assert.equal(await first.isTaken('turn'),false);
});
