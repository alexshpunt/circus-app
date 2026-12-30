// Tool calls and subagents that run on in the background, next to the terminals. Those are in
// checks/real-conversation.test.mjs. Run: node --test checks/real-background.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { chat,text } from './lib/told-chat.mjs';

const calls = (...ids) => ids.map(toolCallId => ({type:'tool_call',toolCallId}));
const says = value => [{type:'content',content:text(value)}];
const listOf = conversation => conversation.terminals().map(({id,kind,name,command,isRunning,canStop,outcome}) => [id,kind,name || command,isRunning,canStop,outcome]);

function started(more = {}) {
  const told = chat({toClock:at => at});
  told.prompt('p1','Watch it');
  told.update('tool_call_update',{toolCallId:'c1',name:'watch',title:'Watch the build',kind:'other',status:'in_progress',content:says('one'),...more});
  told.update('state_update',{state:'running',background:calls('c1')});
  return told;
}

test('a tool call in the background stands in the list until it ends',() => {
  const {conversation,update} = started({capabilities:{cancel:{}}});
  assert.deepEqual(listOf(conversation),[['c1','call','Watch the build',true,true,undefined]]);
  update('state_update',{state:'idle',stopReason:'end_turn',background:calls('c1')});
  const [step] = conversation.turns[0].tools;
  assert.deepEqual([step.live,step.cancelled,conversation.turns[0].working],[false,undefined,false],'the turn does not wait for it');
  assert.equal(conversation.terminals()[0].isRunning,true);

  update('tool_call_update',{toolCallId:'c1',status:'cancelled'});
  update('state_update',{state:'idle',background:[]});
  assert.deepEqual(listOf(conversation),[['c1','call','Watch the build',false,false,'stopped']]);
  assert.equal(step.cancelled,true);
});

test('a stop of the turn leaves the call in the background as it is',() => {
  const {conversation,update,page} = started();
  page({method:'session/cancel',params:{}});
  update('state_update',{state:'idle',stopReason:'cancelled',background:calls('c1')});
  assert.equal(conversation.turns[0].tools[0].cancelled,undefined);
  update('tool_call_update',{toolCallId:'c1',status:'failed'});
  update('state_update',{state:'idle',background:[]});
  assert.deepEqual(listOf(conversation),[['c1','call','Watch the build',false,false,'failed']]);
});

test('a call that goes on in the foreground leaves the list',() => {
  const {conversation,update} = started();
  update('state_update',{state:'running',background:[]});
  assert.deepEqual(conversation.terminals(),[]);
  update('state_update',{state:'idle',background:[]});
  assert.deepEqual(conversation.terminals(),[]);
});

test('the result of a call shows while it grows',() => {
  const {conversation,update} = started();
  const seen = [],line = conversation.attachTo('c1',{clear() { seen.length = 0; },show(bytes) { seen.push(new TextDecoder().decode(bytes)); }});
  update('tool_call_content_chunk',{toolCallId:'c1',content:says('two')[0]});
  assert.deepEqual(seen,['one','\r\ntwo']);
  update('tool_call_update',{toolCallId:'c1',content:says('done')});
  assert.deepEqual(seen,['done']);
  assert.equal(conversation.outputOf('c1'),'done');
  line.close();
});

test('a command that is a call and a terminal stands in the list once',() => {
  const {conversation,update} = started({title:'npm run dev',kind:'execute',rawInput:{command:'npm run dev'},content:[]});
  update('terminal_output_chunk',{terminalId:'c1',data:btoa('ready')});
  assert.deepEqual(listOf(conversation),[['c1','call','npm run dev',true,false,undefined]]);
  assert.equal(conversation.outputOf('c1'),'ready');
  update('state_update',{state:'running',background:[...calls('c1'),{type:'terminal',terminalId:'c1'}]});
  assert.deepEqual(listOf(conversation),[['c1',undefined,'npm run dev',true,false,undefined]]);
});

test('a subagent stands in the list while it works in the background',() => {
  const {conversation,update} = chat({toClock:at => at});
  const list = [{type:'subagent',sessionId:'s2'},{type:'robot',robotId:'r'}];
  update('subagent_update',{sessionId:'s2',title:'Reviewer',description:'Reads the diff',capabilities:{cancel:{}}});
  assert.deepEqual(conversation.terminals(),[]);
  update('state_update',{state:'idle',background:list});
  assert.deepEqual(listOf(conversation),[['s2','subagent','Reviewer',true,true,undefined]]);
  update('subagent_update',{sessionId:'s2',title:'Second reviewer',capabilities:null});
  assert.deepEqual(listOf(conversation),[['s2','subagent','Second reviewer',true,false,undefined]]);
  assert.equal(conversation.outputOf('s2'),'Reads the diff');
  update('state_update',{state:'idle',background:[]});
  assert.deepEqual(conversation.terminals(),[]);
});

test('what began or ended at the same time keeps its order each time that the list is read',() => {
  // The clock of the chat has parts of a millisecond and the time of the journal has none, so two readings differ by less than one.
  let readings = 0;
  const {conversation} = chat({toClock:at => at - readings++ % 10 / 10});
  const update = (sessionUpdate, fields) => conversation.take({time:'2026-01-01T10:00:00.000Z',direction:'from_agent',message:{method:'session/update',params:{update:{sessionUpdate,...fields}}}});
  const orders = () => [...new Set(Array.from({length:30},() => conversation.terminals().map(({id}) => id).join()))];
  for (const toolCallId of ['c1','c2']) update('tool_call_update',{toolCallId,title:toolCallId,kind:'other',status:'in_progress'});
  update('subagent_update',{sessionId:'s1',title:'Reviewer'});
  update('state_update',{state:'running',background:[...calls('c1','c2'),{type:'subagent',sessionId:'s1'}]});
  assert.deepEqual(orders(),['c1,c2,s1']);
  for (const toolCallId of ['c1','c2']) update('tool_call_update',{toolCallId,status:'completed'});
  assert.deepEqual(orders(),['s1,c1,c2']);
});
