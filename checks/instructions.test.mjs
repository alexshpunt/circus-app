// What a window knows of the instructions, against a stand-in for Circus Core and without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load-modules.mjs';

const createClient = load('instructions/client'),createSamples = load('instructions/samples');
const settle = () => new Promise(resolve => setTimeout(resolve,150));

function start() {
  const core = createSamples(session => ({agent:'pi',session})),asked = [];
  const client = createClient({watch:core.watch,ask(request) {
    asked.push(request.path);
    return core.ask(request);
  }});
  return {core,client,asked};
}
async function startWith(place) {
  const all = start();
  all.client.now(place);
  await settle();
  return all;
}

test('a page that shows no text asks for nothing',async () => {
  const {core,asked} = start();
  core.write('Kitchen','Measure twice.');
  await settle();
  assert.deepEqual(asked,[]);
});
test('a change of an agent comes with its history',async () => {
  const {core,client} = await startWith('Kitchen');
  assert.deepEqual(client.now('Kitchen'),{version:0,text:''});
  assert.equal(client.hasText('Kitchen'),false);
  core.write('Kitchen','Measure twice.',{agent:'pi',session:'Countertop'});
  await settle();
  assert.equal(client.now('Kitchen').text,'Measure twice.');
  assert.equal(client.hasText('Kitchen'),true);
  assert.deepEqual(client.stepsOf('Kitchen').map(({by,before}) => [by.session,before]),[['Countertop','']]);
});
test('a sample chat gets only its own changes, and one without a name gets none',() => {
  const core = createSamples(session => ({agent:'pi',session})),changesOf = name => {
    const all = [];
    core.follow(name,({place}) => all.push(place));
    return all;
  };
  assert.deepEqual(changesOf('Website'),['Development']);
  assert.deepEqual(changesOf(undefined),[]);
});
test('the user changes a text, takes it back and brings it back',async () => {
  const {client} = await startWith('Development'),before = client.now('Development');
  await client.change('Development',before.version,'Use pnpm.');
  assert.equal(client.now('Development').text,'Use pnpm.');
  await client.undo('Development',client.now('Development').version);
  assert.equal(client.now('Development').text,before.text);
  await client.undo('Development',client.now('Development').version);
  assert.equal(client.now('Development').text,'Use pnpm.');
});
test('a change from an old version stores nothing and brings the new text',async () => {
  const {core,client} = await startWith('global'),{version} = client.now('global');
  core.write('global','Speak plainly.',{agent:'pi',session:'Website'});
  await assert.rejects(client.change('global',version,'Mine'),/changed meanwhile/);
  assert.equal(client.now('global').text,'Speak plainly.');
});
test('a Circus Core without these texts is old, and one that does not answer failed',async () => {
  for (const [status,state] of [[404,'old'],[500,'failed']]) {
    const client = createClient({watch() {},ask:async () => ({status,body:{error:'No'}})});
    client.now('global');
    await settle();
    assert.equal(client.state(),state);
    assert.equal(client.now('global'),undefined);
  }
});
