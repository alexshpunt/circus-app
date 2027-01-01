// When a tip comes, and when it does not. Run: node --test checks/tips.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';

const createTips = load('tips'),{tips:all} = load('tips/catalogue');
const DAY = 24 * 60 * 60 * 1000;
function start() {
  const kept = new Map(),clock = {at:1000 * DAY};
  const open = () => createTips({now:() => clock.at,storage:{getItem:key => kept.get(key) ?? null,setItem:(key, value) => kept.set(key,value)}});
  return {clock,kept,open,tips:open()};
}
/** Takes the long way this often, and tells at which times the tip came. */
const slow = (tips, id, times) => Array.from({length:times},() => tips.slow(id)).flatMap((isDue, index) => isDue ? [index + 1] : []);
const noteOf = (tips, id) => tips.list().find(tip => tip.id === id).note;

test('a tip comes at the third long way, also when the windows share the count',() => {
  const {tips,open} = start();
  assert.deepEqual(slow(tips,'comment',2),[]);
  assert.equal(open().slow('comment'),true);
  assert.equal(noteOf(tips,'comment'),'Shown 1 of 3 times');
});

test('only one tip comes in a day, and each one three times at most',() => {
  const {tips,clock} = start();
  assert.deepEqual(slow(tips,'comment',9),[3]);
  assert.deepEqual(slow(tips,'panel',9),[]);
  for (const expected of [[1],[1],[]]) {
    clock.at += DAY;
    assert.deepEqual(slow(tips,'comment',5),expected);
  }
  assert.deepEqual(slow(tips,'panel',1),[1]);
});

test('who uses the short way gets no tip until he forgets it',() => {
  const {tips,clock} = start();
  slow(tips,'model',2);
  tips.used('model');
  assert.deepEqual(slow(tips,'model',9),[]);
  assert.equal(noteOf(tips,'model'),'You use it');
  clock.at += 14 * DAY;
  assert.deepEqual(slow(tips,'model',3),[3]);
});

test('a tip and all tips can be turned off and on',() => {
  const {tips} = start();
  tips.setOff('comment',true);
  assert.deepEqual(slow(tips,'comment',5),[]);
  assert.equal(noteOf(tips,'comment'),'Off');
  tips.setOff('comment',false);
  tips.setOn(false);
  assert.deepEqual(slow(tips,'comment',5),[]);
  tips.setOn(true);
  assert.deepEqual(slow(tips,'comment',3),[3]);
  tips.startOver();
  assert.equal(noteOf(tips,'comment'),'Not shown yet');
  assert.deepEqual(slow(tips,'comment',3),[3]);
});

test('damaged and missing counts do not stop the work',() => {
  const {tips,kept} = start();
  for (const value of ['{','null','7','{"of":null}']) {
    kept.set('circus.tips',value);
    assert.deepEqual(slow(tips,'comment',3),[3],value);
  }
  const blocked = createTips({storage:{getItem() {throw new Error('blocked')},setItem() {throw new Error('blocked')}}});
  assert.equal(blocked.isOn(),true);
  assert.equal(blocked.slow('comment'),false);
});

test('each tip says what to do and what the user gets from it',() => {
  for (const {id,name,act,gain} of all) {
    assert.ok(name.length < 34,id);
    assert.match(act(() => '<svg></svg>'),/\.$/,id);
    assert.ok(gain.split('. ').length === 2,id + ' has the result and the steps that it saves');
  }
});
