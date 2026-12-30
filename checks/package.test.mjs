// The package with the app and the watcher: when it is built, what is in it and how it is used.
// Run: node --test checks/package.test.mjs
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';

const LIMIT_MS = 20000;
const source = path => new URL('../' + path,import.meta.url);
const WATCHER_FILES = 'windows/watcher-files.txt';

function createFolder(t) {
  const folder = mkdtempSync(join(tmpdir(),'circus-package-'));
  t.after(() => rmSync(folder,{recursive:true}));
  return folder;
}
async function until(check) {
  for (const end = Date.now() + LIMIT_MS; Date.now() < end; await new Promise(done => setTimeout(done,20))) if (check()) return;
  assert.fail('It did not happen in time');
}

test('the package has every file that the watcher imports or runs',() => {
  const found = new Set();
  function visit(file) {
    if (found.has(file)) return;
    found.add(file);
    const imports = readFileSync(source(file),'utf8').matchAll(/^import\s(?:[^'"]*from\s*)?['"](\.[^'"]+)['"]/gm);
    for (const [,path] of imports) visit(new URL(path,'file:///' + file).pathname.slice(1));
  }
  visit('src/windows-preview.mjs');
  visit('src/windows-agents.mjs');
  // The programs of the built-in extensions, and what the watcher reads to find them.
  const readJson = file => JSON.parse(readFileSync(source(file),'utf8')),folder = 'src/built-in/';
  found.add(folder + 'index.json');
  for (const name of readJson(folder + 'index.json')) {
    const {circus,files} = readJson(`${folder}${name}/package.json`);
    if (circus.servers) for (const file of ['package.json',...files.filter(file => file.startsWith('server/'))]) found.add(`${folder}${name}/${file}`);
  }
  assert.deepEqual(readFileSync(source(WATCHER_FILES),'utf8').trim().split('\n'),[...found].sort());
});

// This recipe fails for a commit with the word "broken" in the app.
const RECIPE = `checkout=$1 commit=$2 feed=$3
if git -C "$checkout" show "$commit:windows/app.cs" | grep -q broken; then
  echo 'Determining projects to restore...'
  echo 'app.cs(1,1): error'
  echo '1 of 2 steps done'
  exit 1
fi
mkdir -p "$feed"
echo "{\\"commit\\":\\"$commit\\"}" >"$feed/manifest.json"
`;

/** A repository with the watcher and a recipe. commit() writes a file and returns the new commit. */
function createCheckout(folder, recipe) {
  const checkout = join(folder,'checkout');
  const git = (...args) => execFileSync('git',['-C',checkout,'-c','user.name=t','-c','user.email=t@example.com',...args],{encoding:'utf8'}).trim();
  const commit = (file, text) => {
    writeFileSync(join(checkout,file),text);
    git('add','.');
    git('commit','-qm',text);
    return git('rev-parse','HEAD');
  };
  for (const path of ['src','windows']) mkdirSync(join(checkout,path),{recursive:true});
  for (const file of ['src/checkout.mjs','src/committed.mjs','src/publisher.mjs']) cpSync(source(file),join(checkout,file));
  writeFileSync(join(checkout,'windows/publish.sh'),recipe);
  writeFileSync(join(checkout,WATCHER_FILES),'src/publisher.mjs\nsrc/live.mjs\n');
  git('init','-q');
  return {git,commit,publisher:pathToFileURL(join(checkout,'src/publisher.mjs')).href};
}
/** Each build loads the profile of the user, and a real one can take seconds. */
const buildEnvironment = folder => ({SHELL:'/bin/bash',HOME:folder,XDG_CACHE_HOME:join(folder,'cache')});

test('a commit that changes the installed app is built once',{timeout:60000},async t => {
  const folder = createFolder(t),feed = join(folder,'feed');
  const {git,commit,publisher:module} = createCheckout(folder,RECIPE);
  const first = commit('windows/app.cs','first');

  Object.assign(process.env,buildEnvironment(folder));
  const {createPublisher} = await import(module);
  let told = [];
  const publisher = createPublisher({feed,tell:({state,commit,error}) => told.push(error ? [state,commit,error] : [state,commit])});
  // Returns what the publisher told until its last build ended.
  const take = async count => {
    await until(() => told.length === count);
    const taken = told;
    told = [];
    return taken;
  };

  publisher.check();
  assert.deepEqual(await take(2),[['building',first],['ready',first]]);
  assert.equal(JSON.parse(readFileSync(join(feed,'manifest.json'),'utf8')).commit,first);
  publisher.check();
  commit('README.md','no part of the app');
  publisher.check();
  assert.deepEqual(told,[]);

  // The user can ask for another try. The commit itself does not start one.
  const broken = commit('windows/app.cs','broken');
  publisher.check();
  const [,[state,,error]] = await take(2);
  assert.equal(state,'failed');
  assert.match(error,/^app\.cs\(1,1\): error\nThe whole log: .*publish-feed\.log$/);
  publisher.check();
  assert.deepEqual(told,[]);
  publisher.retry();
  assert.deepEqual((await take(2)).map(([state,commit]) => [state,commit]),[['building',broken],['failed',broken]]);

  // A revert needs no build, but the error must go.
  const reverted = commit('windows/app.cs','first');
  publisher.check();
  assert.deepEqual(await take(1),[['ready',reverted]]);
  publisher.check();
  assert.deepEqual(told,[]);

  // A commit during a build waits for its end.
  const fixed = commit('windows/app.cs','fixed');
  publisher.check();
  const watcher = commit('src/live.mjs','a file of the watcher');
  publisher.check();
  assert.deepEqual(await take(4),[['building',fixed],['ready',fixed],['building',watcher],['ready',watcher]]);

  // The user can check out a commit from before the updates. The watcher must stay.
  git('rm','-rq','windows');
  git('commit','-qm','without a recipe');
  publisher.check();
  assert.match((await take(2))[1].at(-1),/windows\/publish\.sh/);
});

test('a build goes on after the app closes',{timeout:60000},async t => {
  const folder = createFolder(t),feed = join(folder,'feed'),env = buildEnvironment(folder);
  const go = join(folder,'go');
  const {commit,publisher} = createCheckout(folder,`echo started
until [[ -e '${go}' ]]; do sleep .05; done
echo 'goes on'
mkdir "$3"
echo "$2" >"$3/manifest.json"
`);
  const built = commit('windows/app.cs','first');

  const script = `import {createPublisher} from '${publisher}'; createPublisher({feed:'${feed}',tell() {}}).check()`;
  const watcher = spawn(process.execPath,['--input-type=module','-e',script],{env:{...process.env,...env}});
  const log = join(env.XDG_CACHE_HOME,'circus/publish-feed.log');
  await until(() => existsSync(log) && readFileSync(log,'utf8').includes('started'));
  watcher.kill();
  await once(watcher,'close');

  writeFileSync(go,'');
  await until(() => existsSync(join(feed,'manifest.json')));
  await until(() => readFileSync(join(feed,'manifest.json'),'utf8').trim() === built);
});

// The compiler without its work. The real one also leaves a server that goes on after the build.
const DOTNET = `#!/bin/bash\nsleep ${2 * LIMIT_MS / 1000} >/dev/null 2>&1 &\n`;

test('a build does not wait for the compiler server of the build before',t => {
  const folder = createFolder(t),checkout = join(folder,'checkout'),feed = join(folder,'feed');
  for (const path of ['bin','checkout/src','checkout/windows']) mkdirSync(join(folder,path),{recursive:true});
  writeFileSync(join(folder,'bin/dotnet'),DOTNET,{mode:0o755});
  writeFileSync(join(checkout,'src/build.mjs'),'');
  writeFileSync(join(checkout,WATCHER_FILES),'src/build.mjs\n');
  cpSync(source('windows/build-package.sh'),join(checkout,'windows/build-package.sh'));
  const git = (...args) => execFileSync('git',['-C',checkout,'-c','user.name=t','-c','user.email=t@example.com',...args],{encoding:'utf8'}).trim();
  git('init','-q');
  git('add','.');
  // A build takes everything from its commit.
  rmSync(join(checkout,'windows/build-package.sh'));
  // As publisher.mjs starts it: only the text, without its file.
  const recipe = readFileSync(source('windows/publish.sh'),'utf8');

  const env = {...process.env,XDG_CACHE_HOME:join(folder,'cache'),PATH:`${join(folder,'bin')}:${process.env.PATH}`};
  for (const name of ['first','second']) {
    git('commit','-q','--allow-empty','-m',name);
    const commit = git('rev-parse','HEAD');
    execFileSync('bash',['-c',recipe,'windows/publish.sh',checkout,commit,feed],{cwd:folder,env,timeout:LIMIT_MS});
    const {commit:published,targets} = JSON.parse(readFileSync(join(feed,'manifest.json'),'utf8'));
    assert.equal(published,commit);
    const version = execFileSync('tar',['-xzOf',join(feed,targets['windows-x86_64'].url),'./version.json'],{encoding:'utf8'});
    assert.equal(JSON.parse(version).commit,commit);
  }
});
