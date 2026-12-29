// What becomes of a draft that two windows changed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load-modules.mjs';

const mergeDrafts = load('list/merge-drafts');
const mergeLists = load('list/merge-lists');
const merge = (own, other, base) => mergeDrafts({own:own && {text:own},other:other && {text:other},base:base && {text:base}})?.text ?? null;

test('Both texts stay, and a longer one has the shorter one in it', () => {
  assert.equal(merge('from one','from two','from'),'from two\n\nfrom one');
  assert.equal(merge('hello you','hello','hel'),'hello you');
  assert.equal(merge('hello','hello you','hel'),'hello you');
});
test('A sent text does not come back, and what the other window added stays', () => {
  assert.equal(merge('hello',null,'hello'),null);
  assert.equal(merge('hello, and one more thing',null,'hello,'),'and one more thing');
  assert.equal(merge('first hello',null,'hello'),'first');
  assert.equal(merge('something else',null,null),'something else');
  assert.equal(merge(null,'hello, and one more thing','hello,'),'and one more thing');
  assert.equal(merge('😁',null,'😀'),'😁','a half of an emoji is no text');
  assert.equal(merge('\u{1fa00}',null,'\u{1f600}'),'\u{1fa00}','both end with the same half');
});
test('Of two changed lists, what each window added stays, and what one took out is out', () => {
  assert.deepEqual(mergeLists({own:['a','b'],other:['a','c'],base:['a']}),['a','c','b']);
  assert.deepEqual(mergeLists({own:['b'],other:['a','b','c'],base:['a','b']}),['b','c']);
  assert.deepEqual(mergeLists({own:['a'],other:null,base:null}),['a']);
  assert.equal(mergeLists({own:null,other:['a'],base:['a']}),null);
});
test('A draft that only one window changed is not doubled', () => {
  assert.equal(merge('fix this text','fxi this text','fxi this text'),'fix this text');
  assert.equal(merge('short','short and long','short and long'),'short');
  assert.equal(merge('short and long','short','short and long'),'short');
});
