// When a chat asks what fills its context. Run: node --test checks/real-context.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';

const createContext = load('real/context');
const settled = () => new Promise(resolve => setImmediate(resolve));

function start() {
  const told = {total:{used:1},answers:[],asked:0,drawings:0};
  const context = createContext({
    usage:() => told.total,
    read:() => new Promise((done,fail) => {told.asked++; told.answers.push({done,fail})}),
    changed:() => {told.drawings++}
  });
  return {told,context};
}

test('the chat asks only while the user looks, and once for each total',async () => {
  const {told,context} = start();
  context.now(false);
  assert.equal(told.asked,0);
  assert.deepEqual(context.now(true),{report:undefined,isReading:true});
  told.total = {used:2};
  context.now(true);
  assert.equal(told.asked,1,'a second question before the first answer');
  told.answers[0].done('first');
  await settled();
  assert.equal(told.drawings,1);
  assert.deepEqual(context.now(true),{report:'first',isReading:true},'the last report left the screen');
  told.answers[1].done('second');
  await settled();
  context.now(true);
  assert.deepEqual(context.now(true),{report:'second',isReading:false});
  assert.equal(told.asked,2);
  told.total = {used:3};
  assert.equal(context.now(false).report,undefined,'an old report counts for a new total');
});

test('a host that does not know the parts gets no second question for the same total',async () => {
  const {told,context} = start();
  context.now(true);
  told.answers[0].fail(new Error('404'));
  await settled();
  assert.deepEqual(context.now(true),{report:undefined,isReading:false});
  assert.equal(told.asked,1);
  told.total = {used:2};
  context.now(true);
  told.answers[1].done(null);
  await settled();
  assert.deepEqual(context.now(true),{report:undefined,isReading:false});
});
