// The notices of an agent in its chat. Run: node --test checks/notices.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {load} from './load-modules.mjs';

const createConversation = load('real/conversation');
const {wordsOf,retryStep,countdown} = load('notice/words');
const {agentOf,fact} = load('agents/state');

const START = Date.parse('2026-01-01T10:00:00Z');
const OVERLOADED = '529 {"type":"error","error":{"type":"overloaded_error","message":"The model is overloaded. Try again later."}}';
const text = value => [{type:'text',text:value}];
const resume = {id:'r1',method:'session/resume',params:{replayFrom:{type:'start'}}};
const TIME = 'app.circus/time';

/** A chat whose clock the test moves with after(seconds). */
function chat({works = true} = {}) {
  const conversation = createConversation({folder:'/work/app',toClock:at => at});
  let now = START;
  const line = (direction, message) => conversation.take({time:new Date(now).toISOString(),direction,message});
  const one = {
    conversation,line,
    now:() => now,
    after(seconds) { now += 1000 * seconds; return one; },
    update(sessionUpdate, fields) { line('from_agent',{method:'session/update',params:{update:{sessionUpdate,...fields}}}); return one; },
    notice:(severity, title, description) => one.update('notice',{severity,title,description}),
    retry:(pause, number, reason = OVERLOADED) => one.notice('warning',`Trying again in ${pause} s, ${number} of 3`,reason),
    idle:(stopReason, message) => one.update('state_update',{state:'idle',stopReason,...(message && {error:{code:1,message}})}),
    notices:() => conversation.turns.flatMap(({notices = []}) => notices),
    rows:() => one.notices().map(wordsOf).map(({name,lead,reason,fact,tone}) => [name,tone,[lead,reason,fact].filter(Boolean).join(' · ')]),
    ask(id, words) {
      line('to_agent',{id:'p' + id,method:'session/prompt',params:{prompt:text(words)}});
      return one.update('state_update',{state:'running'}).update('user_message',{messageId:id,content:text(words)});
    }
  };
  return works ? one.ask('u1','Work') : one;
}
/** The agent tells the conversation again. steps(told): more of it, where told(seconds, update) gives a time after START. */
function replay(one, steps = () => {}) {
  const told = (seconds, {sessionUpdate,...fields}) => one.update(sessionUpdate,{...fields,_meta:{[TIME]:new Date(START + 1000 * seconds).toISOString()}});
  one.line('to_agent',resume);
  told(0,{sessionUpdate:'user_message',messageId:'u1',content:text('Work')});
  steps(told);
  one.update('replay_complete').idle('end_turn').line('from_agent',{id:'r1',result:{}});
}

test('tries after one failure are one notice, and an answer of the model ends them',() => {
  const one = chat().retry(4,1);
  const [notice] = one.notices(),step = () => retryStep(one.conversation.turns[0].notices,one.now());
  assert.deepEqual(one.rows(),[['Trying again','warned','The model is overloaded · try 1 of 3']]);
  assert.equal(step(),'Waits for the model · tries again in 4 s');
  one.after(3);
  assert.equal(countdown(notice,one.now()),'in 1 s');
  one.after(1);
  assert.equal(step(),'Trying again');

  one.retry(8,2,'fetch failed');
  assert.deepEqual(one.rows(),[['Trying again','warned','No connection to the model · try 2 of 3']]);
  assert.equal(countdown(notice,one.now()),'in 8 s');
  assert.equal(countdown(notice,one.now() - 5),'in 8 s','never more than the pause, also when the clock of the chat stands back');
  assert.deepEqual(notice.retry.tries.map(({attempt}) => attempt),[1,2]);

  // News that is not from the model does not end the wait.
  one.after(9).update('agent_message',{messageId:'x1',content:text('Saved'),_meta:{'app.circus/customType':'notes'}});
  assert.equal(notice.retry.state,'waits');
  one.update('agent_message_chunk',{messageId:'a1',content:text('Hello')[0]});
  assert.deepEqual(one.rows(),[['Tried again','note','No connection to the model · answered on try 2 of 3']]);
  assert.deepEqual([notice.durationMs,step()],[13_000,undefined]);

  one.after(60).retry(2,1);
  assert.equal(one.notices().length,2,'a new failure has a row of its own');
});

test('the row says when the agent stops trying, and the failure follows',() => {
  const one = chat().retry(2,1).after(2).retry(4,2).after(4).retry(8,3).after(8);
  one.notice('error','Pi stopped trying again',OVERLOADED).idle('error',OVERLOADED);
  assert.deepEqual(one.rows(),[['Stopped trying','failed','The model is overloaded · 3 tries']]);
  const agent = agentOf(one.conversation.turns[0]);
  assert.deepEqual([agent.state,agent.fault,agent.why],['failed','The model did not answer','529 overloaded_error: The model is overloaded. Try again later.']);
  assert.equal(fact(agent),'The model did not answer: 529 overloaded_error: The model is overloaded. Try again later.');

  // Not every agent tells that it stops. A stop of the user is no failure.
  const silent = chat().notice('warning','Trying again, attempt 1','Too many requests').idle('error','Too many requests');
  assert.deepEqual(silent.rows(),[['Stopped trying','failed','The rate limit is reached · 1 try']]);
  const stopped = chat().retry(2,1);
  stopped.line('to_agent',{method:'session/cancel',params:{}});
  assert.equal(stopped.idle('cancelled').rows()[0][1],'warned');
});

test('the same notice is one row with a count',() => {
  const one = chat(),fail = () => one.after(1).notice('error','Extension failed: /home/ada/shop-notes/src/index.ts','No open tab.');
  for (let count = 0; count < 30; count++) fail();
  one.notice('warning','Disk is almost full').notice('info','Compacted session trimmed: 4 MB → 3 MB');
  assert.deepEqual(one.rows(),[['Extension failed','failed','shop-notes · No open tab.'],['Warning','warned','Disk is almost full'],
    ['Note','note','Compacted session trimmed: 4 MB → 3 MB']]);
  assert.deepEqual(one.notices().map(({count}) => count),[30,1,1]);
  const [{at,last}] = one.notices();
  assert.deepEqual([at - START,last - START],[1000,30_000]);
  // Each turn tells its own.
  one.idle('end_turn').ask('u2','More');
  fail();
  assert.equal(one.conversation.turns[1].notices[0].count,1);
});

test('a notice before the first message does not start any work',() => {
  const one = chat({works:false}).notice('error','Extension failed: /home/ada/notes.ts','No key');
  assert.deepEqual([one.conversation.isBusy(),one.conversation.turns.length,one.rows()[0][2]],[false,1,'notes · No key']);
  one.ask('u1','Work');
  assert.deepEqual(one.conversation.turns.map(({user,working}) => [user,working]),[['',false],['Work',true]]);
});

test('a notice stays in its turn when the agent tells the conversation again',() => {
  const one = chat().after(5).notice('warning','Disk is almost full').after(5).idle('end_turn');
  one.ask('u2','More').after(5).notice('error','Extension failed: /home/ada/notes.ts','No key').idle('end_turn').after(60);
  const more = told => {
    told(6,{sessionUpdate:'agent_message',messageId:'a1',content:text('Done')});
    told(10,{sessionUpdate:'user_message',messageId:'u2',content:text('More')});
  };
  const inTurns = () => one.conversation.turns.map(({user,notices = []}) => [user,notices.map(({title}) => title.split(':')[0])]);
  const both = [['Work',['Disk is almost full']],['More',['Extension failed']]];
  replay(one,more);
  assert.deepEqual(inTurns(),both);
  replay(one,more);
  assert.deepEqual(inTurns(),both,'a second replay adds nothing');
});

test('a notice comes back after a reload of the page from the lines of the host',() => {
  // The host tells it with its time, and a line without a time is new.
  const one = chat({works:false});
  replay(one,told => {
    told(5,{sessionUpdate:'notice',severity:'warning',title:'Disk is almost full'});
    one.after(100).notice('info','The session is open');
    told(10,{sessionUpdate:'user_message',messageId:'u2',content:text('More')});
  });
  assert.deepEqual(one.conversation.turns.map(({notices}) => notices.map(({title,at}) => [title,(at - START) / 1000])),
    [[['Disk is almost full',5]],[['The session is open',100]]]);

  // The lines after the replay are in the journal.
  const page = createConversation({folder:'/work/app',toClock:at => at}),at = seconds => new Date(START + 1000 * seconds).toISOString();
  const from = (seconds, update) => ({time:at(seconds),direction:'from_agent',message:{method:'session/update',params:{update}}});
  page.takePast([{time:at(20),direction:'to_agent',message:resume},
    from(20,{sessionUpdate:'user_message',messageId:'u1',content:text('Work'),_meta:{[TIME]:at(0)}}),from(20,{sessionUpdate:'replay_complete'}),
    {time:at(20),direction:'from_agent',message:{id:'r1',result:{}}},
    from(30,{sessionUpdate:'notice',severity:'error',title:'Extension failed: /home/ada/notes.ts',description:'No key'})]);
  assert.deepEqual(page.turns.map(({user,notices}) => [user,notices.length]),[['Work',1]]);
});
