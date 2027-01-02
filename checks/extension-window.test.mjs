// The half of an extension that a window has once: it follows the switch, meets the half in each chat and fails with it.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {setTimeout as pause} from 'node:timers/promises';
import {load} from './load-modules.mjs';

const source = readFileSync(new URL('../src/extensions/window.js',import.meta.url),'utf8');

/** Starts the window halves with one extension. Returns what the window got and the switch. */
function openWindow(script, agents = {}, fetch = async () => {}) {
  const module = {exports:{}},listeners = {},brought = [],buttons = new Set(),watchers = new Set(),marks = new Map(),calls = [],lists = new Set(),opened = [];
  let isOn = true,tell;
  new Function('module','window','console','fetch','require',source)(module,{addEventListener:(name, run) => {listeners[name] = run}},{error() {}},fetch,load);
  const halves = module.exports({
    builtIn:[{name:'notes',title:'Notes',source:'chat',window:script,instructions:['Write notes']},{name:'smile',files:{'core.ts':'Commands'}},{name:'studio',packages:{kit:{url:'https://example.com/kit.tar.gz',sha256:'12'}}},{name:'plain',files:{'skill/SKILL.md':'# Plain'}}],
    switches:{isOn:() => isOn,watch(run) {tell = run}},
    agents:{bring:extensions => brought.push(extensions),...agents},
    addButton(button) {
      buttons.add(button);
      return {update(facts) {Object.assign(button,facts)},remove:() => buttons.delete(button)};
    },
    openPage() {},
    addList(list) {
      lists.add(list);
      return {open:() => opened.push(list.title),close:() => lists.delete(list),isOpen:() => lists.has(list),update() {}};
    },
    chats:{mark(chat, activity) {if (activity) marks.set(chat,activity); else marks.delete(chat)},callUser:ids => calls.push(ids),watch(run) {
      watchers.add(run);
      return () => watchers.delete(run);
    }}
  });
  return {halves,lists,opened,brought,buttons,watchers,marks,listeners,calls,turn(on) {isOn = on;tell()}};
}
const SCRIPT = `const button = circus.addButton({name:'Notes',press() {throw new Error('No page')}});
circus.chats.watch(ids => button.update({count:ids.length}));
circus.toChats({greeting:'Hi'});`;

test('the host gets all extensions with what they have for the agents',() => {
  assert.deepEqual(openWindow(SCRIPT).brought,[[
    {name:'notes',title:'Notes',instructions:['Write notes'],packages:undefined,files:undefined},
    {name:'smile',title:undefined,instructions:undefined,packages:undefined,files:{'core.ts':'Commands'}},
    {name:'studio',title:undefined,instructions:undefined,packages:{kit:{url:'https://example.com/kit.tar.gz',sha256:'12'}},files:undefined},
    {name:'plain',title:undefined,instructions:undefined,packages:undefined,files:{'skill/SKILL.md':'# Plain'}}
  ]]);
});

test('the window half changes what the agents read, and off brings back the lines of the package',() => {
  const {brought,turn} = openWindow(`circus.instruct(['Speak']);circus.instruct(['Speak']);`),lines = () => brought.at(-1)[0].instructions;
  assert.deepEqual(lines(),['Speak']);
  assert.equal(brought.length,2,'the same lines went to the host again');
  turn(false);
  assert.deepEqual(lines(),['Write notes']);
});

test('the card of a chat shows what the extension does, until it ends or goes off',() => {
  const {marks,turn} = openWindow(`const stop = {title:'Stop',run() {circus.chats.mark('n1')}};
    for (const chat of ['n1','n2']) circus.chats.mark(chat,{word:'Speaking',stop});`);
  assert.deepEqual([...marks.keys()],['n1','n2']);
  marks.get('n1').stop.run();
  assert.deepEqual([...marks.keys()],['n2']);
  turn(false);
  assert.equal(marks.size,0);
});

test('a list goes with the switch, and an error in its rows takes the extension away',() => {
  const script = `const list = circus.addList({title:'Notes',rows() {throw new Error('No rows')},choose() {}});
    circus.addButton({name:'Notes',press:list.open});`;
  const {lists,opened,buttons,turn} = openWindow(script);
  [...buttons][0].press();
  assert.deepEqual(opened,['Notes']);
  turn(false);
  assert.equal(lists.size,0);
  turn(true);
  [...lists][0].rows();
  assert.deepEqual([lists.size,buttons.size],[0,0]);
});

test('off takes back all that the window half added, and on starts it again',() => {
  const {buttons,watchers,turn} = openWindow(SCRIPT);
  for (const run of watchers) run(['n1','n2']);
  assert.equal([...buttons][0].count,2);
  turn(false);
  assert.deepEqual([buttons.size,watchers.size],[0,0]);
  turn(true);
  assert.deepEqual([buttons.size,watchers.size],[1,1]);
});

test('a chat gets the value of the window half, also when it opens later or the extension starts again',() => {
  const {halves,turn} = openWindow(SCRIPT),got = [];
  const leave = halves.follow('notes',{run:value => got.push(value.greeting),failed:assert.fail});
  assert.deepEqual(got,['Hi']);
  turn(false);
  turn(true);
  assert.deepEqual(got,['Hi','Hi']);
  leave();
  turn(false);
  turn(true);
  assert.equal(got.length,2);
});

test('a chat stops to wait for the user when the extension goes off',() => {
  const {calls,turn} = openWindow(`circus.chats.callUser(['n1']);circus.chats.callUser(['n1','n2'])`);
  turn(false);
  assert.deepEqual(calls,[['n1'],['n1','n2'],[]]);
});

test('an error of the window half turns the extension off in each chat',() => {
  const {halves,buttons} = openWindow(SCRIPT),failures = [];
  const chat = {run() {},failed:error => failures.push(error.message)};
  halves.follow('notes',chat);
  [...buttons][0].press();
  assert.deepEqual([buttons.size,failures],[0,['No page']]);
  halves.follow('notes',chat);
  assert.deepEqual(failures,['No page','No page']);
});

test('an error in later work of the window half is found by its address',() => {
  const {listeners,buttons} = openWindow(SCRIPT);
  listeners.error({filename:'https://circus.invalid/extensions/notes/index.js',error:new Error('In the chat')});
  assert.equal(buttons.size,1);
  listeners.unhandledrejection({reason:Object.assign(new Error('Late'),{stack:'at /extension-windows/notes/index.js:3'})});
  assert.equal(buttons.size,0);
});

test('a server runs until the extension goes off, and a new address reaches the extension',async t => {
  t.mock.timers.enable({apis:['setInterval']});
  const uses = new Set(),addresses = ['http://localhost:1','http://localhost:1','http://localhost:2'],seen = [];
  const agents = {
    async openServer(name, server, words, use) {
      assert.deepEqual([name,server,words],['notes','pages',['~/notes']]);
      uses.add(use);
      return addresses.shift() ?? Promise.reject(new Error('It ended'));
    },
    async closeServer(use) {uses.delete(use)}
  };
  globalThis.seen = seen;
  const {turn} = openWindow("circus.openServer('pages',(address,error) => seen.push(address ?? error.message),['~/notes']);",agents);
  for (let i = 0; i < 4; i++) {
    await new Promise(setImmediate);
    t.mock.timers.tick(60000);
  }
  await new Promise(setImmediate);
  delete globalThis.seen;
  assert.deepEqual(seen.slice(0,3),['http://localhost:1','http://localhost:2','It ended']);
  assert.equal(uses.size,1);
  turn(false);
  assert.equal(uses.size,0);
});

test('the extension gets the address of a server only when the page can reach it',async t => {
  // WSL without mirrored networking opens a port for Windows about a second after the server listens.
  const server = createServer((request, response) => response.end()).listen(0,'127.0.0.1');
  await once(server,'listening');
  const {port} = server.address(),address = `http://localhost:${port}`,seen = [];
  server.close();
  await once(server,'close');
  t.after(() => {
    turn(false);
    delete globalThis.seen;
    server.close();
    server.closeAllConnections();
  });
  globalThis.seen = seen;
  const {turn} = openWindow("circus.openServer('pages',(address,error) => seen.push(address ?? error.message));",{openServer:async () => address,async closeServer() {}},fetch);
  await pause(300);
  assert.deepEqual(seen,[]);
  server.listen(port,'127.0.0.1');
  for (let i = 0; i < 100 && !seen.length; i++) await pause(50);
  assert.deepEqual(seen,[address]);
});

test('an extension hears of data that another window changed, until it goes off',context => {
  const kept = {};
  Object.assign(globalThis,{localStorage:{getItem:key => kept[key] ?? null,setItem(key, value) {kept[key] = value},removeItem(key) {delete kept[key]}}});
  context.after(() => {delete globalThis.localStorage});
  const {calls,turn} = openWindow(`circus.storage.set('own',1);
    circus.storage.watch(key => circus.chats.callUser([key,circus.storage.get(key)]));`),stored = load('extensions/stored');
  assert.deepEqual(kept,{'circus.extension.notes/own':'1'});
  calls.length = 0;
  stored.take('notes','["cleared","a"]',['q1']);
  stored.take('others','["cleared","a"]',['q2']);
  assert.equal(calls.length,1);
  turn(false);
  calls.length = 0;
  stored.take('notes','["cleared","a"]',undefined);
  assert.deepEqual(calls.filter(([key]) => key),[]);
});
