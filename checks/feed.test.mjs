// One feed of the sessions of several agents in the chat of a clown. Run: node --test checks/feed.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { answer, cursor, openChat, user } from './lib/chat-host.mjs';

const HISTORY = {
  p1:[user('u1','Hello'),answer('a1','Hello from Pi.'),cursor('c1','after','a1')],
  x1:[user('u2','How many mugs?'),answer('a2','Twelve.')],
  s1:[user('u3','And cups?'),answer('a3','Nine.')]
};
const FORMER = [{harness:'pi',session:'p1',model:'small'},{harness:'codex',session:'x1'}];
const MODEL = {id:'model',category:'model',type:'select',currentValue:'big',options:[{value:'big',name:'Big'}]};
const settled = () => new Promise(resolve => setTimeout(resolve,100));
const open = (real, more) => openChat({former:FORMER,clown:'mail',...real},{facts:{options:[MODEL]},replay:HISTORY.s1,page:(before, session) => ({updates:HISTORY[session] ?? []}),
  more:{'session/new':() => ({sessionId:'s2'}),'session/close':() => ({})},...more});
const newAgents = ({conversation}) => conversation.turns.map(turn => conversation.newAgentAt(turn));

test('a clown with a new agent shows what the former one said and starts nobody',async () => {
  const {chat,asked,texts} = open({});
  await chat.restore();
  assert.deepEqual(texts(),['How many mugs?','Twelve.']);
  assert.ok(chat.conversation.before);
  await chat.loadOlder();
  assert.deepEqual(texts(),['Hello','Hello from Pi.','How many mugs?','Twelve.']);
  assert.equal(chat.conversation.before,undefined);
  assert.equal(await chat.loadOlder(),false);
  assert.deepEqual(newAgents(chat),[undefined,'codex']);
  assert.ok(asked.every(([method]) => method === 'page'));
  assert.equal(chat.save().session,undefined);
});

test('the first message makes a session that follows the former ones, and the feed goes on below',async () => {
  const {chat,asked,texts,metas} = open({});
  await chat.restore();
  await chat.send('And cups?');
  await settled();
  assert.deepEqual(asked.filter(([method]) => method.startsWith('session/')),[['session/new',undefined],['session/prompt','s2']]);
  assert.deepEqual(metas,[{'app.circus/clown':'mail','app.circus/follows':[{agent:'pi',session:'p1',until:undefined},{agent:'codex',session:'x1',until:undefined}]}]);
  assert.deepEqual(texts(),['How many mugs?','Twelve.','And cups?']);
  assert.deepEqual(newAgents(chat),['codex','claude']);
  assert.equal(chat.save().session,'s2');
});

test('the older part of the present session comes before the former ones',async () => {
  const {chat,texts} = open({session:'s1'},{page:(before, session) => session !== 's1' ? {updates:HISTORY[session]}
    : before ? {updates:[user('u0','First'),answer('a0','Yes.')]} : {updates:HISTORY.s1,before:'messageId/u3'}});
  await chat.restore({asleep:true});
  assert.deepEqual(texts(),['And cups?','Nine.']);
  assert.deepEqual(newAgents(chat),[undefined]);
  await chat.loadOlder();
  assert.deepEqual(texts(),['First','Yes.','And cups?','Nine.']);
  assert.deepEqual(newAgents(chat),['claude',undefined]);
  await chat.loadOlder();
  assert.deepEqual(texts(),['How many mugs?','Twelve.','First','Yes.','And cups?','Nine.']);
  assert.equal(chat.conversation.first,-2);
});

test('a replay of the present session leaves the former ones where they are',async () => {
  const {chat,texts} = open({session:'s1'});
  await chat.restore({asleep:true});
  await chat.loadOlder();
  const [old] = chat.conversation.turns;
  chat.conversation.whole = false;
  await chat.open();
  await settled();
  assert.deepEqual(texts(),['How many mugs?','Twelve.','And cups?','Nine.']);
  assert.equal(chat.conversation.turns[0],old);
});

test('the chat finds a message of a former agent, and cannot go back to it',async () => {
  const {chat} = open({session:'s1'});
  await chat.restore({asleep:true});
  await chat.loadOlder();
  await chat.loadOlder();
  const {conversation} = chat,turn = conversation.turnOf('a1');
  assert.equal(turn,conversation.turns[0]);
  assert.match(chat.editPlace(turn).problem,/Another agent/);
  assert.deepEqual(chat.forkPlace(turn,'a1',true),{session:'p1',cursor:'c1',before:'cursorId/c1',chat:{harness:'pi',model:'small',level:undefined,former:[]}});
});

test('who only reads goes through all sessions',async () => {
  const {chat} = open({session:'s1'});
  await chat.restore({asleep:true});
  const users = [];
  for (let before = chat.conversation.before; before;) {
    const part = await chat.readOlder(before);
    users.unshift(...part.turns.map(({user}) => user));
    ({before} = part);
  }
  assert.deepEqual(users,['Hello','How many mugs?']);
});

test('a former session without a history does not stop the older ones',async () => {
  const {chat,texts} = open({former:[FORMER[0],{harness:'codex',session:'gone'}]});
  await chat.restore();
  assert.deepEqual(texts(),[]);
  await chat.loadOlder();
  assert.deepEqual(texts(),['Hello','Hello from Pi.']);
});

// Pi (p1), then Codex (x1), then Pi again in the same session.
const at = (minute, update) => ({...update,_meta:{'app.circus/time':`2026-05-01T10:${minute}:00.000Z`}});
const BACK = {
  p1:[at('01',user('u1','Hello')),at('01',answer('a1','Hello from Pi.')),at('21',user('u3','And cups?')),at('21',answer('a3','Nine.'))],
  x1:[at('11',user('u2','How many mugs?')),at('11',answer('a2','Twelve.'))]
};
const STAYS = [{harness:'claude',session:'p1',until:'2026-05-01T10:10:00.000Z'},{harness:'codex',session:'x1',until:'2026-05-01T10:20:00.000Z'}];
const ALL = ['Hello','Hello from Pi.','How many mugs?','Twelve.','And cups?','Nine.'];
const openBack = page => open({session:'p1',former:STAYS},{page:page ?? ((before, session) => ({updates:BACK[session]}))});

test('an agent that came back has two places in the chat, with the other agent between them',async () => {
  const {chat,texts} = openBack();
  await chat.restore({asleep:true});
  assert.deepEqual(texts(),['And cups?','Nine.']);
  await chat.loadOlder();
  assert.deepEqual(texts(),ALL);
  assert.equal(chat.conversation.before,undefined);
  assert.equal(chat.conversation.first,-2);
  assert.deepEqual(newAgents(chat),[undefined,'codex','claude']);
  assert.match(chat.editPlace(chat.conversation.turns[0]).problem,/Another agent/);
  assert.deepEqual(chat.forkPlace(chat.conversation.turns[2],'a3',true).problem,'The agent gave no place for a fork here');
});

test('the part before the end of a session that came back is read from its place',async () => {
  const pages = (before, session) => session === 'x1' ? {updates:BACK.x1} : before ? {updates:BACK.p1.slice(0,2)} : {updates:BACK.p1.slice(2),before:'messageId/u3'};
  const {chat,texts,asked} = openBack(pages);
  await chat.restore({asleep:true});
  while (await chat.loadOlder());
  assert.deepEqual(texts(),ALL);
  assert.equal(asked.filter(([method, session]) => method === 'page' && session === 'x1').length,1);
});

test('who only reads gets the parts of an agent that came back in their order',async () => {
  const {chat} = openBack();
  await chat.restore({asleep:true});
  const users = [];
  for (let {before} = chat.conversation; before;) {
    const part = await chat.readOlder(before);
    users.unshift(...part.turns.map(({user}) => user));
    ({before} = part);
  }
  assert.deepEqual(users,['Hello','How many mugs?']);
});
