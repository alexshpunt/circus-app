// What a chat asks from its agent, and when. Run: node --test checks/real-chat.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';

const createRealChat = load('real/agent-change');
const {agentOf} = load('agents/state');

const MODEL = {id:'model',category:'model',type:'select',currentValue:'small',options:[{value:'small',name:'Small'}]};

// An agent that gives each new session the next ID and tells its options with the first one.
function chat({options = [],learned,project} = {}) {
  const asked = [],prompts = [],begun = [],entries = [],failures = [],drawings = [],agent = {id:'pi',name:'Pi',options},state = {harness:'pi',folder:'~'};
  let sessions = 0,opened;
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
      // The journal has the request for the new session and its answer.
      const time = new Date().toISOString();
      if (opened) {
        take({time,direction:'to_agent',message:{id:'new',method:'session/new',params:{}}});
        take({time,direction:'from_agent',message:{id:'new',result:opened}});
      }
      return () => {};
    },
    onRestart() {},
    on:() => link,
    async addEntry(...entry) {entries.push(entry)},
    async request(harness, method, {sessionId,prompt,_meta,...params}) {
      // The host never answers at once.
      await undefined;
      const result = answers[method](params);
      if (result.configOptions && result.sessionId) opened = result;
      if (prompt) prompts.push({text:prompt[0].text,_meta});
      if (method === 'session/new') begun.push(_meta);
      asked.push([method,sessionId ?? result.sessionId]);
      return result;
    }
  };
  const real = createRealChat({
    links:link,state,project,terminals:{get() {}},clock:Date,
    pictures:{async toContent(text) {
      if (text.includes('LOST')) throw new Error('The attachment is lost');
      return [{type:'text',text}];
    }},
    ui:{changed:() => drawings.push(1),stored() {},failed:text => failures.push(text),connected() {}}
  });
  return {agent,real,state,asked,prompts,begun,entries,answers,failures,drawings,tell:message => link.tell(message)};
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

test('a new session names the project in which the chat is now',async () => {
  let place;
  const {real,begun} = chat({project:() => place});
  real.prepare();
  await settled();
  place = 'garden';
  await real.send('Hello');
  assert.deepEqual(begun,[undefined,{'app.circus/project':'garden'}]);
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

// The options of each new session, and what a change of them does: the levels belong to the model.
function tellOptions({answers,agent}, {model = 'small',level = 'low',levels = {small:['low'],large:['low','max']},refuses = false} = {}) {
  const now = {model,level};
  const options = () => [{...TWO_MODELS,currentValue:now.model},
    {...LEVEL,currentValue:now.level,options:levels[now.model].map(value => ({value,name:value}))}];
  const set = [];
  answers['session/new'] = () => ({sessionId:'s1',configOptions:options()});
  answers['session/set_config_option'] = ({configId,value}) => {
    set.push(value);
    if (!refuses) now[configId === 'effort' ? 'level' : 'model'] = value;
    return {configOptions:options()};
  };
  return {now,set,knows:(model, level) => {agent.options = [{...TWO_MODELS,currentValue:model},{...LEVEL,currentValue:level,options:levels[model].map(value => ({value,name:value}))}]}};
}

// A window that was stored before the agent told its options has empty choices.
test('an agent starts with the shown model and level, also when the stored choices are empty',async () => {
  const one = chat(),{real,state} = one,{now,knows} = tellOptions(one);
  knows('large','max');
  real.prepare({model:'',level:''});
  assert.deepEqual([state.model,state.level],['large','max']);
  await real.send('Hello');
  assert.deepEqual(now,{model:'large',level:'max'});
});

test('an agent starts with the shown model when the one of the last launch is gone',async () => {
  const one = chat(),{real,state} = one,{now,knows} = tellOptions(one);
  knows('large','max');
  real.prepare({model:'gone',level:'high',levels:['high']});
  assert.deepEqual([state.model,state.level],['large','max']);
  await real.send('Hello');
  assert.deepEqual(now,{model:'large',level:'max'});
});

test('a level that no session told yet reaches the agent after its model',async () => {
  const one = chat(),{real} = one,{now} = tellOptions(one);
  real.prepare({model:'large',level:'max',levels:['low','max']});
  await real.send('Hello');
  assert.deepEqual(now,{model:'large',level:'max'});
});

test('a chosen model shows its level before a session tells the levels of this model',async () => {
  const one = chat(),{real,state} = one,{now,knows} = tellOptions(one);
  knows('small','low');
  real.prepare();
  real.choose('model','large');
  real.choose('level','max');
  await settled();
  assert.deepEqual([state.model,state.level],['large','max']);
  await real.send('Hello');
  assert.deepEqual(now,{model:'large',level:'max'});
});

test('the chat shows the real model and level when the agent keeps its own',async () => {
  const one = chat(),{real,state} = one,{set,knows} = tellOptions(one,{refuses:true});
  knows('large','max');
  real.prepare();
  await real.send('Hello');
  await settled();
  assert.deepEqual(set,['large']);
  assert.deepEqual([state.model,state.level],['small','low']);
});

test('an empty chat draws the options that the past of the agent changed',async () => {
  let tellPast;
  const one = chat({learned:new Promise(resolve => {tellPast = resolve;})}),{real,state,drawings} = one,{knows} = tellOptions(one);
  knows('small','low');
  real.prepare();
  knows('large','max');
  tellPast();
  await settled();
  assert.deepEqual([state.model,state.level],['large','max']);
  assert.ok(drawings.length > 0,'the chat shows other options than its agent gets');
});

test('a restart ends only the process of its own session',async () => {
  const {real,asked} = chat({options:[MODEL]});
  await real.send('Hello');
  await real.restart();
  assert.deepEqual(asked.slice(2),[['session/close','s1'],['session/resume','s1']]);
});

// A chat whose model failed at the message of the user.
async function failed() {
  const one = chat({options:[MODEL]}),{real} = one;
  const update = (sessionUpdate, fields) => one.tell({method:'session/update',params:{update:{sessionUpdate,...fields}}});
  await real.send('Count the mugs');
  update('state_update',{state:'idle',stopReason:'error',error:{message:'The model refused'}});
  return {...one,
    takes() {
      update('state_update',{state:'running'});
      update('user_message',{messageId:'u2',content:[{type:'text',text:one.prompts.at(-1).text}]});
    },
    state:() => agentOf(real.conversation.turns.at(-1),{running:real.conversation.isBusy()}).state};
}

test('more work after a failure of the model does not send the message of the user again',async () => {
  const {real,asked,prompts,state,takes} = await failed();
  assert.equal(state(),'failed');
  const pressed = Promise.all([real.goOn(),real.goOn()]);
  assert.equal(state(),'working','the button stays while the agent gets the request');
  await pressed;
  takes();
  assert.equal(state(),'working');
  assert.deepEqual(asked,[['session/new','s1'],['session/prompt','s1'],['session/prompt','s1']]);
  const [{text},request] = prompts;
  assert.equal(text,'Count the mugs');
  assert.ok(!request.text.includes(text));
  assert.equal(request._meta['app.circus/fromCore'],true);
  const [first,second] = real.conversation.turns;
  assert.deepEqual([first.user,first.notice,second.user,second.messages.length],[text,'The model refused','',1]);
});

test('a request for more work that does not arrive leaves the failure with its button',async () => {
  const {real,answers,failures,prompts,state,takes} = await failed(),answer = answers['session/prompt'];
  answers['session/prompt'] = () => {throw new Error('The agent is busy')};
  await real.goOn();
  assert.deepEqual([state(),failures,real.conversation.returned.length],['failed',['The agent is busy'],0]);
  answers['session/prompt'] = answer;
  await real.goOn();
  takes();
  assert.deepEqual([state(),prompts.length],['working',2]);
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
  assert.deepEqual(prompts.at(-1),{text:'<circus from="Reaction">The user reacted with 👍</circus>',_meta:{'app.circus/fromCore':true}});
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
  await real.addEntry('mark',{at:2},{context:'Remember this.'});
  assert.deepEqual(entries,[['pi','s1','mark',{at:1},undefined],['pi','s1','mark',{at:2},{context:'Remember this.'}]]);
  tell({method:'_app.circus/entries',params:{sessionId:'s1',entries:[{id:'e1',customType:'mark',data:{at:1}},{id:'e2',customType:'other',data:{}}]}});
  assert.deepEqual(real.entries('mark'),[{at:1}]);
});
