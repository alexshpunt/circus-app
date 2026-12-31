// What a window knows of the memory, against a stand-in for Circus Core and without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load-modules.mjs';

const createClient = load('memory/client'),createSamples = load('memory/samples');
const settle = () => new Promise(resolve => setTimeout(resolve,150));

async function start() {
  const core = createSamples(session => ({agent:'pi',session})),asked = [];
  const client = createClient({watch:core.watch,ask(request) {
    asked.push(request.path);
    return core.ask(request);
  }});
  await settle();
  return {core,client,asked};
}

test('reads all once for several changes in a row',async () => {
  const {core,client,asked} = await start();
  asked.length = 0;
  core.write(1,{summary:'One'},'Website');
  core.write(1,{summary:'Two'},'Website');
  await settle();
  assert.deepEqual(asked,['/memory','/memory/steps?limit=1000']);
  assert.equal(client.get(1).summary,'Two');
  assert.deepEqual(client.stepsOf(1).map(({what}) => what),['corrected','corrected','added']);
});
test('keeps a deleted record with its place, and brings it back',async () => {
  const {client} = await start(),before = client.get(9);
  await client.remove(before);
  assert.equal(client.records().some(({number}) => number === 9),false);
  assert.equal(client.catalogs().some(({id}) => id === before.catalog),false,'an empty catalog leaves');
  assert.deepEqual([client.get(9).is_deleted,client.catalog(before.catalog).name],[true,'Materials']);
  await client.undo(client.get(9));
  assert.equal(client.get(9).summary,before.summary);
  await client.undo(client.get(9));
  assert.equal(client.get(9).is_deleted,true,'an undo of the undo');
});
test('deletes nothing that an agent changed meanwhile',async () => {
  const {core,client} = await start(),old = client.get(1);
  core.write(1,{summary:'Newer'},'Website');
  await assert.rejects(client.remove(old),/An agent changed this record first/);
  assert.equal(client.get(1).summary,'Newer');
});
test('a change waits for its new state, also when a later read overtakes its own',async () => {
  const core = createSamples(session => ({agent:'pi',session})),waiting = [];
  let isHeld = false;
  const client = createClient({watch() {},ask(request) {
    return isHeld && request.method === 'GET' ? new Promise(resolve => waiting.push(() => resolve(core.ask(request)))) : core.ask(request);
  }});
  await settle();
  isHeld = true;
  let isDone = false;
  const removal = client.remove(client.get(9)).then(() => isDone = true);
  await settle();
  const later = client.read();
  for (const answer of waiting.splice(0,2)) answer();
  await settle();
  assert.equal(isDone,false);
  for (const answer of waiting.splice(0)) answer();
  await Promise.all([removal,later]);
  assert.equal(client.get(9).is_deleted,true);
});
test('names the place of a record whose catalog was never here',async () => {
  const now = {catalog:'k',name:'Old',is_deleted:true};
  const client = createClient({watch() {},ask:async ({path}) => ({status:200,body:path === '/memory' ? {catalogs:[],records:[]} : [{number:1,version:3,what:'deleted',by:null,now,before:null,place:{project:'p',clown:null,catalog:'Jokes'}}]})});
  await settle();
  assert.deepEqual([client.catalog('k').name,client.catalog('k').project,client.get(1).project],['Jokes','p','p']);
  assert.deepEqual(client.catalogs(),[]);
});
test('stands an old Circus Core, and keeps the records while it is away',async () => {
  const {core,client} = await start(),count = client.records().length;
  core.reads = 500;
  await client.read();
  assert.deepEqual([client.state(),client.records().length],['here',count]);
  core.reads = 404;
  await client.read();
  assert.deepEqual([client.state(),client.records().length],['old',0]);
  core.reads = 200;
  await client.read();
  assert.equal(client.state(),'here');
});
test('asks for the older steps only of a record whose first step is not here',async () => {
  const asked = [],now = {catalog:'k',name:'Long',is_deleted:false};
  const step = (number, version, before) => ({number,version,what:before ? 'corrected' : 'added',by:null,now,before});
  const latest = [...Array.from({length:999},(_, at) => step(1,2000 - at,now)),step(2,1000,null)],first = step(1,1,null);
  const client = createClient({watch() {},async ask({path}) {
    asked.push(path);
    return {status:200,body:path === '/memory' ? {catalogs:[],records:[]} : path.includes('number=') ? [...latest.slice(0,999),first] : latest};
  }});
  await settle();
  asked.length = 0;
  assert.equal(client.stepsOf(2).length,1);
  assert.deepEqual(asked,[]);
  client.stepsOf(1);
  await settle();
  assert.equal(client.stepsOf(1).at(-1).version,1);
  assert.deepEqual(asked,['/memory/steps?number=1&limit=1000']);
});
