// Each connection tells the whole conversation again. The window gets only the last one.
// Run: node --test checks/journal-index.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JournalIndex } from '../src/real/index.mjs';

const request = id => ({agent:'pi',direction:'to_agent',
  message:{id,method:'session/resume',params:{sessionId:'s1',replayFrom:{type:'start'}}}});
const answer = (id, end = {result:{}}) => ({agent:'pi',direction:'from_agent',message:{id,...end}});
const says = (text, sessionId = 's1') => ({agent:'pi',direction:'from_agent',
  message:{method:'session/update',params:{sessionId,update:{sessionUpdate:'agent_message',text}}}});

function readAll(lines) {
  const index = new JournalIndex();
  for (const line of lines) index.take(line);
  return index;
}

test('keeps only the last whole conversation of a session', () => {
  const last = [request('b'),says('new'),answer('b'),says('later')];
  const other = says('other','s2');
  const index = readAll([request('a'),says('old'),answer('a'),other,...last]);
  assert.deepEqual(index.history('pi','s1'),last);
  assert.deepEqual(index.history('pi','s2'),[other]);
});

test('knows the commands that the last session of an agent told',() => {
  const [fix,look] = ['skill:fix','skill:look'].map(name => ({type:'command',name}));
  const update = commands => ({agent:'pi',direction:'from_agent',
    message:{method:'session/update',params:{sessionId:'s1',update:{sessionUpdate:'available_commands_update',availableCommands:commands}}}});
  const index = readAll([answer('a',{result:{sessionId:'s1',availableCommands:[fix]}})]);
  const before = index.facts('pi');
  assert.deepEqual(before.commands,[fix]);
  // The same ones again and an agent that still loads are no news.
  for (const commands of [[fix],[]]) index.take(update(commands));
  assert.equal(index.facts('pi'),before);
  index.take(update([fix,look]));
  assert.deepEqual(index.facts('pi').commands,[fix,look]);
});

test('keeps the older lines until the agent told all, and after a failure', () => {
  const lines = [request('a'),says('old'),answer('a'),request('b'),says('half')];
  assert.deepEqual(readAll(lines).history('pi','s1'),lines);
  const failed = [...lines,answer('b',{error:{message:'No'}})];
  assert.deepEqual(readAll(failed).history('pi','s1'),failed);
});

test('knows whether the sessions of an agent hear recordings',() => {
  const AUDIO = 'app.circus/audio',index = new JournalIndex();
  assert.equal(index.facts('pi').audio,false);
  index.take(answer('i',{result:{capabilities:{session:{prompt:{audio:{}}}}}}));
  assert.equal(index.facts('pi').audio,true);
  index.take(answer('n',{result:{sessionId:'s1',_meta:{[AUDIO]:false}}}));
  const before = index.facts('pi');
  assert.equal(before.audio,false);
  const update = audio => ({agent:'pi',direction:'from_agent',
    message:{method:'session/update',params:{sessionId:'s1',update:{sessionUpdate:'session_info_update',_meta:{[AUDIO]:audio}}}}});
  index.take(update(false));
  assert.equal(index.facts('pi'),before,'the same is no news');
  index.take(update(true));
  assert.equal(index.facts('pi').audio,true);
});
