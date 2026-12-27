// The branch in the line below the composer follows the folder of the chat and the disk.
// Run: node --test checks/branch.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';

const createBranch = load('real/branch');

function start() {
  const chat = {folder:'/shop',isShown:true,drawn:0,asked:[]};
  const branch = createBranch({
    folder:() => chat.folder,isShown:() => chat.isShown,changed:() => chat.drawn++,
    ask:() => new Promise((resolve,reject) => chat.asked.push({folder:chat.folder,resolve,reject}))
  });
  /** One look that the machine answers. */
  const look = async answer => {
    const looked = branch.look();
    chat.asked.at(-1).resolve(answer);
    await looked;
  };
  return {chat,branch,look};
}

test('draws again only when the branch changed',async () => {
  const {chat,branch,look} = start();
  await look('main');
  await look('main');
  assert.deepEqual([branch.current(),chat.drawn],['main',1]);
  await look('fix/pay');
  await look(null);
  assert.deepEqual([branch.current(),chat.drawn],[null,3]);
});

test('never shows the branch of the folder before',async () => {
  const {chat,branch,look} = start();
  await look('main');
  const looked = branch.look();
  chat.folder = '/site';
  assert.equal(branch.current(),undefined,'the new folder has no answer yet');
  chat.asked[1].resolve('main');
  await new Promise(setImmediate);
  assert.deepEqual([branch.current(),chat.asked[2].folder],[undefined,'/site'],'the late answer starts another look');
  chat.asked[2].resolve('draft');
  await looked;
  assert.equal(branch.current(),'draft');
});

test('keeps the branch while the machine does not answer, and asks nothing for a hidden chat',async () => {
  const {chat,branch,look} = start();
  await look('main');
  const looked = branch.look();
  chat.asked[1].reject(new Error('The agent host restarted'));
  await looked;
  assert.equal(branch.current(),'main');
  chat.isShown = false;
  await branch.look();
  assert.equal(chat.asked.length,2);
});
