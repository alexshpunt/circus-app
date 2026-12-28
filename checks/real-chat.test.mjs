// What a chat asks from its agent, and when. Run: node --test checks/real-chat.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';

const createRealChat = load('real/chat');

const MODEL = {id:'model',category:'model',type:'select',currentValue:'small',options:[{value:'small',name:'Small'}]};

// An agent that gives each new session the next ID and tells its options with the first one.
function chat({options = [],learned} = {}) {
  const asked = [],failures = [],agent = {id:'pi',name:'Pi',options},state = {harness:'pi',folder:'~'};
  let sessions = 0;
  const answers = {
    'session/new'() {
      agent.options = [MODEL];
      return {sessionId:`s${++sessions}`};
    },
    'session/resume':() => ({}),
    'session/close':() => ({}),
    'session/prompt':() => ({})
  };
  const link = {
    learned,
    agents:() => [agent],
    follow:() => () => {},
    onRestart() {},
    on:() => link,
    async request(harness, method, {sessionId}) {
      // The host never answers at once.
      await undefined;
      const result = answers[method]();
      asked.push([method,sessionId ?? result.sessionId]);
      return result;
    }
  };
  const real = createRealChat({
    links:link,state,terminals:{get() {}},clock:Date,
    pictures:{async toContent(text) {
      if (text.includes('LOST')) throw new Error('The attachment is lost');
      return [{type:'text',text}];
    }},
    ui:{changed() {},stored() {},failed:text => failures.push(text),connected() {}}
  });
  return {real,state,asked,failures};
}
// The chat draws a little later than it hears.
const settled = () => new Promise(resolve => setTimeout(resolve,100));

test('an empty chat leaves no agent behind after it knows the models',async () => {
  const {real,state,asked,failures} = chat();
  real.prepare();
  await settled();
  assert.deepEqual(asked,[['session/new','s1'],['session/close','s1']]);
  assert.equal(state.model,'small');
  assert.equal(real.save(),undefined);

  await real.send('Hello');
  assert.deepEqual(asked.slice(2),[['session/new','s2'],['session/prompt','s2']]);
  assert.equal(real.save().session,'s2');
  assert.deepEqual(failures,[]);
});

// The agent stands on a small model with one level. The last launch used a large one with more.
const LEVEL = {id:'effort',configId:'effort',category:'thought_level',type:'select',currentValue:'low',options:[{value:'low',name:'Low'}]};
const TWO_MODELS = {...MODEL,configId:'model',options:[...MODEL.options,{value:'large',name:'Large'}]};

test('an empty chat starts with the model and the level of the last launch',async () => {
  const {real,state} = chat({options:[TWO_MODELS,LEVEL]});
  real.prepare({model:'large',level:'max',levels:['low','max']});
  assert.deepEqual([state.model,state.level,real.levels()],['large','max',['low','max']]);

  real.choose('level','low');
  await settled();
  assert.equal(real.harnesses()[0].levels.length,2);
  real.changeAgent('pi');
  assert.deepEqual([state.model,state.level],['small','low']);
});

test('a model that the agent does not offer any more gives way to its own',() => {
  const {real,state} = chat({options:[TWO_MODELS,LEVEL]});
  real.prepare({model:'gone',level:'max',levels:['low','max']});
  assert.deepEqual([state.model,state.level],['small','low']);
});

test('a restart ends only the process of its own session',async () => {
  const {real,asked} = chat({options:[MODEL]});
  await real.send('Hello');
  await real.restart();
  assert.deepEqual(asked.slice(2),[['session/close','s1'],['session/resume','s1']]);
});

test('a message that cannot go out comes back with the reason',async () => {
  const {real,asked,failures} = chat({options:[MODEL]});
  await real.send('Hello');
  await real.send('Look at LOST');
  assert.deepEqual(failures,['The attachment is lost']);
  assert.deepEqual(real.conversation.returned.map(({value}) => value),['Look at LOST']);
  assert.equal(asked.filter(([method]) => method === 'session/prompt').length,1);
});

test('a page tells of the files of a message until nobody waits for them',async () => {
  const {real} = chat({options:[MODEL]});
  await real.send('Hello');
  const sent = real.send('![Image 1](attachment:0a-1) Look');
  assert.equal(real.isSendingFiles(),true);
  await sent;
  real.conversation.giveBackLocal();
  assert.equal(real.isSendingFiles(),false);
});

test('two quick choices of an agent learn its models once',async () => {
  let tellPast;
  const {real,asked} = chat({learned:new Promise(resolve => {tellPast = resolve;})});
  real.prepare();
  real.changeAgent('pi');
  tellPast();
  await settled();
  assert.deepEqual(asked,[['session/new','s1'],['session/close','s1']]);
});

test('an empty chat starts nothing when the models are known',async () => {
  const {real,state,asked} = chat({options:[MODEL]});
  real.prepare();
  await settled();
  assert.deepEqual(asked,[]);
  assert.equal(state.model,'small');
});
