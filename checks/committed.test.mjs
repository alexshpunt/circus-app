// The Windows app gets the sources of commits, never of an edit that goes on. Run: node --test checks/committed.test.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { once, EventEmitter } from 'node:events';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';

test('an edit reaches the app with its commit',{timeout:10000},async t => {
  const checkout = mkdtempSync(join(tmpdir(),'circus-test-'));
  t.after(() => rmSync(checkout,{recursive:true}));
  const git = (...args) => execFileSync('git',['-C',checkout,'-c','user.name=t','-c','user.email=t@example.com',...args]);
  const page = join(checkout,'src/page.js');
  for (const folder of ['src','kit']) mkdirSync(join(checkout,folder));
  writeFileSync(join(checkout,'kit/kit.js'),'');
  writeFileSync(page,'first');
  for (const file of ['src/checkout.mjs','src/committed.mjs']) cpSync(new URL('../'+file,import.meta.url),join(checkout,file));
  git('init','-q');
  git('add','.');
  git('commit','-qm','first');

  const {withCommit,watchCommits} = await import(pathToFileURL(join(checkout,'src/committed.mjs')));
  let folder;
  const read = () => withCommit(root => {
    folder = root;
    return readFileSync(new URL('src/page.js',root),'utf8');
  });
  writeFileSync(page,'second');
  assert.equal(await read(),'first');
  assert.equal(existsSync(folder),false);

  const commits = new EventEmitter(),watcher = watchCommits(() => commits.emit('commit'));
  t.after(() => watcher.close());
  const committed = once(commits,'commit');
  git('commit','-qam','second');
  await committed;
  assert.equal(await read(),'second');
});
