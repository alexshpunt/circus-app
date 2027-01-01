// The steps of History that the agent does not tell as such: a search in the history, and a change of the system prompt.
// Run: node --test checks/history-steps.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {load} from './load-modules.mjs';

const readHistorySearch = load('real/found-steps'),createPrompts = load('real/prompts');
const AT = new Date(2026,0,5,12).getTime();
const hit = (id, at, fields) => ({id,chat:{agent:'pi',session:'s1',name:'Payments',project:'Shop',gone:null},from:'step',quote:'port 5432',time:at.toISOString(),title:'Ran npm test',...fields});
const output = JSON.stringify({hits:[hit('pi/s1/a/b',new Date(2026,0,5,10,2)),hit('pi/s1/c',new Date(2025,11,12,9))],count:6,chats:4,notes:[]});
const search = (command, rest = {output,exit:0}) => readHistorySearch({kind:'run',command,...rest},AT);

test('a search tells its words, its limits and what it found',() => {
  const {kind,words,path,scope,hits} = search('cd /work && circus history search "port 5432" busy --failed --project shop --since=3d --limit 5 2>&1 | head -40');
  assert.deepEqual([kind,words[0],path,scope],['other','Searched history','port 5432 busy · failed steps · shop · since 3d','6 steps in 4 chats']);
  assert.deepEqual(hits.map(({id,chat,when}) => [id,chat,when]),[['pi/s1/a/b','Payments','10:02'],['pi/s1/c','Payments','Dec 12']]);
});
test('messages are results and no steps',() => {
  const mixed = JSON.stringify({hits:[hit('pi/s1/a',new Date(AT),{from:'user',title:null})],count:1,chats:1});
  assert.equal(search('circus history search port',{output:mixed,exit:0}).scope,'1 result in 1 chat');
});
test('other commands stay commands',() => {
  for (const command of ['circus history show pi/s1/a','circus history search port; rm -r build','circus history search port && npm test','echo circus history search port','circus history search $(cat words)\nls'])
    assert.equal(search(command),undefined,command);
});
test('a failed, empty or cut search tells it',() => {
  assert.equal(search('circus history search port',{output:'circus: no chat has this name',exit:1}).error,'circus: no chat has this name');
  assert.equal(search('circus history search port',{output:'{"hits":[],"count":0,"chats":0}',exit:0}).scope,'nothing found');
  const cut = search('circus history search port | head -c 40',{output:output.slice(0,40),exit:0});
  assert.deepEqual([cut.kind,cut.hits,cut.output],['other',undefined,output.slice(0,40)]);
});

const minute = number => new Date(AT+number*60_000).toISOString();
function start(versions) {
  const told = {versions,asked:[],drawn:0};
  const prompts = createPrompts({read:async () => ({versions:told.versions}),changed:() => {told.drawn++},async changesOf(since) {
    told.asked.push(since);
    return [{kind:'files',name:'AGENTS.md',before:'port 1',after:'port 2'},{kind:'tools',name:'history',before:null,after:'Searches'}];
  }});
  return {told,prompts};
}
const turnAt = number => ({at:AT+number*60_000,tools:[]});

test('a change stands once in the turn that had it',async () => {
  const {told,prompts} = start([{since:minute(0),changed:[]},{since:minute(5),changed:[{kind:'files',name:'AGENTS.md'}]}]);
  await prompts.load();
  const turns = [turnAt(0),turnAt(4),turnAt(9)];
  assert.deepEqual(prompts.place(turns,false),[turns[1]]);
  assert.deepEqual(prompts.place(turns,false),[]);
  const [{actions:[action]}] = turns[1].tools;
  assert.equal(action.path,'AGENTS.md, history');
  assert.deepEqual(action.prompt.map(({name,before,after,state}) => [name,before,after,state]),[['AGENTS.md','port 1','port 2',undefined],['history','','Searches','new']]);
  // The agent told its turns again.
  const again = [turnAt(0),turnAt(4),turnAt(9)];
  assert.deepEqual(prompts.place(again,false),[again[1]]);
  await prompts.load();
  assert.deepEqual([told.asked.length,told.drawn],[1,1],'the host was asked again for the same change');
});
test('a change before the loaded part waits for its turn',async () => {
  const {prompts} = start([{since:minute(1),changed:[{kind:'files',name:'AGENTS.md'}]}]);
  await prompts.load();
  const turns = [turnAt(4)];
  assert.deepEqual(prompts.place(turns,true),[]);
  assert.deepEqual(prompts.place([turnAt(0),...turns],false).length,1);
  assert.deepEqual(prompts.place([turnAt(4)],false).length,1,'nothing is before the first turn');
});
test('an older host has no versions',async () => {
  const prompts = createPrompts({read:async () => {throw new Error('Status 404')},changesOf:async () => [],changed:() => assert.fail()});
  await prompts.load();
  assert.deepEqual(prompts.place([turnAt(0)],false),[]);
});
