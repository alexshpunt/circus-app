// The lines that extensions keep in the chat: what the user sees of them, and what they cost.
// Run: node --test checks/extension-lines.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';
import { openChat,user } from './lib/chat-host.mjs';
import { findLasting } from '../src/real/lasting.mjs';

const createExtensionLines = load('real/extension-lines');
const status = (key, text) => ({method:'_app.circus/status',params:{sessionId:'s1',key,text}});
const widget = (key, ...lines) => ({method:'_app.circus/widget',params:{sessionId:'s1',key,lines:lines.length ? lines : null,placement:'aboveEditor'}});
const line = message => ({time:'2026-01-01T10:00:00Z',direction:'from_agent',message,text:''});

function reader() {
  let changes = 0;
  const lines = createExtensionLines(() => {changes++});
  return {
    lines,
    tell(...messages) {for (const message of messages) assert.equal(lines.take(line(message)),true)},
    texts:() => lines.list().map(({name,text}) => [name,text]),
    changes:() => changes
  };
}

test('a line stays until its extension changes or removes it',() => {
  const {tell,texts} = reader();
  tell(status('usage','week 41%'),widget('notes','Two notes','  first'),status('ci','CI runs'));
  assert.deepEqual(texts(),[['ci','CI runs'],['notes','Two notes\n  first'],['usage','week 41%']]);
  tell(status('usage','week 42%'),status('ci',null),widget('notes'));
  assert.deepEqual(texts(),[['usage','week 42%']]);
  tell(status('usage',''));
  assert.deepEqual(texts(),[]);
});

test('the colors of a terminal and data for a program do not show',() => {
  const {tell,texts,changes} = reader();
  tell(status('usage','\x1b[38;5;2mweek\x1b[39m\n 41%'),widget('notes','\x1b]8;;https://example.com\x07Link\x1b]8;;\x07',''));
  assert.deepEqual(texts(),[['notes','Link'],['usage','week 41%']]);
  const before = changes();
  tell(status('card','{"version":1,"phase":"ready"}'),status('card','{"version":1,"phase":"over"}'),status('usage','week 41%'));
  assert.equal(changes(),before);
  tell(status('log','[INFO] ready'));
  assert.equal(texts().length,3);
});

test('the lines end with the process of the session',() => {
  for (const text of ['Exited: exit status: 1 (session s1)','Lost the connection to the keeper (session s1)']) {
    const {lines,tell,texts} = reader();
    tell(status('usage','week 41%'));
    assert.equal(lines.take({direction:'host',text}),false,'the conversation needs this line too');
    assert.deepEqual(texts(),[]);
    // The next process tells it again.
    tell(status('usage','week 41%'));
    assert.deepEqual(texts(),[['usage','week 41%']]);
  }
});

test('after a reload the chat has the lines that stand, and none that was removed',async t => {
  const {mock} = t.mock.method(console,'warn',() => {});
  const messages = [status('ci','CI runs'),status('usage','week 41%'),widget('notes','One note'),status('ci',null),status('usage','week 42%'),widget('notes')];
  for (const lines of [messages.map(line),findLasting(messages.map(line),() => true)]) {
    const {chat} = openChat({session:'s1'},{page:() => ({updates:[user('u1','Hello')]}),replay:[],past:lines});
    await chat.restore();
    assert.deepEqual(chat.extensionLines.list().map(({name,text}) => [name,text]),[['usage','week 42%']]);
  }
  assert.equal(mock.callCount(),0,'a message counts as unread');
});

// One extension removed a line that was not there about 4,000 times in a second.
test('an update that changes nothing visible costs nothing',async () => {
  const draws = [],{chat,say} = openChat({session:'s1'},{page:() => ({updates:[user('u1','Hello')]}),changed:() => draws.push('chat')});
  await chat.restore({asleep:true});
  chat.extensionLines.watch(() => draws.push('line'));
  await new Promise(resolve => setTimeout(resolve,100));
  draws.length = 0;
  for (let count = 0; count < 4000; count++) say('from_agent',status('processes',null));
  await new Promise(resolve => setTimeout(resolve,100));
  assert.deepEqual(draws,[]);
  say('from_agent',status('processes','1 process'));
  await new Promise(resolve => setTimeout(resolve,100));
  assert.deepEqual(draws,['line'],'a line draws the chat');
});
