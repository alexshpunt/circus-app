// The user edits a message, and the session goes back to before it. Run: node --test checks/edit-chat.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { answer, cursor, openChat, text, user } from './lib/chat-host.mjs';
import { load } from './load-modules.mjs';

const FIRST = [user('u1','How many mugs?'),cursor('c1','before','u1','rewind'),answer('a1','Twelve.')];
const SECOND = [user('u2','And plates?'),cursor('c2','before','u2','rewind'),answer('a2','Nine.')];
const LAST = [user('u3','And spoons?'),answer('a3','Thirty.')];
const entry = (id, timestamp) => ({id,customType:'notes',timestamp,data:id});
const rewound = cursorId => ({method:'session/update',params:{update:{sessionUpdate:'session_rewound',cursorId}}});
const settled = () => new Promise(resolve => setTimeout(resolve,50));

async function open(rewind = ({cursorId}, say) => {say('from_agent',rewound(cursorId))}) {
  const all = [...FIRST,...SECOND,...LAST];
  const history = {updates:all,entries:[entry('old','2026-01-01T10:00:00Z'),entry('new','2026-01-01T11:00:00Z')]};
  const opened = openChat({session:'s1'},{replay:all,page:() => history,more:{'session/new':() => ({sessionId:'s2'}),'session/close':() => ({}),'session/rewind'(params, say) {
    history.entries.length = 1;
    rewind(params,say);
    return {};
  }}});
  await opened.chat.restore({asleep:true});
  return opened;
}
const asksOf = asked => asked.map(([method]) => method).filter(method => method !== 'page');

test('the session goes back, and the new text is its next message',async () => {
  const {chat,asked,texts} = await open();
  await chat.edit(chat.conversation.turns[1],'And cups?');
  await settled();
  assert.deepEqual(texts(),['How many mugs?','Twelve.','And cups?']);
  assert.deepEqual(asked.filter(([method]) => /rewind|prompt/.test(method)),[['session/rewind','s1','c2'],['session/prompt','s1']]);
  assert.deepEqual(chat.entries('notes'),['old'],'the data of the rewound part is gone');
  // Its place is gone with the message, and the one before it stays.
  assert.equal(chat.conversation.cursors.find('before u2','rewind'),undefined);
  assert.equal(chat.editPlace(chat.conversation.turns[0]).cursor,'c1');
});

test('the first message can change too',async () => {
  const {chat,texts} = await open();
  await chat.edit(chat.conversation.turns[0],'How many cups?');
  await settled();
  assert.deepEqual(texts(),['How many cups?']);
});

test('without a place before the first message, the chat goes on in a new session',async () => {
  const {chat,asked,texts,say} = await open();
  chat.conversation.cursors.take({cursorId:'c1',capabilities:null});
  const [turn] = chat.conversation.turns;
  assert.deepEqual(chat.editPlace(turn),{});
  await chat.edit(turn,'How many cups?');
  await settled();
  assert.deepEqual(texts(),['How many cups?']);
  assert.deepEqual(asksOf(asked).filter(method => method !== 'session/resume'),['session/new','session/close','session/prompt']);
  assert.deepEqual(asked.filter(([method]) => /close|prompt/.test(method)),[['session/close','s1'],['session/prompt','s2']]);
  assert.deepEqual(chat.entries('notes'),[]);
});

test('an edit of the first message loses no text when the new session fails or messages wait',async () => {
  const {chat,texts,answers,say} = await open();
  await chat.open();
  chat.conversation.cursors.take({cursorId:'c1',capabilities:null});
  say('from_agent',{method:'session/update',params:{update:{sessionUpdate:'state_update',state:'running'}}});
  answers['session/prompt'] = () => new Promise(() => {});
  chat.send('And forks?',{later:true});
  await settled();
  say('to_agent',{id:chat.conversation.queue[0].id,method:'session/prompt',params:{prompt:[text('And forks?')]}});
  answers['session/new'] = () => {throw new Error('No place for a session')};
  await assert.rejects(chat.edit(chat.conversation.turns[0],'How many cups?'),/No place for a session/);
  assert.equal(texts()[0],'How many mugs?');
  assert.equal(chat.conversation.queue.length,1);

  answers['session/new'] = () => ({sessionId:'s2'});
  answers['session/prompt'] = () => {throw new Error('The agent is away')};
  await chat.edit(chat.conversation.turns[0],'How many cups?');
  await settled();
  assert.deepEqual(chat.conversation.returned.map(({value}) => value),['And forks?']);
  assert.deepEqual(texts(),['How many cups?'],'a chat with nothing else keeps its message and shows why');
});

test('a refused rewind changes nothing, and the next try works',async () => {
  let fails = true;
  const {chat,asked,texts} = await open(({cursorId}, say) => {
    if (fails) throw new Error('The place is gone');
    say('from_agent',rewound(cursorId));
  });
  const before = texts(),[,turn] = chat.conversation.turns;
  await assert.rejects(chat.edit(turn,'And cups?'),/The place is gone/);
  assert.deepEqual(texts(),before);
  assert.ok(!asksOf(asked).includes('session/prompt'));
  fails = false;
  await chat.edit(turn,'And cups?');
  await settled();
  assert.deepEqual(texts(),['How many mugs?','Twelve.','And cups?']);
});

test('a message without a place cannot change, and the reason says why',async () => {
  const {chat} = await open(),{turns,cursors} = chat.conversation;
  assert.match(chat.editPlace(turns[2]).problem,/cannot go back/);
  cursors.take({cursorId:'c2',capabilities:null});
  assert.match(chat.editPlace(turns[1]).problem,/cannot go back/);
  assert.match(chat.editPlace({...turns[1],messageId:undefined}).problem,/when the agent has/);
});

test('a rewind during the work ends it',async () => {
  const {chat,say,texts} = await open();
  say('from_agent',{method:'session/update',params:{update:{sessionUpdate:'state_update',state:'running'}}});
  assert.ok(chat.conversation.isBusy());
  say('from_agent',rewound('c2'));
  assert.ok(!chat.conversation.isBusy());
  assert.deepEqual(texts(),['How many mugs?','Twelve.']);
  assert.equal(chat.conversation.turns[0].notice,undefined);
});

test('a file that the agent told again goes back as its line',async () => {
  const createPictures = load('real/pictures'),pictures = createPictures({assets:new Map(),save() {}});
  const path = '/home/ada/.local/state/circus/attachments/1/plan.mp4';
  assert.deepEqual(await pictures.toContent(`Look\n\n![plan.mp4](<${path}>)`),[text(`Look\n\n<attached-file path="${path}" type="video/mp4"/>`)]);
});
