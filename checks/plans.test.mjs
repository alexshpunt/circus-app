// The plans of an agent, from its messages to what the chat has. Run: node --test checks/plans.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { chat,text } from './lib/told-chat.mjs';

const steps = (...states) => states.map((status,i) => ({content:`Step ${i + 1}`,priority:'medium',status}));
const items = (planId, ...states) => ({plan:{type:'items',planId,entries:steps(...states)}});
const markdown = (planId, content) => ({plan:{type:'markdown',planId,content}});
const resume = {id:'r1',method:'session/resume',params:{sessionId:'s1',cwd:'/work/app',replayFrom:{type:'start'}}};
const shown = ({plans}) => plans.list().map(({planId,entries,content}) => [planId,content ?? entries.map(({status}) => status[0]).join('')]);

function working() {
  const told = chat();
  told.prompt('p1','Fix the composer');
  told.update('state_update',{state:'running'});
  told.update('user_message',{messageId:'u1',content:[text('Fix the composer')]});
  return told;
}
// The host gives the messages at the end of a replay, and other updates as they come.
function replay({page,agent,update}, ...plans) {
  page(resume);
  for (const plan of plans) update('plan_update',plan);
  update('user_message',{messageId:'u1',content:[text('Fix the composer')]});
  update('agent_message',{messageId:'a1',content:[text('Done.')]});
  update('replay_complete',{});
  agent({id:'r1',result:{}});
}

test('a message replaces its whole plan, and the others stay in their order',() => {
  const {conversation,update} = working();
  update('plan_update',items('a','in_progress','pending'));
  update('plan_update',markdown('b','# Migration'));
  update('plan_update',items('a','completed','in_progress','pending'));
  assert.deepEqual(shown(conversation),[['a','cip'],['b','# Migration']]);
  update('plan_update',markdown('a','As a text'));
  assert.deepEqual(shown(conversation),[['a','As a text'],['b','# Migration']]);
  update('plan_removed',{planId:'unknown'});
  update('plan_removed',{planId:'a'});
  update('plan_update',items('b'));
  assert.deepEqual(shown(conversation),[]);
});

test('a finished plan stays after the work and goes with the next message',() => {
  const {conversation,update,prompt} = working();
  update('plan_update',items('a','completed','cancelled'));
  update('plan_update',items('b','completed','pending'));
  update('state_update',{state:'idle',stopReason:'end_turn'});
  assert.deepEqual(shown(conversation),[['a','cc'],['b','cp']]);
  prompt('p2','And now the header');
  assert.deepEqual(shown(conversation),[['b','cp']]);
});

test('a replay tells the plans again, also a finished one',() => {
  const told = chat();
  replay(told,items('a','completed','in_progress'),items('b','completed'));
  assert.deepEqual(shown(told.conversation),[['a','ci'],['b','c']]);
});

test('a replay without plans keeps those that the chat has',() => {
  const told = working();
  told.update('plan_update',items('a','completed','in_progress'));
  replay(told);
  assert.deepEqual(shown(told.conversation),[['a','ci']]);
  replay(told,items('a','completed','completed'));
  assert.deepEqual(shown(told.conversation),[['a','cc']]);
});

test('a reload reads the plans from the journal',() => {
  const line = (message, direction = 'from_agent') => ({time:'2026-01-01T10:00:00.000Z',direction,message});
  const update = (sessionUpdate, fields) => line({method:'session/update',params:{update:{sessionUpdate,...fields}}});
  const work = [update('user_message',{messageId:'u1',content:[text('Fix the composer')]}),update('plan_update',items('a','in_progress','pending')),
    update('plan_update',items('a','completed','in_progress'))];
  const isNew = [line({id:'n1',method:'session/new',params:{cwd:'/work/app'}},'to_agent'),line({id:'n1',result:{sessionId:'s1'}})];
  // The journal can also begin in the middle of the session.
  for (const lines of [[...isNew,...work],work]) {
    const {conversation,update} = chat();
    conversation.takePast(lines);
    assert.deepEqual(shown(conversation),[['a','ci']]);
    // The work goes on in the chat.
    update('plan_update',items('a','completed','completed'));
    assert.deepEqual(shown(conversation),[['a','cc']]);
    update('plan_removed',{planId:'a'});
    assert.deepEqual(shown(conversation),[]);
  }
});
