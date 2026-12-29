// The messages that wait for the agent, in a chat with an agent host that keeps them. Run: node --test checks/queue.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { answer, openChat, text, user } from './lib/chat-host.mjs';
import { load } from './load-modules.mjs';

const {partsOf} = load('queue/list');
const CANCELLED = {code:-32800,message:'cancelled'};
const settled = () => new Promise(resolve => setTimeout(resolve,20));

async function open({facts = {delivers:true,keeps:true,givesBack:true},ask = () => ({})} = {}) {
  const prompts = [],own = openChat({session:'s1'},{replay:[user('u1','Go'),answer('a1','Yes')],page:() => ({updates:[user('u1','Go'),answer('a1','Yes')],entries:[]}),facts,more:{
    'session/prompt':() => new Promise((resolve, reject) => prompts.push({resolve,reject})),
    '_app.circus/outbox/send_now':ask,'_app.circus/outbox/hold':ask,'_app.circus/outbox/release':ask}});
  const {chat,say} = own,{conversation} = chat;
  await chat.restore({asleep:true});
  await chat.open();
  const state = (state, more) => say('from_agent',{method:'session/update',params:{update:{sessionUpdate:'state_update',state,...more}}});
  const waiting = () => conversation.queue.map(({value}) => value);
  /** The host tells what it keeps: [id, text, more]. */
  const keep = (list, isPaused = false) => say('from_agent',{method:'_app.circus/outbox',params:{isPaused,
    prompts:list.map(([requestId,value,more]) => ({requestId,prompt:[text(value)],delivery:'queue',isHeld:false,...more}))}});
  /** The user sends a message, and the journal has it. */
  async function send(value, choice) {
    const sent = chat.send(value,choice);
    await settled();
    const {id} = conversation.queue.find(entry => entry.value === value);
    say('to_agent',{id,method:'session/prompt',params:{prompt:[text(value)]}});
    return {id,sent};
  }
  state('running');
  return {...own,conversation,prompts,state,waiting,keep,send};
}

test('a message after the work waits in the host and starts a turn when the agent gets it',async () => {
  const {chat,conversation,keep,send,waiting,say,state,metas} = await open();
  const {id} = await send('Then test',{later:true});
  assert.equal(metas.at(-1)['app.circus/delivery'],'queue');
  keep([[id,'Then test']]);
  assert.deepEqual([waiting(),conversation.turns.length],[['Then test'],1]);
  assert.deepEqual(chat.queue.can(conversation.queue[0]),{now:true,edit:true,remove:true});

  keep([]);
  state('idle');
  say('from_agent',{method:'session/update',params:{update:user('u2','Then test')}});
  assert.deepEqual([waiting(),conversation.turns.map(turn => turn.user)],[[],['Go','Then test']]);
});

test('messages of the same words: the agent never shows the one that the host keeps',async () => {
  const {conversation,keep,send,waiting,say} = await open();
  const first = await send('Again',{later:true});
  keep([[first.id,'Again']]);
  say('from_agent',{method:'session/update',params:{update:user('u2','Again')}});
  assert.deepEqual([waiting(),conversation.turns.length],[['Again'],2]);
});

test('a stop leaves the queue, and nothing goes back to the message field',async () => {
  const {chat,conversation,keep,send,waiting,state,asked} = await open();
  const {id} = await send('Then test',{later:true});
  keep([[id,'Then test']]);
  chat.stop();
  assert.deepEqual(asked.at(-1),['session/cancel',{sessionId:'s1',_meta:{'app.circus/keepWaiting':true}}]);
  keep([[id,'Then test']],true);
  state('idle',{stopReason:'cancelled'});
  assert.deepEqual([waiting(),conversation.paused,conversation.returned],[['Then test'],true,[]]);
});

test('the queue survives a replay, the end of the agent and another page',async () => {
  const {conversation,keep,waiting,say,state} = await open();
  keep([['x','From another page'],['y','And this']]);
  state('idle');
  say('to_agent',{id:'r9',method:'session/resume',params:{replayFrom:{type:'start'}}});
  for (const update of [user('u1','Go'),answer('a1','Yes')]) say('from_agent',{method:'session/update',params:{update}});
  say('from_agent',{id:'r9',result:{}});
  assert.deepEqual([waiting(),conversation.returned],[['From another page','And this'],[]]);
  conversation.take({time:new Date().toISOString(),text:'Exited: 0 (session s1)'});
  assert.deepEqual([waiting(),conversation.returned],[['From another page','And this'],[]]);
});

test('the user takes a message out, and whoever sent it hears that only at the end of the way back',async () => {
  const {chat,conversation,keep,send,waiting,say,prompts,asked,metas} = await open();
  const first = await send('One',{later:true}),second = await send('Two',{later:true});
  keep([[first.id,'One'],[second.id,'Two']]);
  chat.queue.remove([conversation.queue[0]]);
  assert.deepEqual([waiting(),asked.at(-1)],[['Two'],['$/cancel_request',{requestId:first.id}]]);
  assert.deepEqual(chat.queue.removed().map(({entry,next}) => [entry.value,next]),[['One',second.id]]);
  say('from_agent',{id:first.id,error:CANCELLED});
  prompts[0].reject(Object.assign(new Error('cancelled'),CANCELLED));
  await settled();
  assert.deepEqual([conversation.returned,chat.queue.removed().length],[[],1]);

  chat.queue.undo();
  await settled();
  assert.equal(metas.at(-1)['app.circus/before'],second.id);
  assert.deepEqual([waiting().sort(),chat.queue.removed()],[['One','Two'],[]]);
  prompts[2].resolve({});
  await first.sent;
});

test('an edit holds the message and changes it',async () => {
  const {chat,conversation,keep,send,waiting,asked} = await open();
  const {id} = await send('Thn test',{later:true}),[entry] = conversation.queue;
  keep([[id,'Thn test']]);
  await chat.queue.hold(entry);
  keep([[id,'Thn test',{isHeld:true}]]);
  assert.equal(entry.isHeld,true);
  await chat.queue.release(entry,'Then test');
  keep([[id,'Then test']]);
  assert.deepEqual([waiting(),entry.isHeld],[['Then test'],false]);
  assert.deepEqual(asked.slice(-2).map(([method]) => method),['_app.circus/outbox/hold','_app.circus/outbox/release']);
});

test('an edit of a message that the agent took meanwhile fails',async () => {
  const own = await open({ask() {
    own.say('from_agent',{method:'session/update',params:{update:user('u2','Quick')}});
    throw new Error('The agent has the message already');
  }});
  await own.send('Quick');
  await assert.rejects(own.chat.queue.hold(own.conversation.queue[0]),/already/);
});

test('without the host, or when the agent keeps its messages, there is nothing to press',async () => {
  for (const facts of [{delivers:true},{delivers:true,keeps:true,givesBack:false}]) {
    const {chat,conversation,send,metas} = await open({facts});
    await send('Now');
    assert.deepEqual(chat.queue.can(conversation.queue[0]),{now:false,edit:false,remove:false});
    await send('Later',{later:true});
    assert.equal(metas.at(-1)['app.circus/delivery'],facts.keeps ? 'queue' : 'follow_up');
  }
});

test('a row shows the question and the answer apart',() => {
  assert.deepEqual(partsOf('**Which color?** Blue\n\nAnd round'),{ask:'Which color?',say:'Blue\n\nAnd round'});
  assert.deepEqual(partsOf('Make it **bold** now'),{say:'Make it **bold** now'});
});
