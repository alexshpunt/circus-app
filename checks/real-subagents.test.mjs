// The subagents that an agent starts itself: where the list stands, what it says and what the user can read.
// Run: node --test checks/real-subagents.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';
import { answer,openChat,text,user } from './lib/chat-host.mjs';

const {summaryOf} = load('subagents/list');
const update = (session, change) => ({method:'session/update',params:{sessionId:session,update:change}});
const state = (state, more) => ({sessionUpdate:'state_update',state,...more});
const child = (sessionId, state, more) => ({sessionUpdate:'subagent_update',sessionId,...(state !== undefined && {state}),...more});
const message = (messageId, from, to, words) => ({sessionUpdate:'session_message',messageId,senderSessionId:from,recipientSessionId:to,...(words && {content:[text(words)]})});
const call = (toolCallId, more) => ({sessionUpdate:'tool_call_update',toolCallId,name:'read',kind:'read',title:'Read',status:'completed',...more});
const running = {state:'running'},done = {state:'idle',stopReason:'end_turn'};
const asked = [user('u1','Is it fine?'),answer('a0','I look.')];

/** A chat at work, with a clock of its own: each line comes one second after the one before. */
async function openWork(real = {session:'s1'}, more = {}) {
  const own = openChat(real,{page:(before, session) => ({updates:session === 's1' ? asked : more.pages?.[session] ?? []}),replay:[],...more});
  await own.chat.restore({asleep:true});
  own.chat.conversation.exited = false;
  let at = Date.now() - 600_000;
  const say = (session, ...changes) => {
    for (const change of changes) own.sayIn(session,'from_agent',change.sessionUpdate ? update(session,change) : change,new Date(at += 1000).toISOString());
    own.chat.subagents.settle();
  };
  say('s1',user('u2','Check the shop'),state('running'));
  const turn = () => own.chat.conversation.turns.at(-1),steps = () => turn().tools.filter(({subagents}) => subagents);
  return {...own,say,turn,steps,children:() => steps().map(({subagents}) => subagents.map(({id}) => id))};
}

test('subagents that start together stand in one step with their task, state and result',async () => {
  const {say,steps,children,chat} = await openWork();
  say('s1',child('one',running,{title:'Reviewer'}),message('m1','s1','one','Read the diff'),child('two',running,{title:'Tester'}));
  assert.deepEqual(children(),[['one','two']]);
  assert.equal(summaryOf(steps()[0].subagents),'2 working');
  say('one',message('m1','s1','one','Read the diff'),state('running'),call('c1'),answer('x1','No problems.'),state('idle',{stopReason:'end_turn'}));
  say('s1',child('one',done),message('m2','one','s1','No problems.'),child('two',{state:'idle',stopReason:'error',error:{message:'No answer'}}));
  const [one,two] = steps()[0].subagents;
  assert.deepEqual([one.task,one.state,one.result],['Read the diff','done','No problems.']);
  assert.deepEqual([two.state,two.reason],['failed','No answer']);
  assert.equal(summaryOf([one,two]),'1 finished, 1 failed');
  const [work,...others] = one.reader.turns;
  assert.equal(others.length,0,'the message comes from both sessions and stands once');
  assert.deepEqual([work.user,work.tools.length,work.responses.length,work.working],['Read the diff',1,1,false]);
  assert.ok(chat.subagents.spent(one) > 0);
});

test('the reason of an end counts, whichever session tells it',async () => {
  const {say,chat} = await openWork();
  say('s1',child('one',running),child('two',running));
  say('one',state('running'),state('idle'));
  say('two',state('running'),state('idle',{stopReason:'error',error:{message:'No answer'}}));
  say('s1',child('one',{state:'idle',stopReason:'error',error:{message:'No connection'}}),child('two',{state:'idle',stopReason:'error'}));
  assert.deepEqual(['one','two'].map(id => chat.subagents.get(id)).map(({state,reason}) => [state,reason]),[['failed','No connection'],['failed','No answer']]);
});

test('a later subagent has a step of its own, and a call only leads to a known one',async () => {
  const {say,turn,children} = await openWork();
  say('s1',call('start',{status:'in_progress',content:[{type:'session',sessionId:'one'}]}),child('one',running));
  say('s1',child('one',done),call('look'),call('wait',{content:[{type:'session',sessionId:'one'}]}),child('two',running));
  assert.deepEqual(children(),[['one'],['two']]);
  const of = id => turn().tools.find(({agentId}) => agentId === id);
  assert.equal(of('start').isStart,true,'the list says the same');
  assert.deepEqual([of('wait').isStart,of('wait').sessions],[false,['one']]);
});

test('a task that comes late or in parts, and one that the agent only names',async () => {
  const {say,steps} = await openWork();
  say('s1',child('one',running),message('m1','s1','one'));
  say('one',state('running'),call('c1'));
  say('s1',message('m1','s1','one','Find the'),{...message('m1','s1','one',' bug'),sessionUpdate:'session_message_chunk'});
  const [one] = steps()[0].subagents;
  assert.equal(one.task,'Find the bug');
  assert.deepEqual(one.reader.turns.map(({user}) => user),['Find the bug']);
});

test('a message to another subagent is work for that one and not a result',async () => {
  const {say,chat} = await openWork();
  say('s1',child('one',running),child('two',running),message('m1','one','two','Check my numbers'));
  assert.equal(chat.subagents.get('one').result,undefined);
  assert.equal(chat.subagents.get('two').task,'Check my numbers');
});

test('a subagent of a subagent stands in the work of that one',async () => {
  const {say,children,chat} = await openWork();
  say('s1',child('one',running));
  say('one',user('t1','Split it'),child('deep',running));
  assert.deepEqual(children(),[['one']]);
  const [work] = chat.subagents.get('one').reader.turns;
  assert.deepEqual(work.tools.find(({subagents}) => subagents).members,['deep']);
  assert.equal(chat.subagents.working(),1);
});

test('the request of a subagent asks the user in the chat, and its answer ends it',async () => {
  const {say,sayIn,chat,turn} = await openWork();
  say('s1',child('one',running));
  say('one',{id:'q1',method:'session/request_permission',params:{sessionId:'one',title:'Run it?',options:[{optionId:'yes',name:'Allow',kind:'allow_once'}],subject:{type:'command',command:'make',cwd:'/'}}});
  assert.equal(chat.conversation.request.id,'q1');
  assert.ok(turn().waits);
  sayIn('one','to_agent',{id:'q1',result:{outcome:{outcome:'selected',optionId:'yes'}}});
  chat.subagents.settle();
  assert.equal(chat.conversation.request,undefined);
  assert.equal(turn().working,true);
});

test('without news from the agent nobody claims an end',async () => {
  const {say,steps,chat} = await openWork();
  say('s1',child('one',running),child('one',null));
  assert.equal(steps()[0].subagents[0].state,'unknown');
  assert.equal(summaryOf(steps()[0].subagents),'');
  say('s1',child('two',running));
  chat.conversation.exited = true;
  chat.subagents.settle();
  assert.equal(chat.subagents.working(),0);
});

test('after a reload the list is back, and the work comes from the history',async () => {
  const first = await openWork();
  first.say('s1',child('one',running,{title:'Reviewer'}),message('m1','s1','one','Read the diff'),child('one',done));
  const children = JSON.parse(JSON.stringify(first.chat.save().children)),at = new Date(children[0].at).toISOString();
  const dated = change => ({...change,_meta:{'app.circus/time':at}});
  const pages = {one:[call('c1'),answer('x1','No problems.')].map(dated)};
  const {chat} = await openWork({session:'s1',children},{pages});
  const one = chat.subagents.get('one');
  assert.deepEqual([one.task,one.state,one.reader.turns.length],['Read the diff','done',0]);
  await chat.subagents.load(one);
  const [work] = one.reader.turns;
  assert.deepEqual([work.user,work.tools.length,work.responses[0].text],['Read the diff',1,'No problems.']);
});

test('a failed load tells its problem, and the next try works',async () => {
  let fails = true;
  const {chat} = await openWork({session:'s1',children:[{id:'one',state:'done',at:1}]},{page(before, session) {
    if (session === 'one' && fails) throw new Error('No connection');
    return {updates:session === 'one' ? [answer('x1','Done.')] : asked};
  }});
  const one = chat.subagents.get('one');
  await chat.subagents.load(one);
  assert.equal(one.problem,'No connection');
  fails = false;
  await chat.subagents.load(one);
  assert.deepEqual([one.problem,one.isWhole],[undefined,true]);
});

test('a replay keeps the list, and what it tells only for the first time gets its place from the history',async () => {
  const at = new Date(Date.now() - 1000).toISOString();
  const {say,sayIn,steps,chat} = await openWork(undefined,{pages:{old:[{...answer('x1','Done.'),_meta:{'app.circus/time':at}}]}});
  say('s1',child('one',running),child('one',done));
  const [before] = steps();
  sayIn('s1','to_agent',{id:'r1',method:'session/resume',params:{sessionId:'s1',replayFrom:{type:'start'}}});
  say('s1',child('one',done),child('old',running),child('old',done),...asked,user('u2','Check the shop'),answer('a9','It is fine.'));
  say('one',user('t1','Again'));
  say('s1',{sessionUpdate:'replay_complete'},{id:'r1',result:{}});
  await new Promise(resolve => setTimeout(resolve));
  chat.subagents.settle();
  assert.equal(steps()[0],before);
  assert.equal(chat.subagents.get('one').reader.turns.length,0,'the replay adds nothing twice');
  assert.equal(chat.subagents.get('old').at,Date.parse(at));
  assert.deepEqual(steps().flatMap(({members}) => members).sort(),['old','one']);
});

test('the list goes with the work that the agent took back',async () => {
  const {say,chat} = await openWork();
  say('s1',{sessionUpdate:'cursor_update',cursorId:'k1',anchor:{type:'message',messageId:'u2',position:'before'},capabilities:{rewind:{}}},child('one',running));
  say('s1',{sessionUpdate:'session_rewound',cursorId:'k1'});
  assert.equal(chat.subagents.get('one'),undefined);
});

test('a rewind of later work keeps the subagents of a subagent, and they go with it',async () => {
  const {say,chat} = await openWork();
  const place = (cursorId, messageId) => ({sessionUpdate:'cursor_update',cursorId,anchor:{type:'message',messageId,position:'before'},capabilities:{rewind:{}}});
  say('s1',place('k1','u2'),child('one',running));
  say('one',user('t1','Split it'),child('deep',running));
  say('s1',child('one',done),state('idle'),user('u3','And now?'),place('k2','u3'));
  say('s1',{sessionUpdate:'session_rewound',cursorId:'k2'});
  assert.ok(chat.subagents.get('deep'));
  say('s1',{sessionUpdate:'session_rewound',cursorId:'k1'});
  assert.equal(chat.subagents.get('deep'),undefined);
});

test('what a subagent does while its long history loads is not lost',async () => {
  const older = Promise.withResolvers(),children = [{id:'one',title:'Reviewer',task:'Read the diff',state:'works',at:Date.now() - 60_000}];
  const {say,chat} = await openWork({session:'s1',children},{page:(before, session) => session === 's1' ? {updates:asked}
    : before ? older.promise : {updates:[call('c2')],before:'p1'}});
  const one = chat.subagents.get('one'),loaded = chat.subagents.load(one);
  await new Promise(resolve => setTimeout(resolve));
  say('one',call('c3'));
  older.resolve({updates:[user('t1','Read the diff'),call('c1')]});
  await loaded;
  assert.deepEqual(one.reader.turns.flatMap(({tools}) => tools.map(({agentId}) => agentId)),['c1','c2','c3']);
});
