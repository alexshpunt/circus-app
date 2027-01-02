// A chat whose agent has no login. Run: node --test checks/login.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';

const createRealChat = load('real/agent-change');
const {agentOf} = load('agents/state');
const {loginHtml} = load('agents/login-card');
const NEEDED = {code:-32000,message:'Authentication required'};
const settled = () => new Promise(resolve => setTimeout(resolve,20));

// An agent whose account the test controls. refuses: where a missing login shows.
function chat({id = 'codex',methods = ['api-key','chat-gpt'],keepsSecret = true,refuses = 'session',machine,added} = {}) {
  const prompts = [],logins = [],cancelled = [],returned = [],closed = [],resumed = [];
  const account = {isThere:false},agent = {id,name:'Agent',options:[],login:{methods,keepsSecret,offers:added},...(added && {registered:{}})};
  let take,sessions = 0;
  const refuse = () => {throw Object.assign(new Error(NEEDED.message),{code:NEEDED.code})};
  const line = (direction, message) => take?.({time:new Date().toISOString(),direction,message});
  const answers = {
    'session/new':() => refuses === 'session' && !account.isThere ? refuse() : {sessionId:`s${++sessions}`},
    'session/close':({sessionId}) => {closed.push(sessionId);return {}},
    'session/resume':({sessionId}) => {resumed.push(sessionId);return {}},
    'session/prompt'({prompt}, id) {
      const [{text}] = prompt;
      if (refuses === 'prompt' && !account.isThere) {
        line('to_agent',{id,method:'session/prompt',params:{prompt}});
        line('from_agent',{id,error:NEEDED});
        return refuse();
      }
      prompts.push(text);
      if (refuses === 'work' && !account.isThere) setTimeout(() => line('from_agent',{method:'session/update',params:{update:
        {sessionUpdate:'state_update',state:'idle',stopReason:'error',error:NEEDED}}}));
      return {};
    },
    'auth/login'(params, id) {
      const login = Promise.withResolvers();
      logins.push({params,id,...login,works() {account.isThere = true;login.resolve({})}});
      return login.promise;
    }
  };
  const link = {
    agents:() => [agent],on:() => link,onRestart() {},
    machineOf:machine => machine,
    follow(harness, session, taken) {take = taken;return () => {}},
    notify(harness, method, params) {if (method === '$/cancel_request') cancelled.push(params.requestId)},
    async request(harness, method, params, id) {
      await undefined;
      return answers[method](params,id);
    }
  };
  const real = createRealChat({links:link,state:{harness:id,folder:'~',machine},terminals:{get() {}},clock:Date,
    pictures:{toContent:async text => [{type:'text',text}]},
    ui:{changed() {},stored() {},terminals() {},commands() {},failed:text => returned.push(text),connected() {}}});
  const last = () => real.conversation.turns.at(-1);
  return {real,closed,resumed,sessions:() => sessions,line,prompts,logins,cancelled,returned,account,last,step:() => last().login?.step,
    state:() => agentOf(last(),{running:real.conversation.isBusy()}).state,
    card:() => loginHtml(last().login,real.login.view())};
}

for (const refuses of ['session','prompt']) {
  test(`a message that found no login at the ${refuses} goes out once after the login`,async () => {
    const {real,prompts,logins,last,step,state} = chat({refuses});
    await real.send('Count the mugs');
    assert.deepEqual([last().user,step(),state(),prompts.length],['Count the mugs','need','needs',0]);
    assert.deepEqual([real.conversation.turns.length,real.conversation.returned.length],[1,0]);
    real.login.act('begin');
    await settled();
    assert.equal(step(),'wait');
    logins[0].works();
    // The agent tells the new login too.
    real.login.heard('unauthenticated');
    real.login.heard('authenticated');
    await settled();
    real.login.act('again');
    await settled();
    assert.deepEqual(prompts,['Count the mugs']);
    assert.deepEqual([real.conversation.turns.length,last().fault],[1,undefined]);
  });
}

test('an agent that has the message goes on with it after the login',async () => {
  const {real,prompts,logins,step} = chat({id:'claude',methods:['claude-ai-login'],refuses:'work'});
  await real.send('Count the mugs');
  await settled();
  assert.equal(step(),'need');
  real.login.act('begin');
  await settled();
  assert.equal(logins[0].params.methodId,'claude-ai-login');
  logins[0].works();
  await settled();
  assert.equal(prompts.length,2);
  assert.equal(prompts.filter(text => text === 'Count the mugs').length,1);
});

test('a login that failed or that the user cancelled keeps the message',async () => {
  const {real,prompts,logins,cancelled,last,step} = chat();
  await real.send('Count the mugs');
  real.login.act('begin');
  await settled();
  logins[0].reject(Object.assign(new Error('Sign-in did not complete'),{code:-32000}));
  await settled();
  assert.deepEqual([step(),last().login.reason],['failed','Sign-in did not complete']);
  real.login.act('begin');
  await settled();
  real.login.act('cancel');
  assert.deepEqual([step(),cancelled],['need',[logins[1].id]]);
  logins[1].reject(new Error('late'));
  await settled();
  assert.deepEqual([step(),last().user,prompts],['need','Count the mugs',[]]);
});

test('a login in another place lets the message go',async () => {
  const {real,prompts,account} = chat();
  real.login.heard('unauthenticated');
  await real.send('Count the mugs');
  account.isThere = true;
  real.login.heard('authenticated');
  await settled();
  real.login.heard('authenticated');
  await settled();
  assert.deepEqual(prompts,['Count the mugs']);
});

test('an agent that only says that it has a login gets no message again and again',async () => {
  const {real,step} = chat();
  real.login.heard('authenticated');
  await real.send('Count the mugs');
  real.login.heard('authenticated');
  await settled();
  assert.equal(step(),'need');
});

test('an agent that reads the account only at its start gets a new process',async () => {
  const {real,closed,resumed,sessions,line,prompts,account} = chat({id:'pi',methods:[],refuses:'prompt'});
  await real.send('Count the mugs');
  account.isThere = true;
  real.login.act('again');
  real.login.act('again');
  await settled();
  assert.deepEqual([closed,resumed,sessions()],[['s1'],[],2]);
  assert.deepEqual(prompts,['Count the mugs']);
  assert.equal(real.conversation.turns.length,1);

  // From now on the agent can open the session again.
  account.isThere = false;
  line('from_agent',{method:'session/update',params:{update:{sessionUpdate:'state_update',state:'idle',stopReason:'end_turn'}}});
  await real.send('And the plates');
  account.isThere = true;
  real.login.act('again');
  await settled();
  assert.deepEqual([closed,resumed,sessions()],[['s1','s2'],['s2'],2]);
  assert.deepEqual(prompts,['Count the mugs','And the plates']);
});

test('a login in the settings lets the message go out to a new process',async () => {
  const {real,closed,prompts,account} = chat({id:'pi',methods:[],refuses:'prompt'});
  await real.send('Count the mugs');
  account.isThere = true;
  real.login.heard('authenticated');
  await settled();
  assert.deepEqual([closed,prompts],[['s1'],['Count the mugs']]);
});

test('a message from the start of the new process is not lost',async () => {
  const {real,prompts,account} = chat({id:'pi',methods:[],refuses:'prompt'});
  await real.send('Count the mugs');
  real.login.act('again');
  const sent = real.send('And the plates');
  account.isThere = true;
  await sent;
  await settled();
  assert.equal(prompts.at(-1),'Count the mugs\n\nAnd the plates');
  assert.equal(real.conversation.turns.length,1);
});

test('a second message before the login goes out with the first one',async () => {
  const {real,prompts,account} = chat();
  await real.send('Count the mugs');
  await real.send('And the plates');
  assert.equal(real.conversation.turns.length,1);
  account.isThere = true;
  real.login.act('again');
  await settled();
  assert.deepEqual(prompts,['Count the mugs\n\nAnd the plates']);
});

test('the key of the user goes only to the agent',async () => {
  const {real,logins,last,step} = chat();
  await real.send('Count the mugs');
  real.login.act('enter-key');
  assert.equal(step(),'key');
  real.login.act('send-key','sk-secret');
  await settled();
  assert.deepEqual(logins[0].params,{methodId:'api-key',_meta:{'api-key':{apiKey:'sk-secret'}}});
  assert(!JSON.stringify(last()).includes('sk-secret'));
});

const actions = html => [...html.matchAll(/data-login="([^"]+)"/g)].map(([,action]) => action);
for (const [name,facts,expected] of [
  ['an agent with both ways',{},['enter-key','begin']],
  ['an older Circus Core that would log the key',{keepsSecret:false},['begin']],
  ['an agent on another machine, whose browser the user does not see',{machine:'workstation'},['enter-key']],
  ['an agent without a login over ACP',{id:'claude',methods:[]},['again']],
  ['an agent with many providers, whose logins are in the settings',{id:'pi',methods:[]},['providers']],
  ['an agent with many providers on another machine',{id:'opencode',methods:[],machine:'workstation'},['again']],
  ['an unknown agent',{id:'other',methods:['own']},['again']]
]) test(`the card offers what works: ${name}`,async () => {
  const {real,card} = chat(facts);
  await real.send('Count the mugs');
  assert.deepEqual(actions(card()),expected);
});

test('an added agent shows its own logins and begins the one that the user presses',async () => {
  const offers = [{id:'google',name:'Log in <with> Google',type:'agent'},{id:'code',name:'Log in with a code',type:'agent'},
    {id:'gemini-api-key',name:'Key',type:'agent'},{id:'variable',name:'Variable',type:'env_var'},{id:'none',name:'No login',type:'agent'}];
  const {real,prompts,logins,card} = chat({id:'gemini',methods:[],added:offers});
  await real.send('Count the mugs');
  assert.deepEqual([...card().matchAll(/data-offer="([^"]+)"/g)].map(([,id]) => id),['google','code']);
  assert.match(card(),/Log in &lt;with> Google/);
  real.login.act('begin',undefined,'code');
  await settled();
  assert.deepEqual(logins[0].params,{methodId:'code'});
  logins[0].works();
  await settled();
  assert.deepEqual(prompts,['Count the mugs']);
});

test('an added agent without a login in Circus tells the way in a terminal',async () => {
  const terminal = {command:'kimi',args:['login']};
  const {real,card} = chat({id:'kimi',methods:[],added:[{id:'login',name:'Log in',type:'agent',terminal}]});
  await real.send('Count the mugs');
  assert.match(card(),/Run <code>kimi login<\/code> in a terminal/);
  assert.doesNotMatch(card(),/data-offer/);
});
