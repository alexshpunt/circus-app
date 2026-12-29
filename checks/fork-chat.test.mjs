// A new chat goes on from an earlier answer of another chat. Run: node --test checks/fork-chat.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';

const createRealChat = load('real/chat');

const text = value => ({type:'text',text:value});
const user = (messageId, value) => ({sessionUpdate:'user_message',messageId,content:[text(value)]});
const answer = (messageId, value) => ({sessionUpdate:'agent_message',messageId,content:[text(value)]});
const cursor = (cursorId, position, messageId) => ({sessionUpdate:'cursor_update',cursorId,anchor:{type:'message',messageId,position},capabilities:{fork:{}}});
const SOURCE = [user('u1','How many mugs?'),answer('a1','Twelve.'),cursor('c1','after','a1'),
  user('u2','And plates?'),cursor('c2','before','u2'),answer('a2','Nine.'),
  user('u3','And spoons?'),answer('a3','Thirty.')];
const CUT = SOURCE.slice(0,3);
// Claude Code gives the messages of a copy new IDs.
const COPY = [user('n1','How many mugs?'),answer('m1','Twelve.'),cursor('n9','after','m1')];

// A host with the history of the source. `s1` is a chat with that session, and `fork` one that goes on from a place in it.
function open(real) {
  const asked = [],failures = [],problems = [],state = {harness:'claude',folder:'~',model:'',level:''},agent = {id:'claude',options:[]};
  let take;
  const say = (direction, message) => take({time:new Date().toISOString(),direction,message});
  const answers = {
    'session/fork':() => ({sessionId:'s2'}),
    'session/resume'() {
      const id = 'r1';
      say('to_agent',{id,method:'session/resume',params:{replayFrom:{type:'start'}}});
      for (const update of COPY) say('from_agent',{method:'session/update',params:{update}});
      say('from_agent',{id,result:{}});
      say('from_agent',{method:'session/update',params:{update:{sessionUpdate:'state_update',state:'idle'}}});
      return {};
    },
    'session/prompt':() => ({})
  };
  const link = {
    on:() => link,agents:() => [agent],home() {},onRestart() {},
    follow(harness, session, listen) {
      take = listen;
      return () => {};
    },
    async page(harness, session, before) {
      asked.push(['page',session,before]);
      return {updates:before === 'cursorId/c1' ? CUT : before ? [] : SOURCE};
    },
    history:async () => ({lines:[],since:new Date().toISOString()}),
    async request(harness, method, params) {
      await undefined;
      asked.push([method,params.sessionId,...(params.cursorId ? [params.cursorId] : [])]);
      return answers[method]();
    }
  };
  const chat = createRealChat({links:link,saved:real.session,fork:real.fork,unsent:real.unsent,state,terminals:{get() {}},clock:Date,
    pictures:{toContent:async value => [text(value)]},
    ui:{changed() {},stored() {},terminals() {},commands() {},failed:problem => failures.push(problem),connected:error => error && problems.push(error.message)}});
  const texts = () => chat.conversation.turns.flatMap(turn => [turn.user,...turn.responses.map(response => response.text)]);
  return {chat,asked,failures,problems,answers,texts};
}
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
  cursors.delete('after a1');
  assert.deepEqual(chat.forkPlace(turns[0],'a1',true),{session:'s1',cursor:'c2',before:'messageId/u2'});
});

test('a fork shows the conversation up to its answer and starts no agent',async () => {
  const {chat,asked,texts} = open({fork:PLACE});
  await chat.restore();
  assert.deepEqual(texts(),['How many mugs?','Twelve.']);
  assert.ok(asked.every(([method]) => method === 'page'),JSON.stringify(asked));
  assert.deepEqual(chat.save(),{session:undefined,fork:PLACE,unsent:[]});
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
