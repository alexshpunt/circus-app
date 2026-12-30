// The parts of the browser checks in CI. Run: node --test checks/parts.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {divide,readTimes} from './lib/parts.mjs';

const read = file => readFileSync(new URL('../' + file,import.meta.url),'utf8');
const checks = readdirSync(new URL('.',import.meta.url)).filter(file => file.endsWith('.cjs')).map(file => file.slice(0,-4));

test('each check runs in one part, also a new one and in another order of the files',() => {
  const names = [...checks,'a-new-check'],parts = divide(names,6,readTimes());
  assert.deepEqual(parts.flat().sort(),[...names].sort());
  assert.deepEqual(divide([...names].reverse(),6,readTimes()),parts);
});
test('the parts take about the same time',() => {
  assert.deepEqual(divide(['a','b','c','d','e'],2,{a:1,b:2,c:3,d:4,e:10}),[['e'],['d','c','b','a']]);
  // Without a time a check counts as a usual one.
  assert.deepEqual(divide(['new','a','b','c'],2,{a:1,b:5,c:9}),[['c','a'],['b','new']]);
});
test('CI runs all parts',() => {
  const text = read('.github/workflows/ci.yml'),[,count] = text.match(/run\.mjs --part "\$PART\/(\d+)"/),[,parts] = text.match(/part: \[(.*)\]/);
  assert.deepEqual(parts.split(',').map(Number),Array.from({length:Number(count)},(_,part) => part));
});
