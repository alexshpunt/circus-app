// Circus knows each message that an agent can send, and loses none of them silently.
// Run: node --test checks/agent-message-list.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { load } from './load-modules.mjs';
import { answer,openChat,user } from './lib/chat-host.mjs';
import { namesOf,readNames } from './lib/acp-names.mjs';

const {updates,methods} = load('real/messages');
const createReader = load('real/reader');
const names = await readNames();
const isOurs = name => name.startsWith('_app.circus/');

/** The names that only one side has. */
function compare(known, list) {
  const listed = Object.keys(list).filter(name => !isOurs(name));
  return {missing:known.filter(name => !(name in list)),gone:listed.filter(name => !known.includes(name))};
}
const NOTHING = {missing:[],gone:[]};

test('the list has each message of the pinned schema and no other one',() => {
  assert.deepEqual(compare(names.updates,updates),NOTHING);
  assert.deepEqual(compare(names.methods,methods),NOTHING);
});

test('a release with another message does not agree with the list',() => {
  const kinds = [...names.updates,'mood_update'].map(name => ({properties:{sessionUpdate:{const:name}}}));
  const release = namesOf({
    $defs:{SessionUpdate:{anyOf:[...kinds,{properties:{sessionUpdate:{type:'string'}}}]}},
    'x-methods':{agent:{'session/new':{}},client:Object.fromEntries([...names.methods,'mood/ask'].map(name => [name,{}])),protocol:{}}
  });
  assert.deepEqual(compare(release.updates,updates),{missing:['mood_update'],gone:[]});
  assert.deepEqual(compare(release.methods,methods),{missing:['mood/ask'],gone:[]});
  assert.deepEqual(compare(names.updates.slice(1),updates).gone,[names.updates[0]]);
});

test('each message has a handler, a task or a reason',() => {
  for (const [name,{handler,task,reason}] of Object.entries({...updates,...methods})) {
    assert.ok(handler || task || reason,name);
    if (task) assert.match(task,/^LPT-\d+$/,name);
  }
});

/** The log while the work runs. */
function logOf(t, work) {
  const {mock} = t.mock.method(console,'warn',() => {});
  work();
  const lines = mock.calls.map(({arguments:[line]}) => line);
  mock.restore();
  return lines;
}
const time = '2026-01-01T10:00:00Z';
const update = (sessionUpdate, fields) => ({method:'session/update',params:{sessionId:'s1',update:{sessionUpdate,...fields}}});

test('the list names the reader for exactly the messages that it reads',t => {
  const messages = {
    ...Object.fromEntries(Object.keys(methods).filter(name => name !== 'session/update').map(name => [name,{method:name,params:{sessionId:'s1'}}])),
    ...Object.fromEntries(Object.keys(updates).map(name => [name,update(name)]))
  };
  const unread = Object.keys(messages).filter(name => logOf(t,() => {
    // A handler can fail here, because the message has no content.
    try { createReader().take({time,direction:'from_agent',message:messages[name]}); } catch {}
  }).length);
  const listed = Object.entries({...methods,...updates}).filter(([,{handler}]) => handler !== 'real/reader').map(([name]) => name);
  assert.deepEqual(unread.sort(),listed.sort());
});

test('another module that reads a message has its name',() => {
  const files = JSON.parse(readFileSync(new URL('../src/editor/vendor/agent-modules.json',import.meta.url),'utf8'));
  for (const [name,{handler}] of Object.entries({...updates,...methods})) {
    if (!handler || handler === 'real/reader') continue;
    const source = files[handler].map(file => readFileSync(new URL('../src/editor/vendor/' + file,import.meta.url),'utf8')).join('');
    assert.ok(source.includes(`'${name}'`),`${handler} does not read ${name}`);
  }
});

test('an unknown message leaves one line in the log and the chat goes on',async t => {
  const {chat,say,texts} = openChat({session:'s1'},{page:() => ({updates:[user('u1','Are you there?')]})});
  await chat.restore({asleep:true});
  const {mock} = t.mock.method(console,'warn',() => {});
  for (let count = 0; count < 3; count++) {
    say('from_agent',update('mood_update',{mood:'good'}));
    say('from_agent',{method:'_vendor/mood',params:{sessionId:'s1'}});
  }
  say('from_agent',{method:'session/update',params:{sessionId:'s1',update:answer('a1','Still here.')}});
  const lines = mock.calls.map(({arguments:[line]}) => line);
  assert.equal(lines.length,2);
  assert.match(lines[0],/mood_update/);
  assert.match(lines[1],/_vendor\/mood/);
  assert.deepEqual(texts(),['Are you there?','Still here.']);
});
