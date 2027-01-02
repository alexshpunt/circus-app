// When what the user says in a conversation goes to the agent. Run: node --test checks/thought.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';

const createThought = load('speech/thought');
const settled = () => new Promise(resolve => setImmediate(resolve));

/** texts: the words of the pieces in their order, or an error. judge(words): whether they are complete. */
function converse(texts, judge) {
  const sent = [],asked = [],files = [],forgotten = [],timers = new Map();
  const thought = createThought({
    async transcribe() {
      const text = await texts.shift();
      if (text instanceof Error) throw text;
      return text;
    },
    async isFinished(words) {
      asked.push(words);
      return judge(words);
    },
    async send(samples, words, goesOn, given) {
      files.push(given);
      sent.push([samples.length,await words]);
    },
    keep:samples => 'file of ' + samples.length,
    forget:given => forgotten.push(given),
    clock:{after(run, time) {const id = {};timers.set(id,{run,time});return id},cancel:id => timers.delete(id)}
  });
  return {thought,sent,asked,files,forgotten,timers,
    async say(length = 1) {
      thought.began();
      thought.ended(new Float32Array(length));
      await settled();
    },
    async waitOut() {
      for (const [id,{run}] of timers) {
        timers.delete(id);
        run();
      }
      await settled();
    }};
}
const isWhole = words => words.endsWith('tests.');

test('a pause for thought sends nothing, and the end of the thought sends all pieces at once',async () => {
  const {say,sent,asked} = converse(['Look at','the tests.','Run the tests.'],isWhole);
  await say(3);
  assert.deepEqual(sent,[]);
  await say(4);
  assert.deepEqual(sent,[[7,'Look at the tests.']]);
  await say(5);
  assert.deepEqual(sent[1],[5,'Run the tests.']);
  assert.deepEqual(asked,['Look at','Look at the tests.','Run the tests.']);
});

test('each piece is a file at once, and the files go with their thought or are forgotten with their silence',async () => {
  const {say,files,forgotten} = converse(['','Look at','the tests.'],isWhole);
  await say(2);
  assert.deepEqual([files,forgotten],[[],[['file of 2']]]);
  await say(3);
  await say(4);
  assert.deepEqual([files,forgotten.length],[[['file of 3','file of 4']],1]);
});

test('an incomplete thought goes after a long silence, and not while the user speaks',async () => {
  const {thought,say,waitOut,sent,timers} = converse(['There are three','problems'],isWhole);
  await say();
  assert.equal(timers.size,1);
  thought.began();
  assert.equal(timers.size,0,'the silence counts while the user speaks');
  thought.ended(new Float32Array(1));
  await settled();
  await waitOut();
  assert.deepEqual(sent,[[2,'There are three problems']]);
});

test('an answer of the judge that comes after new words counts no more',async () => {
  const answers = [Promise.withResolvers(),Promise.withResolvers()];
  const {thought,say,sent} = converse(['Run the tests.','But not all'],words => answers[words.includes('But') ? 1 : 0].promise);
  await say();
  thought.began();
  answers[0].resolve(true);
  await settled();
  assert.deepEqual(sent,[]);
  thought.ended(new Float32Array(1));
  await settled();
  answers[1].resolve(true);
  await settled();
  assert.deepEqual(sent,[[2,'Run the tests. But not all']]);
});

test('sound without words is no message, and it does not hold a thought',async () => {
  const {say,sent,asked} = converse(['','Look at','','the tests.'],isWhole);
  await say();
  assert.deepEqual([sent,asked],[[],[]]);
  await say();
  await say();
  await say();
  assert.deepEqual(sent,[[3,'Look at the tests.']]);
});

test('nothing is lost when a service fails or the conversation ends',async t => {
  t.mock.method(console,'warn',() => {});
  const noWords = converse([new Error('away')],isWhole);
  await noWords.say();
  assert.deepEqual(noWords.sent,[[1,undefined]]);
  const noJudge = converse(['Look at'],() => {throw new Error('away')});
  await noJudge.say();
  assert.deepEqual(noJudge.sent,[]);
  await noJudge.waitOut();
  assert.deepEqual(noJudge.sent,[[1,'Look at']]);
  const ended = converse(['Look at','the'],isWhole);
  await ended.say();
  ended.thought.finish(new Float32Array(2));
  await settled();
  assert.deepEqual([ended.sent,ended.timers.size],[[[3,'Look at the']],0]);
});

test('a mark sends the words before it at once, without the judge, and tells that more comes',async () => {
  const goesOn = [],thought = createThought({keep() {},transcribe:async () => 'Look at',isFinished:async () => false,clock:{after:() => 1,cancel() {}},
    send:(samples, words, more) => goesOn.push([samples.length,more])});
  thought.began();
  thought.ended(new Float32Array(3));
  await settled();
  assert.deepEqual(goesOn,[]);
  thought.part();
  thought.part();
  thought.part(new Float32Array(2));
  assert.deepEqual(goesOn,[[3,true],[2,true]]);
  assert.equal(thought.isOpen(),false);
});
