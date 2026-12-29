// The Windows app gets the sources of commits, never of an edit that goes on. Run: node --test checks/committed.test.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { once, EventEmitter } from 'node:events';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';

/** Returns a checkout with one commit. */
function createCheckout(t) {
  const checkout = mkdtempSync(join(tmpdir(),'circus-test-'));
  t.after(() => rmSync(checkout,{recursive:true}));
  const git = (...args) => execFileSync('git',['-C',checkout,'-c','user.name=t','-c','user.email=t@example.com',...args]);
  const write = (file, text) => writeFileSync(join(checkout,file),text);
  for (const folder of ['src','kit']) mkdirSync(join(checkout,folder));
  write('kit/kit.js','');
  write('src/page.js','first');
  for (const file of ['src/checkout.mjs','src/committed.mjs']) cpSync(new URL('../'+file,import.meta.url),join(checkout,file));
  git('init','-q');
  git('add','.');
  git('commit','-qm','first');
  return {git,write,load:() => import(pathToFileURL(join(checkout,'src/committed.mjs')))};
}

test('an edit reaches the app with its commit',{timeout:10000},async t => {
  const {git,write,load} = createCheckout(t);
  const {withCommit,watchCommits} = await load();
  let folder;
  const read = () => withCommit(root => {
    folder = root;
    return readFileSync(new URL('src/page.js',root),'utf8');
  });
  write('src/page.js','second');
  assert.equal(await read(),'first');
  assert.equal(existsSync(folder),false);

  const commits = new EventEmitter(),watcher = watchCommits(() => commits.emit('commit'));
  t.after(() => watcher.close());
  const committed = once(commits,'commit');
  git('commit','-qam','second');
  await committed;
  assert.equal(await read(),'second');
});

test('the version grows only with the page',async t => {
  const {git,write,load} = createCheckout(t);
  const {versionOf,withCommit} = await load();
  assert.equal(versionOf(),1);
  write('readme.md','words');
  git('add','.');
  git('commit','-qm','words');
  assert.equal(versionOf(),1);
  git('checkout','-qb','side','HEAD~1');
  write('kit/kit.js','side');
  git('commit','-qam','side');
  git('checkout','-q','-');
  write('src/page.js','second');
  git('commit','-qam','second');
  assert.equal(versionOf(),3);
  git('merge','-q','side','-m','merge');
  assert.equal(versionOf(),5);
  assert.equal(await withCommit((_,version) => version),5);
});
