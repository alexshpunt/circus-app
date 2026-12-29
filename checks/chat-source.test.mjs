// Who turns the recordings of one chat into text: src/speech/chat-source.js.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import test from 'node:test';

const createChatSource = createRequire(import.meta.url)('../src/speech/chat-source.js');

function setup() {
  const kept = new Map(),sent = [],watchers = new Set();
  const page = {localStorage:{getItem:key => kept.get(key) ?? null,setItem:(key, value) => kept.set(key,value)}};
  const source = {
    state:() => ({used:'openai'}),latest:async () => ({used:'openai'}),
    transcribe:async (file, by) => {sent.push(by)},
    watch(run) {
      watchers.add(run);
      return () => watchers.delete(run);
    }
  };
  return {sent,watchers,of:id => createChatSource({source,chat:() => id,page}),page,source};
}

test('an own transcriber is only for its chat, and it is there after a restart', async () => {
  const {of,sent} = setup();
  of('shop').choose({source:'small'});
  await of('shop').transcribe('a.wav');
  await of('news').transcribe('b.wav');
  assert.deepEqual(sent,[{source:'small'},undefined]);
  assert.equal(of('shop').state().used,'small');
  assert.equal((await of('shop').latest()).used,'small');
  assert.equal(of('news').state().used,'openai');
});

test('a chat without texts has nobody, and it can follow the settings again', () => {
  const {of} = setup(),shop = of('shop');
  of('news').choose({source:'small'});
  shop.choose({source:'nobody'});
  assert.equal(shop.state().used,null);
  shop.choose();
  assert.equal(shop.choice(),undefined);
  assert.equal(shop.state().used,'openai');
  assert.equal(of('news').state().used,'small');
});

test('the page hears of an own choice until it leaves', () => {
  const {of,watchers} = setup(),shop = of('shop');
  let count = 0;
  const leave = shop.watch(() => count++);
  shop.choose({source:'small'});
  assert.equal(count,1);
  leave();
  shop.choose();
  assert.equal(count,1);
  assert.equal(watchers.size,0);
});

test('a page without storage follows the settings', () => {
  const {source} = setup(),page = {get localStorage() {throw new Error('sandbox')}};
  const shop = createChatSource({source,chat:() => 'shop',page});
  shop.choose({source:'small'});
  assert.equal(shop.state().used,'openai');
});
