// What a chat asks from its agent, and when. Run: node --test checks/real-chat.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';

const createRealChat = load('real/chat');

const MODEL = {id:'model',category:'model',type:'select',currentValue:'small',options:[{value:'small',name:'Small'}]};

// An agent that gives each new session the next ID and tells its options with the first one.
function chat({options = [],learned} = {}) {
  const asked = [],prompts = [],entries = [],failures = [],drawings = [],agent = {id:'pi',name:'Pi',options},state = {harness:'pi',folder:'~'};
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
    follow(harness, session, take) {
      link.tell = message => take({time:new Date().toISOString(),direction:'from_agent',message});
      return () => {};
    },
    onRestart() {},
    on:() => link,
    async addEntry(...entry) {entries.push(entry)},
    async request(harness, method, {sessionId,prompt,_meta}) {
      // The host never answers at once.
      await undefined;
      const result = answers[method]();
      if (prompt) prompts.push({text:prompt[0].text,_meta});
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
    ui:{changed:() => drawings.push(1),stored() {},failed:text => failures.push(text),connected() {}}
  });
  return {real,state,asked,prompts,entries,answers,failures,drawings,tell:message => link.tell(message)};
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

// The host tells its other readers about an agent several times a second.
test('a notice for others draws nothing in the chat',async () => {
  const {real,drawings,tell} = chat({options:[MODEL]});
  await real.send('Hello');
  await settled();
  drawings.length = 0;
  tell({method:'_app.circus/status',params:{sessionId:'s1',text:'Reads a file'}});
  await settled();
  assert.equal(drawings.length,0);

  tell({method:'session/update',params:{sessionId:'s1',update:{sessionUpdate:'state_update',state:'running'}}});
  await settled();
  assert.equal(drawings.length,1);
});

test('an extension tells the agent something, and the user did not write it',async () => {
  const {real,prompts,answers,failures} = chat({options:[MODEL]});
  await real.send('Hello');
  await real.tell('Reaction','The user reacted with 👍');
  assert.deepEqual(prompts.at(-1),{text:'<hc from="Reaction">The user reacted with 👍</hc>',_meta:{'app.circus/fromCore':true}});
  const written = () => real.conversation.turns.map(({user}) => user).filter(Boolean);
  assert.deepEqual(written(),['Hello']);

  answers['session/prompt'] = () => {throw new Error('The agent is gone')};
  await assert.rejects(real.tell('Reaction','The user reacted with 🚀'),/The agent is gone/);
  assert.deepEqual([failures,real.conversation.returned,written()],[[],[],['Hello']],'the notice came back as a message of the user');
});

test('an extension keeps data in the history, and each window hears of it',async () => {
  const {real,entries,tell} = chat({options:[MODEL]});
  await assert.rejects(real.addEntry('mark',{at:1}),/has not started/);
  await real.send('Hello');
  await real.addEntry('mark',{at:1});
  assert.deepEqual(entries,[['pi','s1','mark',{at:1}]]);
  tell({method:'_app.circus/entries',params:{sessionId:'s1',entries:[{id:'e1',customType:'mark',data:{at:1}},{id:'e2',customType:'other',data:{}}]}});
  assert.deepEqual(real.entries('mark'),[{at:1}]);
});
