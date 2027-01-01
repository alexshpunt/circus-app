// How long a working agent is silent. Run: node --test checks/silence.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';

const createConversation = load('real/conversation');
const {agentOf,shown,word,doing} = load('agents/state');

const START = Date.parse('2026-01-01T10:00:00Z');
const text = value => [{type:'text',text:value}];
const resume = {id:'r1',method:'session/resume',params:{replayFrom:{type:'start'}}};

/** A chat whose clock the test moves: after(seconds) moves it, and look() tells what the user sees. */
function chat() {
  const conversation = createConversation({folder:'/work/app',toClock:at => at});
  let now = START;
  const line = (direction, message) => conversation.take({time:new Date(now).toISOString(),direction,message});
  const one = {
    conversation,line,
    after(seconds) {
      now += 1000 * seconds;
      return one;
    },
    update:(sessionUpdate, fields) => line('from_agent',{method:'session/update',params:{update:{sessionUpdate,...fields}}}),
    look(isAway) {
      conversation.markQuiet(now,isAway);
      const agent = agentOf(conversation.turns.at(-1),{running:conversation.isBusy(),step:'At work'}),state = shown(agent);
      return [state,word(state,agent.quiet),agent.state === 'working' ? doing(agent) : ''];
    }
  };
  line('to_agent',{id:'p1',method:'session/prompt',params:{prompt:text('Work')}});
  one.update('state_update',{state:'running'});
  one.update('user_message',{messageId:'u1',content:text('Work')});
  return one;
}
const WORKS = ['working','','At work'],WAITS = ['waiting','','At work'];
const silent = minutes => ['frozen',`Silent ${minutes} min`,`No response from the model for ${minutes} min`];
const command = (toolCallId, line, more) => ({toolCallId,name:'bash',kind:'execute',status:'in_progress',rawInput:{command:line},...more});

test('a model without an answer is silent after three minutes, and its first news ends that',() => {
  const {after,look,update,conversation} = chat();
  assert.deepEqual(after(179).look(),WORKS);
  assert.deepEqual(after(1).look(),silent(3));
  assert.equal(conversation.markQuiet(START + 200_000),false,'the state changes once in a minute');
  assert.deepEqual(after(300).look(),silent(8));
  update('agent_thought_chunk',{messageId:'t1',content:text('Hm')[0]});
  assert.deepEqual(look(),WORKS);
  assert.deepEqual(after(180).look(),silent(3));
  update('state_update',{state:'idle',stopReason:'end_turn'});
  assert.deepEqual(look(),['','','']);
});

test('a running command shows its name and its time without output',() => {
  const {after,look,update} = chat();
  update('tool_call_update',command('c1','npm test\nnpm run lint'));
  assert.deepEqual(after(59).look(),WORKS);
  assert.deepEqual(after(61).look(),['working','','Running npm test · 2 min, no output for 2 min']);
  update('terminal_output_chunk',{terminalId:'c1',data:btoa('ok\n')});
  assert.deepEqual(look(),WORKS);
  assert.deepEqual(after(240).look(),['frozen','Silent 4 min','Running npm test · 6 min, no output for 4 min']);
  update('tool_call_update',{toolCallId:'c1',status:'completed'});
  assert.deepEqual(after(180).look(),silent(3),'the model has the result');

  update('tool_call_update',command('c2','x'.repeat(200)));
  assert.match(after(60).look()[2],/^Running x{60}… · 1 min/);
});

test('a script shows its running call, and a call that the model still writes is not running',() => {
  const {after,look,update} = chat();
  update('tool_call_update',{toolCallId:'s1',name:'codemode',status:'in_progress',rawInput:{code:'run()'}});
  assert.equal(after(60).look()[2],'Running a script · 1 min, no output for 1 min');
  update('tool_call_update',command('c1','make',{_meta:{'app.circus/parentToolCallId':'s1'}}));
  assert.equal(after(60).look()[2],'Running make · 1 min, no output for 1 min');
  update('tool_call_update',{toolCallId:'s1',status:'completed'});

  update('tool_call_update',{toolCallId:'w1',name:'bash',kind:'execute',status:'pending'});
  update('tool_call_update',{toolCallId:'w1',_meta:{'app.circus/inputChunk':'{"comm'}});
  assert.deepEqual(after(120).look(),WORKS);
  assert.deepEqual(after(60).look(),silent(3));
});

test('what extensions, the host and terminals in the background tell is no news of the agent',() => {
  const {after,look,update,line} = chat();
  const background = [{type:'terminal',terminalId:'server'}],tells = [
    () => line('from_agent',{method:'_app.circus/status',params:{key:'ci',text:'CI runs'}}),
    () => update('agent_message',{messageId:'x1',content:text('Saved'),_meta:{'app.circus/customType':'notes'}}),
    () => update('notice',{severity:'info',title:'A tip'}),
    () => update('session_info_update',{title:'Work'}),
    () => update('usage_update',{used:1,size:2}),
    () => update('state_update',{state:'running',background}),
    () => update('terminal_output_chunk',{terminalId:'server',data:btoa('GET /\n')}),
    () => update('terminal_update',{terminalId:'old',_meta:{'app.circus/background':{name:'old'}}}),
    () => update('agent_message',{messageId:'a0',_meta:{'app.circus/workLine':'Read the files'}})
  ];
  for (const tell of tells) {
    after(20);
    tell();
  }
  assert.deepEqual(look(),silent(3));
});

test('a tool in the background is no news of the agent and not the call that runs now',() => {
  const {after,look,update} = chat();
  update('tool_call_update',command('c1','npm run watch'));
  update('state_update',{state:'running',background:[{type:'tool_call',toolCallId:'c1'}]});
  after(90);
  update('tool_call_content_chunk',{toolCallId:'c1',content:{type:'content',content:text('Built')[0]}});
  update('terminal_output_chunk',{terminalId:'c1',data:btoa('Built\n')});
  assert.deepEqual(after(89).look(),WORKS);
  assert.deepEqual(after(1).look(),silent(3));
});

test('a wait that the agent told is not silence',() => {
  const retry = chat();
  retry.update('notice',{severity:'warning',title:'Trying again in 600 s, 1 of 3'});
  assert.deepEqual(retry.after(779).look(),WORKS);
  assert.deepEqual(retry.after(1).look(),silent(3),'the pause is over');

  const sleep = chat();
  sleep.update('tool_call_update',command('c1','sleep 10m && make'));
  assert.deepEqual(sleep.after(599).look(),WAITS);
  assert.deepEqual(sleep.after(1).look(),WORKS,'the pause is over, and make runs');
  assert.deepEqual(sleep.after(180).look(),['frozen','Silent 3 min','Running sleep 10m && make · 13 min, no output for 3 min']);

  const helper = chat();
  helper.update('tool_call_update',{toolCallId:'c1',name:'wait_agent',status:'in_progress',rawInput:{}});
  assert.deepEqual(helper.after(3600).look(),WAITS);
  helper.update('tool_call_update',{toolCallId:'c1',status:'completed'});
  assert.deepEqual(helper.look(),WORKS);

  const compaction = chat();
  compaction.update('compaction_update',{compactionId:'k1',status:'in_progress'});
  assert.deepEqual(compaction.after(600).look(),WORKS);

  const question = chat();
  question.line('from_agent',{id:8,method:'elicitation/create',params:{message:'Go?',mode:'form',requestedSchema:{type:'object',properties:{answer:{type:'boolean'}}}}});
  assert.equal(question.after(600).look()[0],'needs');
  question.line('to_agent',{id:8,result:{action:'accept',content:{answer:true}}});
  assert.deepEqual(question.after(179).look(),WORKS,'the silence begins with the answer');
  assert.deepEqual(question.after(1).look(),silent(3));

  question.line('from_agent',{id:9,method:'elicitation/create',params:{message:'Sure?',mode:'form',requestedSchema:{type:'object',properties:{answer:{type:'boolean'}}}}});
  question.after(600).line('from_agent',{method:'$/cancel_request',params:{requestId:9}});
  assert.deepEqual(question.look(),WORKS,'it begins again when the agent takes its question back');
});

test('a message of the user does not end the silence, and new work begins without it',() => {
  const {after,look,update,line} = chat();
  after(240);
  line('to_agent',{id:'p2',method:'session/prompt',params:{prompt:text('Hello?')}});
  assert.deepEqual(look(),silent(4));
  assert.deepEqual(look(true),WORKS,'nobody hears the agent now');
  update('state_update',{state:'idle',stopReason:'end_turn'});
  // The end of a terminal in the background wakes the agent.
  after(3600);
  update('state_update',{state:'running'});
  assert.deepEqual(look(),WORKS);
});

test('the silence goes on after the agent told the conversation again',() => {
  const {after,look,update,line} = chat();
  update('tool_call_update',command('c1','make'));
  after(240);
  line('to_agent',resume);
  const past = seconds => ({_meta:{'app.circus/time':new Date(START + 1000 * seconds).toISOString()}});
  update('user_message',{messageId:'u1',content:text('Work'),...past(0)});
  update('tool_call_update',command('c1','make',past(0)));
  update('replay_complete',{});
  update('state_update',{state:'running'});
  line('from_agent',{id:'r1',result:{}});
  assert.deepEqual(look(),['frozen','Silent 4 min','Running make · 4 min, no output for 4 min']);
});
