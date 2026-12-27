// Which packages of Pi are extensions of Circus, and which of their files the page can read.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, symlink, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { describeExtensions, findExtensions, readExtension } from '../src/real/extensions.mjs';

async function createPi(t, files) {
  const pi = await mkdtemp(join(tmpdir(),'circus-extensions-'));
  t.after(() => rm(pi,{recursive:true}));
  for (const [path,content] of Object.entries(files)) {
    await mkdir(dirname(join(pi,path)),{recursive:true});
    await writeFile(join(pi,path),typeof content === 'string' ? content : JSON.stringify(content));
  }
  return pi;
}
const manifest = (name, more) => ({circus:{name,extensions:['./circus/index.js'],...more}});

test('finds the packages with a half for the window in each place of Pi', async t => {
  const pi = await createPi(t,{
    'settings.json':{packages:['local/ask',{source:'npm:@me/notes@1.2.0'},'git:github.com/me/board@main','local/plain','gone']},
    'local/ask/package.json':manifest('ask-user',{title:'Questions'}),
    'npm/node_modules/@me/notes/package.json':manifest('notes'),
    'git/github.com/me/board/package.json':manifest('board'),
    'local/plain/package.json':{name:'plain'}
  });
  assert.deepEqual(findExtensions(pi).map(({name,title}) => [name,title]),[['ask-user','Questions'],['notes','notes'],['board','board']]);
  assert.deepEqual(findExtensions(join(pi,'nowhere')),[]);
});

test('an extension that cannot run does not stop the others', async t => {
  const pi = await createPi(t,{
    'settings.json':{packages:['ask','wrong','spoken','gone']},
    'ask/package.json':manifest('ask-user'),'ask/circus/index.js':'index',
    'wrong/package.json':manifest('wrong',{extensions:'./index.js'}),
    'spoken/package.json':manifest('spoken',{instructions:'Move the cards.'}),
    'gone/package.json':manifest('gone')
  });
  const extensions = findExtensions(pi);
  await rm(join(pi,'gone'),{recursive:true});
  const [ask,wrong,spoken,gone] = await describeExtensions(extensions);
  assert.equal(ask.scripts.length,1);
  assert.match(wrong.problem,/must be a list of paths/);
  assert.match(spoken.problem,/must be a list of lines/);
  assert.match(gone.problem,/ENOENT/);
});

test('gives the page the files of an extension and nothing else', async t => {
  const pi = await createPi(t,{
    'settings.json':{packages:['ask']},'secret.js':'secret',
    'ask/package.json':manifest('ask-user'),'ask/circus/index.js':'index','ask/shared/open.js':'open','ask/.env':'secret'
  });
  await symlink(join(pi,'secret.js'),join(pi,'ask/link.js'));
  const extensions = findExtensions(pi),[{scripts:[script]}] = await describeExtensions(extensions);
  const read = path => readExtension(extensions,new URL(path,'http://page' + script).pathname);
  assert.equal(await read(''),'index');
  assert.equal(await read('../shared/open.js'),'open');
  for (const path of ['../.env','../link.js','../gone.js','%ZZ.js']) assert.equal(await read(path),undefined);
  assert.equal(await readExtension(extensions,'/extensions/ask-user/1/..%2F..%2Fsecret.js'),undefined);

  // An update has another address.
  await utimes(join(pi,'ask/shared/open.js'),new Date(),new Date(Date.now() + 5000));
  assert.notEqual((await describeExtensions(extensions))[0].scripts[0],script);
});
