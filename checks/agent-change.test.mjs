// Another agent takes the chat with the next message of the user. Run: node --test checks/agent-change.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { answer, openChat, user } from './lib/chat-host.mjs';

const at = (minute, update) => ({...update,_meta:{'app.circus/time':`2026-05-01T10:${minute}:00.000Z`}});
const HISTORY = {
  s1:[at('01',user('u1','Hello')),at('01',answer('a1','Hello from Claude.'))],
  x1:[at('11',user('u2','How many mugs?')),at('11',answer('a2','Twelve.'))]
};
const OLD = ['Hello','Hello from Claude.'];
const OTHERS = [{id:'codex',name:'Codex',options:[{id:'model',configId:'model',category:'model',type:'select',currentValue:'gpt',options:[{value:'gpt',name:'GPT'},{value:'mini',name:'Mini'}]}]}];
const LOGIN = Object.assign(new Error('Log in first'),{code:-32000});
const settled = () => new Promise(resolve => setTimeout(resolve,120));
const sessions = ({asked}) => asked.filter(([method]) => method.startsWith('session/'));

async function open(more = {}, real = {}) {
  const told = [];
  const run = openChat({session:'s1',...real},{replay:HISTORY.s1,others:OTHERS,page:(before, session) => ({updates:HISTORY[session] ?? []}),
    more:{'session/new':() => ({sessionId:'s2'}),'session/close':() => ({}),'session/set_config_option':() => ({configOptions:[]}),...more},
    ui:{kept() {},agentChanged:() => told.push(['changed',run.state.harness]),notMoved:(name, error) => told.push([name,error.message])}});
  await run.chat.restore({asleep:true});
  return {...run,told};
}
const say = (run, session, update) => run.sayIn(session,'from_agent',{method:'session/update',params:{update}});
function work(run, session) {
  say(run,session,{sessionUpdate:'state_update',state:'running'});
  say(run,session,{sessionUpdate:'agent_message_chunk',messageId:'n1',content:{type:'text',text:'Nine.'}});
}

test('a chosen agent waits for the next message, and the former one keeps the chat',async () => {
  const run = await open(),{chat,state} = run;
  chat.changeAgent('codex');
  await settled();
  assert.deepEqual([state.harness,state.next],['claude',{harness:'codex',model:'gpt',level:''}]);
  assert.deepEqual(sessions(run),[]);
  state.next.model = 'mini';
  chat.choose('model','mini');
  await settled();
  assert.equal(state.next.model,'mini');
  chat.changeAgent('claude');
  assert.equal(state.next,undefined);
});

test('the next message gives the chat to the new agent, and the former one closes after that',async () => {
  const run = await open(),{chat,state,told,metas,texts} = run;
  chat.changeAgent('codex');
  await chat.send('And cups?');
  assert.deepEqual(sessions(run),[['session/new',undefined],['session/prompt','s2']]);
  assert.deepEqual(metas[0]['app.circus/follows'].map(({agent,session}) => [agent,session]),[['claude','s1']]);
  assert.ok(Date.parse(metas[0]['app.circus/follows'][0].until));
  assert.deepEqual([state.harness,state.next,told],['codex',undefined,[['changed','codex']]]);
  assert.deepEqual(chat.save().leaving,{harness:'claude',session:'s1'});
  work(run,'s2');
  await settled();
  assert.deepEqual(texts(),[...OLD,'And cups?','Nine.']);
  assert.equal(chat.conversation.newAgentAt(chat.conversation.turns[1]),'codex');
  assert.deepEqual(sessions(run).at(-1),['session/close','s1']);
  assert.deepEqual(metas.at(-1),{'app.circus/goesOnIn':'s2'});
  const {session,former,leaving} = chat.save();
  assert.deepEqual([session,former.map(({session}) => session),leaving,state.next],['s2',['s1'],undefined,undefined]);
});

test('an agent that does not start leaves the chat as it was and the message in the field',async () => {
  const run = await open({'session/new'() {throw LOGIN}}),{chat,state,told,texts} = run;
  chat.changeAgent('codex');
  await chat.send('And cups?');
  await settled();
  assert.deepEqual(texts(),OLD);
  assert.deepEqual(chat.conversation.returned.map(({value}) => value),['And cups?']);
  assert.deepEqual([state.harness,state.next.harness,told],['claude','codex',[['Codex','Log in first']]]);
  const {session,former,leaving} = chat.save();
  assert.deepEqual([session,former,leaving],['s1',undefined,undefined]);
  chat.changeAgent('claude');
  await chat.send('Still there?');
  assert.deepEqual(sessions(run).slice(-2),[['session/resume','s1'],['session/prompt','s1']]);
});

test('a login that is missing only after the message brings the former agent back too',async () => {
  const run = await open(),{chat,state,told,texts} = run;
  chat.changeAgent('codex');
  await chat.send('And cups?');
  say(run,'s2',{sessionUpdate:'state_update',state:'running'});
  say(run,'s2',{sessionUpdate:'state_update',state:'idle',stopReason:'error',error:{code:-32000,message:'Log in first'}});
  await settled();
  assert.deepEqual(texts(),OLD);
  assert.deepEqual(chat.conversation.returned.map(({value}) => value),['And cups?']);
  assert.deepEqual([state.harness,state.next.harness],['claude','codex']);
  assert.deepEqual(told.map(([name]) => name),['changed','changed','Codex']);
  assert.deepEqual(sessions(run).at(-1),['session/close','s2']);
});

test('a stop before the new agent is there brings the former one back',async () => {
  const start = Promise.withResolvers(),run = await open({'session/new':() => start.promise}),{chat,state,told,texts} = run;
  chat.changeAgent('codex');
  const sent = chat.send('And cups?');
  await settled();
  assert.deepEqual(texts(),[...OLD,'And cups?']);
  assert.deepEqual(chat.agent(),{harness:'claude',model:'',level:'',next:{harness:'codex',model:'gpt',level:''}});
  assert.deepEqual(chat.save().unsent.map(({value,goesBack}) => [value,goesBack]),[['And cups?',true]]);
  chat.stop();
  await sent;
  start.resolve({sessionId:'s2'});
  await settled();
  assert.deepEqual(texts(),OLD);
  assert.deepEqual([state.harness,state.next.harness,told],['claude','codex',[]]);
  assert.deepEqual(sessions(run),[['session/new',undefined],['session/close','s2']]);
});

test('the sender that keeps its text hears that the agent did not start',async () => {
  const {chat,told} = await open({'session/new'() {throw LOGIN}});
  chat.changeAgent('codex');
  await assert.rejects(chat.send('From a comment',{returns:false}),/Log in first/);
  assert.deepEqual([chat.conversation.returned,told],[[],[]]);
});

const BACK = {former:[{harness:'codex',session:'x1',model:'mini',until:'2026-05-01T10:20:00.000Z'}]};
const resume = (params, say, harness) => {
  if (harness === 'codex') return {};
  say('to_agent',{id:'r1',method:'session/resume',params:{}});
  say('from_agent',{id:'r1',result:{}});
  return {};
};
test('an agent that was there before goes on in its own session and hears what it missed',async () => {
  const run = await open({'session/resume':resume},BACK),{chat,state,metas,texts} = run;
  chat.changeAgent('codex');
  assert.equal(state.next.model,'mini');
  await chat.send('And cups?');
  work(run,'x1');
  await settled();
  assert.deepEqual(sessions(run).slice(0,2),[['session/resume','x1'],['session/prompt','x1']]);
  assert.deepEqual(metas[0]['app.circus/follows'].map(({agent,session}) => [agent,session]),[['codex','x1'],['claude','s1']]);
  while (await chat.loadOlder());
  assert.deepEqual(texts(),['How many mugs?','Twelve.',...OLD,'And cups?','Nine.']);
  assert.equal(state.harness,'codex');
});

test('without its former session the agent gets a new one with the whole conversation',async () => {
  const run = await open({'session/resume'(params, say, harness) {if (harness === 'codex') throw new Error('No such session'); return {}}},BACK),{chat,metas,told} = run;
  chat.changeAgent('codex');
  await chat.send('And cups?');
  assert.deepEqual(sessions(run).slice(0,3),[['session/resume','x1'],['session/new',undefined],['session/prompt','s2']]);
  assert.deepEqual(metas.at(-1)['app.circus/follows'].map(({session}) => session),['x1','s1']);
  assert.deepEqual(told,[['changed','codex']]);
});

test('the next page closes the session that the former agent left',async () => {
  const run = await open({},{session:'s1',former:[{harness:'codex',session:'x1'}],leaving:{harness:'codex',session:'x1'}});
  await settled();
  assert.deepEqual(sessions(run),[['session/close','x1']]);
  assert.deepEqual(run.metas,[{'app.circus/goesOnIn':'s1'}]);
  assert.equal(run.chat.save().leaving,undefined);
});

test('a page that starts again while the new agent begins does not change the agent a second time',async () => {
  const run = await open(),{chat} = run;
  chat.changeAgent('codex');
  await chat.send('And cups?');
  assert.equal(chat.agent().next,undefined);
  await chat.send('And spoons?');
  assert.deepEqual(sessions(run),[['session/new',undefined],['session/prompt','s2'],['session/prompt','s2']]);
});

test('a fork gets stays of its own, so the chat that it comes from keeps its sessions',async () => {
  const former = [{harness:'claude',session:'s1',until:'2026-05-01T10:10:00.000Z'},{harness:'codex',session:'x1',until:'2026-05-01T10:20:00.000Z'}];
  const {chat} = openChat({fork:{session:'s1',cursor:'c1'},former},{replay:HISTORY.s1,page:() => ({updates:HISTORY.s1}),
    more:{'session/fork':() => ({sessionId:'s9'})},ui:{kept() {}}});
  await chat.restore({asleep:true});
  await chat.send('Go on');
  assert.deepEqual(chat.save().former.map(({session}) => session),['s9','x1']);
  assert.deepEqual(former.map(({session}) => session),['s1','x1']);
});

test('a page that starts again while a fork still gets its session keeps the chosen agent',async () => {
  const copy = Promise.withResolvers();
  const {chat} = openChat({fork:{session:'s1',cursor:'c1'}},{replay:HISTORY.s1,others:OTHERS,page:() => ({updates:HISTORY.s1}),
    more:{'session/fork':() => copy.promise,'session/new':() => ({sessionId:'s2'}),'session/set_config_option':() => ({configOptions:[]})},
    ui:{kept() {},agentChanged() {},notMoved() {}}});
  await chat.restore({asleep:true});
  chat.changeAgent('codex');
  await settled();
  const sent = chat.send('And cups?');
  await settled();
  assert.equal(chat.agent().next.harness,'codex');
  copy.resolve({sessionId:'s9'});
  await sent;
  assert.deepEqual(chat.save().former.map(({session}) => session),['s9']);
});
