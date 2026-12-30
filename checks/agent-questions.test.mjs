// What a question to an agent becomes after a restart of its host, a failure and a long silence.
// Run: node --test checks/agent-questions.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const createQuestions = createRequire(import.meta.url)('../src/real/agent-questions.js');
const restart = () => Object.assign(new Error('The agent host restarted'),{isRestart:true});

test('a restart of the host sends the question again',async () => {
  let asked = 0;
  const questions = createQuestions(() => {});
  assert.equal(await questions.ask('claude',async () => {
    if (++asked < 3) throw restart();
    return 'yes';
  }),'yes');
  assert.equal(asked,3);
  assert.equal(questions.of('claude').step,'answered');
});

test('a host that restarts each time ends the question',async t => {
  t.mock.method(console,'warn',() => {});
  let asked = 0;
  const questions = createQuestions(() => {});
  await questions.ask('claude',async () => {
    asked++;
    throw restart();
  });
  assert.equal(asked,3);
  assert.deepEqual(questions.of('claude'),{step:'failed',reason:'The agent host restarted'});
});

test('an agent that says nothing fails after 30 seconds, and its late answer counts',async t => {
  t.mock.timers.enable({apis:['setTimeout']});
  let answer;
  const questions = createQuestions(() => {}),asked = questions.ask('claude',() => new Promise(resolve => answer = resolve));
  assert.equal(await questions.ask('claude',() => assert.fail('One question is out already')),undefined);
  t.mock.timers.tick(30000);
  assert.deepEqual(questions.of('claude'),{step:'failed',reason:'It said nothing for 30 seconds.'});
  answer('late');
  assert.equal(await asked,'late');
  assert.equal(questions.of('claude').step,'answered');
});
