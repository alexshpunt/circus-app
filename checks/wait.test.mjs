// What an agent waits for, in the words of its tooltip. Run: node --test checks/wait.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';

const waitOf = load('real/wait');
const {agentOf,shown,fact,mostUrgent} = load('agents/state');
const {isPause} = load('real/silence');

const turn = {at:1000,started:1000};
const wait = (time, reason = 'The CI of the release') => ({time,data:{event:'wait',reason}});
const event = (time, name) => ({time,data:{event:name,programs:[]}});
const program = more => ({name:'',command:'npm test\nnpm run lint',isRunning:true,began:2000,...more});
const look = (entries, programs = []) => waitOf({turn,entries,programs});

test('a told wait holds until the agent hears of the user again or tells something else',() => {
  assert.equal(look([wait(2000)]),'Waits: The CI of the release');
  assert.equal(look([wait(2000),event(2100,'rested')]),'Waits: The CI of the release');
  assert.equal(look([wait(2000),event(2050,'talk'),event(2100,'rested')]),'Waits: The CI of the release');
  for (const name of ['set','done','asked']) assert.equal(look([wait(2000),event(2100,name)]),undefined,name);
  assert.equal(look([wait(2000),event(2100,'rested'),event(2200,'rested')]),undefined,'it went on and stopped again');
  assert.equal(look([wait(500)]),undefined,'the user wrote after it');
  assert.equal(look([wait(2000,'x'.repeat(200))]).length,'Waits: …'.length + 80);
});

test('a program of the last turn counts while it runs',() => {
  assert.equal(look([],[program()]),'Waits for npm test');
  assert.equal(look([],[program({name:'Tests'})]),'Waits for Tests');
  assert.equal(look([],[program({command:''})]),'Waits for a program');
  assert.equal(look([],[program(),program()]),'Waits for 2 programs');
  assert.equal(look([],[program({isRunning:false}),program({began:500})]),undefined,'one ended, and the other can be a server');
  assert.equal(waitOf({turn:undefined,entries:[wait(2000)],programs:[]}),undefined);
});

test('an agent that stopped shows its wait, unless it is done, asleep or stopped by the user',() => {
  const agent = agentOf({...turn},{running:false,wait:'Waits for npm test'});
  assert.equal(shown(agent),'waiting');
  assert.equal(fact(agent),'Waits for npm test');
  assert.equal(shown(agent,{unread:true}),'done');
  assert.equal(shown(agent,{awake:false}),'');
  assert.equal(shown(agentOf({...turn,notice:'Stopped.'},{running:false,wait:'Waits for npm test'})),'');
  assert.equal(mostUrgent(['waiting','working']),'working');
});

test('only a pause of some seconds in the work is a wait',() => {
  assert.equal(isPause({at:0,wait:60000},1000),true);
  assert.equal(isPause({at:0,wait:60000},60000),false);
  assert.equal(isPause({at:0,wait:2000},1000),false);
  assert.equal(isPause({at:0,wait:Infinity},1e9),true);
  assert.equal(isPause(undefined,0),false);
  assert.equal(shown({state:'working',pauses:true}),'waiting');
  assert.equal(shown({state:'working',pauses:true,quiet:{kind:'command',silent:400}}),'frozen');
});
