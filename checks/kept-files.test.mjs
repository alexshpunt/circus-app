// The files that the user sends to the agents of a machine.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createKeeper, safeName } from '../src/real/kept-files.mjs';
import { load } from './load-modules.mjs';

const {keepFile} = load('real/keep-file');
const ID = '0b7e9c1e-9c1f-4d6a-8f1e-3a5c7d9e1b2f';
async function withFolder(run) {
  const root = await mkdtemp(join(tmpdir(),'circus-kept-'));
  try { await run(root); } finally { await rm(root,{recursive:true}); }
}
const linkTo = keep => ({opened:Promise.resolve(),file:(action,request) => {
  assert.equal(action,'keep');
  return keep(request);
}});

test('a large file arrives whole, in parts, and tells how far it is',() => withFolder(async root => {
  const bytes = Buffer.alloc(2.5 * 1024 * 1024,'0123456789'),shares = [];
  const path = await keepFile(linkTo(createKeeper({root,home:() => root})),{file:new Blob([bytes]),name:'film.mp4',told:share => shares.push(share)});
  assert.match(path,/\/\.local\/state\/circus\/attachments\/[\w-]+\/film\.mp4$/);
  assert.ok(bytes.equals(await readFile(path)));
  assert.deepEqual(shares,[0,.4,.8]);
}));

test('an empty file arrives too',() => withFolder(async root => {
  const path = await keepFile(linkTo(createKeeper({root,home:() => root})),{file:new Blob([]),name:'empty.txt'});
  assert.equal((await readFile(path)).length,0);
}));

test('a file for another machine goes there and does not stay here',() => withFolder(async root => {
  const copied = [];
  const keep = createKeeper({root,home:() => 'C:\\Users\\me',copy:async (from,to) => copied.push([await readFile(from,'utf8'),to])});
  const path = await keepFile(linkTo(keep),{file:new Blob(['x']),name:'a.txt'});
  assert.match(path,/^C:\/Users\/me\/\.local\/state\/circus\/attachments\/[\w-]+\/a\.txt$/);
  assert.deepEqual(copied,[['x',path]]);
  assert.deepEqual(await readdir(join(root,'.local/state/circus/attachments')),[]);
}));

test('a missing part and a wrong ID stop the file',() => withFolder(async root => {
  const keep = createKeeper({root,home:() => root}),part = {id:ID,name:'a.txt',from:0,data:'',isLast:false};
  await keep(part);
  await assert.rejects(keep({...part,from:5}),/did not arrive/);
  await assert.rejects(keep({...part,id:'../../x'}),/no valid ID/);
}));

test('a name cannot leave its folder or break its line',() => {
  assert.equal(safeName('dance (1).gif'),'dance _1_.gif');
  assert.equal(safeName('../..\\x"<y>\n.txt'),'.._.._x__y__.txt');
  assert.equal(safeName('Кот 🐈.gif'),'Кот 🐈.gif');
  for (const name of ['','..','...  ','"']) assert.equal(safeName(name),'file');
  assert.ok(safeName('a'.repeat(300) + '.mp4').endsWith('a.mp4'));
});
