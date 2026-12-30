// A new chat goes on from an earlier answer of another chat. Run: node --test checks/fork-chat.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { answer, cursor, openChat, user } from './lib/chat-host.mjs';

const SOURCE = [user('u1','How many mugs?'),answer('a1','Twelve.'),cursor('c1','after','a1'),
  user('u2','And plates?'),cursor('c2','before','u2'),answer('a2','Nine.'),
  user('u3','And spoons?'),answer('a3','Thirty.')];
const CUT = SOURCE.slice(0,3);
// Claude Code gives the messages of a copy new IDs.
const COPY = [user('n1','How many mugs?'),answer('m1','Twelve.'),cursor('n9','after','m1')];

const open = real => openChat(real,{replay:COPY,page:before => ({updates:before === 'cursorId/c1' ? CUT : before ? [] : SOURCE})});
const PLACE = {session:'s1',cursor:'c1',before:'cursorId/c1'};
const settled = () => new Promise(resolve => setTimeout(resolve,100));

test('an answer has a place when the agent marked its end or the message after it',async () => {
  const {chat} = open({session:'s1'});
  await chat.restore({asleep:true});
  const {turns} = chat.conversation;
  assert.deepEqual(chat.forkPlace(turns[0],'a1',true),PLACE);
  // The agent marked nothing around the second answer.
  assert.match(chat.forkPlace(turns[1],'a2',true).problem,/no place/);
  assert.match(chat.forkPlace(turns[1],'a2',false).problem,/end of the work/);
  assert.match(chat.forkPlace({...turns[0],working:true},'a1',true).problem,/complete/);
});

test('without a mark after the answer, the one before the next message serves',async () => {
  const {chat} = open({session:'s1'});
  await chat.restore({asleep:true});
  const {turns,cursors} = chat.conversation;
  cursors.take({cursorId:'c1',capabilities:null});
  assert.deepEqual(chat.forkPlace(turns[0],'a1',true),{session:'s1',cursor:'c2',before:'messageId/u2'});
});

test('a fork shows the conversation up to its answer and starts no agent',async () => {
  const {chat,asked,texts} = open({fork:PLACE});
  await chat.restore();
  assert.deepEqual(texts(),['How many mugs?','Twelve.']);
  assert.ok(asked.every(([method]) => method === 'page'),JSON.stringify(asked));
  const {session,fork,unsent} = chat.save();
  assert.deepEqual({session,fork,unsent},{session:undefined,fork:PLACE,unsent:[]});
});

test('the first message makes the session, and the turns on the screen stay',async () => {
  const {chat,asked,texts} = open({fork:PLACE});
  await chat.restore();
  const [shown] = chat.conversation.turns;
  await chat.send('And cups?');
  assert.deepEqual(asked.filter(([method]) => method !== 'page'),[['session/fork','s1','c1'],['session/resume','s2'],['session/prompt','s2']]);
  assert.deepEqual(texts(),['How many mugs?','Twelve.','And cups?']);
  assert.equal(chat.conversation.turns[0],shown);
  const {session,fork} = chat.save();
  assert.deepEqual({session,fork},{session:'s2',fork:undefined});
  // The places of the copy are its own.
  assert.deepEqual(chat.forkPlace(shown,'m1',true),{session:'s2',cursor:'n9',before:'cursorId/n9'});
});

test('a fork that fails gives the message back, and the next try works',async () => {
  const {chat,failures,answers,texts} = open({fork:PLACE});
  await chat.restore();
  const {'session/fork':makeFork} = answers;
  answers['session/fork'] = () => {throw new Error('No such place')};
  await chat.send('And cups?');
  assert.deepEqual(failures,['The chat did not fork: No such place']);
  assert.deepEqual(chat.conversation.returned.splice(0).map(({value}) => value),['And cups?']);
  assert.deepEqual(texts(),['How many mugs?','Twelve.']);

  answers['session/fork'] = makeFork;
  await chat.send('And cups?');
  assert.deepEqual(texts(),['How many mugs?','Twelve.','And cups?']);
});

test('a message that a reload broke off goes out in the next page',async () => {
  const {chat,asked} = open({fork:PLACE,unsent:[{id:'p1',value:'And cups?',mode:'steer',at:Date.now()}]});
  await chat.restore();
  await settled();
  assert.deepEqual(asked.at(-1),['session/prompt','s2']);
});

test('a fork without the history of its source says so',async () => {
  const {chat,problems} = open({fork:{...PLACE,before:'cursorId/gone'}});
  await assert.rejects(chat.restore(),/not on this machine/);
  assert.equal(problems.length,1);
});
