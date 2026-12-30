// The last models that the user chose for an agent. Run: node --test checks/recent-models.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';

const {recent,use} = load('models/recent');
const offered = (...keys) => keys.map(key => ({key}));

test('each agent has its own models, the last choice first, and only those that it still has',t => {
  const kept = new Map();
  globalThis.localStorage = {getItem:key => kept.get(key) ?? null,setItem:(key, value) => kept.set(key,value)};
  t.after(() => {delete globalThis.localStorage});
  assert.deepEqual(recent('pi',offered('a')),[]);
  for (const key of ['a','b','gone','a']) use('pi',key);
  use('codex','c');
  assert.deepEqual(recent('pi',offered('b','a','never')),['a','b']);
  assert.deepEqual(recent('codex',offered('a','c')),['c']);
  // The agent has it again, such as on another machine.
  assert.deepEqual(recent('pi',offered('gone','b')),['gone','b']);
});
