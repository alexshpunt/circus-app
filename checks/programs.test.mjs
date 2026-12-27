// Files opened in the programs of Windows.
// Run: node --test checks/programs.test.mjs
import assert from 'node:assert/strict';
import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createPrograms } from '../src/real/programs.mjs';

async function setUp(t) {
  const root = await mkdtemp(join(tmpdir(),'circus-files-')),programs = join(root,'bin');
  t.after(() => rm(root,{recursive:true}));
  await mkdir(programs);
  await writeFile(join(programs,'code'),'');
  await chmod(join(programs,'code'),0o755);
  const started = [];
  const files = createPrograms({
    path:`/nowhere:${programs}`,
    read:async (_,[,file]) => 'W:' + file.replaceAll('/','\\'),
    async start(program,args) {started.push([program,...args])}
  });
  return {files,started};
}

test('knows the installed programs and the files that Windows would run', async t => {
  const {files} = await setUp(t);
  assert.deepEqual(files.facts('/shop/pay.js'),{runs:true,editors:['VS Code']});
  assert.equal(files.facts('/shop/notes.md').runs,false);
});

test('opens a file where the user wants it', async t => {
  const {files,started} = await setUp(t);
  const file = '/shop/notes.md',windows = 'W:' + file.replaceAll('/','\\');
  await files.open({file,app:'VS Code',line:7});
  await files.open({file,app:'VS Code'});
  await files.open({file});
  await files.show({file});
  await files.choose({file});
  assert.deepEqual(started,[
    ['code','--goto',file + ':7'],['code',file],['explorer.exe',windows],['explorer.exe','/select,',windows],
    ['OpenWith.exe',windows]
  ]);
});

test('does not run a program that an agent named', async t => {
  const {files,started} = await setUp(t);
  await assert.rejects(files.open({file:'/shop/setup.bat'}),/would run this file/);
  assert.deepEqual(started,[]);
});
