// The journal of a session becomes the turns of the chat. Run: node --test checks/real-conversation.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { chat,text } from './lib/told-chat.mjs';
import { load } from './load-modules.mjs';

const createConversation = load('real/conversation');
const {readPatch} = load('real/patch');
const {readOptions} = load('real/options');
const {unwrapCommand} = load('real/shell');
const splitParts = load('work-group/parts');

test('a message, a command and the reply make one turn',() => {
  const {conversation,update,prompt} = chat();
  prompt('p1','Run the tests');
  update('state_update',{state:'running'});
  update('user_message',{messageId:'u1',content:[text('Run the tests')]});
  update('tool_call_update',{toolCallId:'c1',title:'npm test',kind:'execute',status:'in_progress'});
  update('terminal_update',{terminalId:'c1',command:'npm test'});
  update('terminal_output_chunk',{terminalId:'c1',data:btoa('\x1b[32mok\x1b[0m\n')});
  update('terminal_update',{terminalId:'c1',exitStatus:{exitCode:0}});
  update('tool_call_update',{toolCallId:'c1',status:'completed'});
  update('agent_message_chunk',{messageId:'a1',content:text('All ')});
  update('agent_message_chunk',{messageId:'a1',content:text('passed.')});
  assert.equal(conversation.turns[0].streaming,true);
  update('state_update',{state:'idle',stopReason:'end_turn'});

  assert.equal(conversation.turns.length,1);
  const [{user,tools,responses,working}] = conversation.turns;
  assert.deepEqual([user,working,responses[0].text],['Run the tests',false,'All passed.']);
  assert.deepEqual(tools[0].actions,[{kind:'run',command:'npm test',output:'ok\n',exit:0}]);
  assert.equal(tools[0].live,false);
});

test('a command shows while the agent writes it',() => {
  const {conversation,update,prompt} = chat();
  prompt('p1','Run the tests');
  const call = {toolCallId:'c1',name:'bash',title:'bash',kind:'execute',status:'pending'};
  update('tool_call_update',call);
  const written = part => {
    update('tool_call_update',{toolCallId:'c1',_meta:{'app.circus/inputChunk':part}});
    conversation.readWritten();
    return conversation.turns[0].tools[0].input;
  };
  assert.equal(written('{"comm'),'');
  assert.equal(written('and":"npm te'),'npm te');
  assert.equal(written('st\\'),'npm test');
  assert.equal(written('nnpm run \\u04'),'npm test\nnpm run ');
  assert.equal(written('36'),'npm test\nnpm run ж');
  assert.equal(conversation.turns[0].tools[0].actions[0].command,'npm test\nnpm run ж');
  update('tool_call_update',{...call,rawInput:{command:'npm test'}});
  assert.equal(conversation.turns[0].tools[0].input,'npm test');
  update('tool_call_update',{toolCallId:'c1',status:'completed'});
  assert.equal(conversation.turns[0].tools[0].input,undefined);
});

const resume = {id:'r1',method:'session/resume',params:{sessionId:'s1',cwd:'/work/app',replayFrom:{type:'start'}}};
test('a session from before starts with the times of its agent',() => {
  const {conversation,page,agent,update} = chat();
  const time = value => ({_meta:{'app.circus/time':value}});
  page(resume);
  update('user_message',{messageId:'u1',content:[text('Old question')],...time('2025-12-01T08:00:00Z')});
  update('tool_call_update',{toolCallId:'c1',kind:'read',title:'a.txt',status:'in_progress',...time('2025-12-01T08:00:01Z')});
  update('tool_call_update',{toolCallId:'c1',status:'completed',...time('2025-12-01T08:00:04Z')});
  update('user_message',{messageId:'u2',content:[text('Second')],...time('2025-12-01T09:00:00Z')});
  update('agent_message',{messageId:'a1',content:[text('Answer')],...time('2025-12-01T09:00:02Z')});
  update('replay_complete',{});
  agent({id:'r1',result:{}});

  assert.equal(conversation.whole,true);
  assert.equal(conversation.isBusy(),false);
  assert.deepEqual(conversation.turns.map(({user,at}) => [user,new Date(at).toISOString()]),
    [['Old question','2025-12-01T08:00:00.000Z'],['Second','2025-12-01T09:00:00.000Z']]);
  assert.equal(conversation.turns[0].tools[0].durationMs,3000);
  assert.equal(conversation.turns[1].receipt,undefined);
});

test('the work goes on after a replay in the middle of it',() => {
  const {conversation,page,agent,update} = chat();
  page(resume);
  agent({id:8,method:'elicitation/create',params:{message:'Read it?',mode:'form',requestedSchema:{type:'object',properties:{answer:{type:'boolean'}}}}});
  update('user_message',{messageId:'u1',content:[text('Look')]});
  update('tool_call_update',{toolCallId:'c1',kind:'read',title:'a.txt',status:'in_progress'});
  update('replay_complete',{});
  update('state_update',{state:'running'});
  agent({id:'r1',result:{}});

  const [turn] = conversation.turns;
  assert.equal(turn.tools[0].live,true);
  assert.ok(turn.waits && conversation.request,'the question is still open');
  page({id:8,result:{action:'accept',content:{answer:true}}});
  assert.equal(turn.working,true);
  update('state_update',{state:'idle',stopReason:'end_turn'});
  assert.deepEqual([turn.working,turn.tools[0].live],[false,false]);
});

test('an older part goes in front, and the known turns keep their numbers',() => {
  const {conversation,page,agent,update} = chat();
  const message = number => ({messageId:`u${number}`,content:[text(`Question ${number}`)]});
  const replay = (id, before) => {
    page({...resume,id});
    for (const number of [3,4]) update('user_message',message(number));
    update('replay_complete',{_meta:{'app.circus/history':{before}}});
    agent({id,result:{}});
  };
  const part = {updates:[1,2].map(number => ({sessionUpdate:'user_message',...message(number)})),before:null};
  const users = () => conversation.turns.map(({user}) => user.match(/\d/)[0]).join('');

  replay('r1','messageId/u3');
  const [third] = conversation.turns;
  conversation.addOlder(part,'messageId/u3');
  assert.equal(users(),'1234');
  assert.deepEqual([conversation.turns[2] === third,conversation.first,conversation.before],[true,-2,undefined]);
  assert.equal(conversation.isBusy(),false);

  // Another replay changes nothing that the chat already shows.
  const known = [...conversation.turns];
  replay('r2','messageId/u3');
  assert.deepEqual([users(),conversation.first,conversation.before],['1234',-2,undefined]);
  assert.ok(conversation.turns.every((turn, i) => turn === known[i]));

  conversation.addOlder(part,'messageId/u3');
  assert.equal(users(),'1234','the chat has this part already');
});

test('a message with a picture that a replay tells does not come back to the user',() => {
  const {conversation,page,agent,update} = chat({showPicture:({data}) => `![Attachment](${data})`});
  const content = [text('Look at'),{type:'image',data:'attachment:0a'},text('and fix it')];
  conversation.prompt('p1','Look at ![Attachment](attachment:0a) and fix it');
  page({id:'p1',method:'session/prompt',params:{prompt:content}});
  // The host loses the agent before the message shows, and the replay has it.
  page(resume);
  update('user_message',{messageId:'u1',content});
  update('agent_message',{messageId:'a1',content:[text('Fixed')]});
  update('replay_complete',{});
  agent({id:'r1',result:{}});
  assert.deepEqual([conversation.turns.length,conversation.returned],[1,[]]);
});

test('a line about finished work stays with its first step',() => {
  const {conversation,update,prompt} = chat();
  const line = value => ({_meta:{'app.circus/workLine':value}});
  prompt('p1','Fix it');
  update('agent_thought',{messageId:'t1',content:[text('Where is it?')]});
  update('tool_call_update',{toolCallId:'c1',title:'npm test',kind:'execute',status:'completed'});
  update('state_update',{state:'idle'});
  const [turn] = conversation.turns,[thought] = turn.thoughts,[call] = turn.tools;
  // The line comes later, without a change of the step.
  update('agent_thought',{messageId:'t1',...line('Found the bug')});
  assert.deepEqual([thought.line,thought.text],['Found the bug','Where is it?']);
  update('tool_call_update',{toolCallId:'c1',...line('Fixed the bug')});
  assert.deepEqual([call.line,turn.tools.length],['Fixed the bug',1]);
  assert.deepEqual(conversation.lined,[thought,call]);
  // A step of a part that this chat has not loaded.
  update('tool_call_update',{toolCallId:'c0',...line('Before')});
  assert.deepEqual([conversation.lined.length,turn.tools.length],[2,1]);
});

test('a line about a part of long work stays with its first step, next to the line of the work',() => {
  const {conversation,update,prompt} = chat();
  prompt('p1','Fix it');
  for (const toolCallId of ['c1','c2','c3']) update('tool_call_update',{toolCallId,title:'ls',kind:'execute',status:'completed'});
  const part = {line:'Looked around',last:'c2'};
  update('tool_call_update',{toolCallId:'c1',_meta:{'app.circus/workPart':part}});
  update('tool_call_update',{toolCallId:'c1',_meta:{'app.circus/workLine':'Fixed it'}});
  const {tools} = conversation.turns[0];
  assert.deepEqual([tools.length,tools[0].part,tools[0].line],[3,part,'Fixed it']);
  assert.deepEqual(splitParts(['0','1','2'],id => tools[id],true),[{line:'Looked around',ids:['0','1']},{id:'2'}]);
});

test('a part without its last step ends before the next one or with the work',() => {
  const steps = [{part:{line:'One',last:'gone'}},{},{part:{line:'Two',last:'gone'}},{}],ids = ['0','1','2','3'];
  const one = {line:'One',ids:['0','1']};
  assert.deepEqual(splitParts(ids,id => steps[id],false),[one,{line:'Two',ids:['2','3']}]);
  // In live work the last step can still come.
  assert.deepEqual(splitParts(ids,id => steps[id],true),[one,{id:'2'},{id:'3'}]);
});

test('a loaded older part has its lines and takes new ones',() => {
  const {conversation,update,page,agent} = chat();
  page({id:'r1',method:'session/resume',params:{replayFrom:{type:'start'}}});
  update('user_message',{messageId:'u2',content:[text('2')]});
  update('replay_complete',{_meta:{'app.circus/history':{before:'messageId/u2'}}});
  agent({id:'r1',result:{}});
  const call = (toolCallId, line) => ({sessionUpdate:'tool_call_update',toolCallId,title:'ls',kind:'execute',status:'completed',...(line && {_meta:{'app.circus/workLine':line}})});
  conversation.addOlder({updates:[{sessionUpdate:'user_message',messageId:'u1',content:[text('1')]},call('c1','Looked around'),call('c2')],before:null},'messageId/u2');
  const [known,named] = conversation.turns[0].tools;
  assert.equal(known.line,'Looked around');
  update('tool_call_update',{toolCallId:'c2',_meta:{'app.circus/workLine':'Looked again'}});
  assert.equal(named.line,'Looked again');
  assert.deepEqual(conversation.lined,[named]);
});

test('a second replay replaces the conversation, and unknown times stay empty',() => {
  const {conversation,page,agent,update,prompt} = chat();
  for (const id of ['r1','r2']) {
    page({...resume,id});
    update('user_message_chunk',{messageId:'u1',content:text('Question')});
    update('tool_call_update',{toolCallId:'c1',kind:'read',title:'a.txt',status:'completed'});
    update('replay_complete',{});
    agent({id,result:{}});
  }
  assert.equal(conversation.turns.length,1);
  const [turn] = conversation.turns;
  assert.deepEqual([turn.t,turn.tools.length,turn.tools[0].t,turn.tools[0].durationMs],['',1,'',undefined]);
  prompt('p1','Next');
  assert.notEqual(conversation.turns[1].t,'');
});

test('a message during work waits until the agent takes it',() => {
  const {conversation,update,prompt} = chat();
  prompt('p1','First');
  prompt('p2','Second','steer');
  assert.deepEqual(conversation.queue.map(({value,mode}) => [value,mode]),[['Second','steer']]);
  update('user_message',{messageId:'u1',content:[text('First')]});
  update('agent_message_chunk',{messageId:'a1',content:text('One')});
  update('user_message',{messageId:'u2',content:[text('Second')]});
  update('agent_message_chunk',{messageId:'a1',content:text(' more')});
  assert.equal(conversation.queue.length,0);
  assert.deepEqual(conversation.turns.map(({user,receipt}) => [user,receipt]),[['First',undefined],['Second','steer']]);
  assert.equal(conversation.turns[0].responses[0].text,'One more');
});

// Circus Core sends what other agents say as a request of its own, and the journal of an open chat has that request too.
const fromCore = (id, value) => ({id,method:'session/prompt',params:{prompt:[text(value)],_meta:{'app.circus/delivery':'steer','app.circus/fromCore':true}}});
const NOTE = '<circus>t7 finished its turn. Its answer:\nAll pass.\nSee: circus read t7</circus>';

test('a message of another agent that arrives during work is a step of this work',() => {
  const {conversation,page,agent,update,prompt} = chat();
  prompt('p1','First');
  update('user_message',{messageId:'u1',content:[text('First')]});
  update('tool_call_update',{toolCallId:'c1',title:'npm test',kind:'execute',status:'in_progress'});
  page(fromCore('circus-terminal/1',NOTE));
  page(fromCore('circus-terminal/2','<circus from="t8 Reviewer">Look at pay.js</circus>'));
  assert.deepEqual(conversation.queue,[],'the user did not write it');
  // An extension of Pi can put the time before the text.
  update('user_message',{messageId:'u2',content:[text(`[2026-01-01T10:00:05Z] ${NOTE}`)]});
  agent({id:'circus-terminal/1',result:{messageId:'u2'}});
  update('user_message',{messageId:'u3',content:[text('<circus from="t8 Reviewer">Look at pay.js</circus>')]});
  agent({id:'circus-terminal/2',result:{messageId:'u3'}});

  assert.deepEqual(conversation.turns.map(({user,receipt}) => [user,receipt]),[['First',undefined]]);
  assert.deepEqual(conversation.turns[0].messages.map(({address,text}) => [address,text]),[['t7','All pass.'],['t8','Look at pay.js']]);
  // The next message of the user is still one of the user.
  prompt('p2','Second');
  update('user_message',{messageId:'u4',content:[text('Second')]});
  assert.deepEqual(conversation.turns.map(({user}) => user),['First','Second']);
});

test('a message of another agent wakes an agent that rests, and the turn before stays as it ended',() => {
  const {conversation,page,agent,update,prompt} = chat();
  prompt('p1','First');
  update('user_message',{messageId:'u1',content:[text('First')]});
  update('state_update',{state:'idle',stopReason:'cancelled'});
  page(fromCore('circus-terminal/1',NOTE));
  update('state_update',{state:'running'});
  update('user_message',{messageId:'u2',content:[text(NOTE)]});
  agent({id:'circus-terminal/1',result:{messageId:'u2'}});
  update('agent_message',{messageId:'a1',content:[text('Good')]});

  const shown = conversation.turns.map(({user,working,notice,messages}) => [user,working,notice,messages.length]);
  assert.deepEqual(shown,[['First',false,'Stopped.',0],['',true,undefined,1]]);
  assert.equal(conversation.turns[1].responses[0].text,'Good');
});

// A window can open a chat between the message and the moment the agent begins with it: the replay lacks the message then.
test('a message that is on its way during a replay stays in the chat',() => {
  const {conversation,page,agent,update,prompt} = chat();
  prompt('circus-terminal/1','Which word?');
  page(resume);
  update('replay_complete',{});
  update('state_update',{state:'idle'});
  agent({id:'r1',result:{}});
  assert.deepEqual([conversation.returned,conversation.turns.map(({user}) => user)],[[],['Which word?']]);
  update('state_update',{state:'running'});
  update('user_message',{messageId:'u1',content:[text('Which word?')]});
  agent({id:'circus-terminal/1',result:{messageId:'u1'}});
  update('agent_message',{messageId:'a1',content:[text('Pear')]});
  assert.deepEqual(conversation.turns.map(({user,working,responses}) => [user,working,responses[0].text]),[['Which word?',true,'Pear']]);
});

test('a message comes back when its agent got lost before it showed the message',() => {
  const {conversation,page,agent,update,prompt,lose} = chat();
  prompt('p1','Which word?');
  lose();
  page(resume);
  update('state_update',{state:'idle'});
  agent({id:'r1',result:{}});
  assert.deepEqual(conversation.returned.map(({value}) => value),['Which word?']);
});

test('the task of a helper is never a message of the user',() => {
  const {conversation,page,agent,update} = chat();
  const task = '<circus from="t7 Ideas">You are a helper now</circus>';
  // The owner may write to its helper as the user does, so the core does not mark the request.
  page({id:'circus-terminal/1',method:'session/prompt',params:{prompt:[text(task)],_meta:{'app.circus/fromCore':false}}});
  page(resume);
  update('state_update',{state:'idle'});
  agent({id:'r1',result:{}});
  assert.deepEqual(conversation.returned,[]);
  update('state_update',{state:'running'});
  update('user_message',{messageId:'u1',content:[text(task)]});
  agent({id:'circus-terminal/1',result:{messageId:'u1'}});
  const shown = conversation.turns.map(({user,messages}) => [user,messages.map(({address,name,text}) => [address,name,text])]);
  assert.deepEqual(shown,[['',[['t7','Ideas','You are a helper now']]]]);
});

test('a message of another agent that the agent refuses does not go into the message field',() => {
  const {conversation,page,agent,prompt} = chat();
  prompt('p1','First');
  page(fromCore('circus-terminal/1',NOTE));
  agent({id:'circus-terminal/1',error:{message:'No'}});
  assert.deepEqual([conversation.returned,conversation.turns.length],[[],1]);
});

test('a message that a person sends with circus is a message of the user',() => {
  const {conversation,page,update} = chat();
  page(fromCore('circus-terminal/1','Go on'));
  update('user_message',{messageId:'u1',content:[text('Go on')]});
  assert.deepEqual(conversation.turns.map(({user,messages}) => [user,messages.length]),[['Go on',0]]);
});

test('a text of an extension is a step, not a reply',() => {
  const {conversation,update,prompt} = chat();
  prompt('p1','Work');
  update('agent_message',{messageId:'x1',content:[text('Use the read tool')],_meta:{'app.circus/customType':'guidance'}});
  const [{tools,responses}] = conversation.turns;
  assert.deepEqual([responses,tools[0].actions],[[],[{kind:'other',name:'guidance',output:'Use the read tool'}]]);
  // Without an end the chat repeats it in each group of work after a pause.
  assert.equal(tools[0].end,tools[0].at);
});

test('a compaction during the work has its place between the steps',() => {
  const {conversation,update,prompt} = chat();
  prompt('p1','Run the tests');
  const call = id => update('tool_call_update',{toolCallId:id,title:id,kind:'read',status:'completed'});
  call('before');
  update('compaction_update',{compactionId:'k1',status:'in_progress'});
  update('compaction_update',{compactionId:'k1',status:'completed',summary:[text('## Goal')]});
  call('after');
  const [{tools,compactions}] = conversation.turns;
  assert.equal(compactions[0].summary,'## Goal');
  assert.ok(tools[0].at < compactions[0].at && compactions[0].at < tools[1].at);
});

test('a compaction shows what its agent tells about it, and nothing else',() => {
  const {conversation,update,prompt} = chat();
  prompt('p1','Run the tests');
  for (const reason of ['manual','threshold','overflow']) {
    update('compaction_update',{compactionId:reason,status:'in_progress',_meta:{'app.circus/compactionReason':reason}});
    assert.equal(conversation.compaction.facts.reason,reason);
    update('compaction_update',{compactionId:reason,status:'completed',summary:[text('## Goal')],_meta:{'app.circus/tokensBefore':1200}});
    // The agent names the message some moments later.
    update('compaction_update',{compactionId:reason,_meta:{'app.circus/firstKept':'u1'}});
    const {summary,tokensBefore,keptId} = conversation.turns[0].compactions.at(-1);
    assert.deepEqual([summary,tokensBefore,keptId],['## Goal',1200,'u1']);
  }
  update('compaction_update',{compactionId:'silent',status:'in_progress'});
  assert.deepEqual(conversation.compaction.facts,{});
  update('compaction_update',{compactionId:'silent',status:'completed',summary:[text('## Goal')]});
  assert.equal(conversation.compaction,undefined);
  assert.equal(conversation.turns[0].compactions.length,4);
  assert.deepEqual(Object.keys(conversation.turns[0].compactions.at(-1)).sort(),['at','summary','time']);
});

test('a closed session stays closed until the agent resumes it',() => {
  const {conversation,page,agent,exit} = chat();
  page({id:'r1',method:'session/close',params:{}});
  exit();
  agent({id:'r1',result:{}});
  assert.equal(conversation.exited,true);
  page({id:'r2',method:'session/resume',params:{}});
  agent({id:'r2',result:{}});
  assert.equal(conversation.exited,false);
});

test('a message from the terminal shows, also when the host opens the sleeping chat for it',() => {
  const {conversation,page,agent,update,prompt,exit} = chat();
  prompt('p1','Remember pear');
  update('state_update',{state:'running'});
  update('user_message',{messageId:'u1',content:[text('Remember pear')]});
  update('state_update',{state:'idle',stopReason:'end_turn'});
  // `circus sleep`.
  exit();
  assert.deepEqual([conversation.exited,conversation.turns[0].fault],[true,undefined]);

  page({id:'circus-host/open/1',method:'session/resume',params:{sessionId:'s1',cwd:'/work/app'}});
  update('state_update',{state:'idle'});
  prompt('circus-terminal/1','Which word?','steer');
  agent({id:'circus-host/open/1',result:{}});
  update('state_update',{state:'running'});
  update('user_message',{messageId:'u2',content:[text('Which word?')]});
  update('agent_message_chunk',{messageId:'a2',content:text('Pear')});
  assert.equal(conversation.exited,false);
  assert.deepEqual(conversation.turns.map(({user}) => user),['Remember pear','Which word?']);
  const {working,responses} = conversation.turns[1];
  assert.deepEqual([working,responses[0].text],[true,'Pear']);
});

test('a chat whose agent got lost needs the whole conversation again, but a closed one stays closed',() => {
  const {conversation,page,agent,lose} = chat();
  const resume = id => {
    page({id,method:'session/resume',params:{replayFrom:{type:'start'}}});
    agent({id,result:{}});
  };
  resume('r1');
  assert.deepEqual([conversation.whole,conversation.lost],[true,false]);
  lose();
  assert.deepEqual([conversation.whole,conversation.lost,conversation.exited],[false,true,false]);
  resume('r2');
  assert.deepEqual([conversation.whole,conversation.lost],[true,false]);
  page({id:'r3',method:'session/close',params:{}});
  lose();
  agent({id:'r3',result:{}});
  assert.deepEqual([conversation.lost,conversation.exited],[false,true]);
});

const {agentOf} = load('agents/state');
const error = {code:-32603,message:'The model refused'};
// A chat whose agent stopped during the first message.
function stopped(stopReason, more) {
  const one = chat({toClock:at => at});
  one.prompt('p1','Work');
  one.update('user_message',{messageId:'u1',content:[text('Work')]});
  one.update('state_update',{state:'idle',stopReason,...more});
  return one;
}
const stateOf = ({conversation}) => {
  const {state,fault,why} = agentOf(conversation.turns.at(-1),{running:conversation.isBusy()});
  return why ? [state,fault,why] : [state,fault];
};

test('an error of the model is a failure with its text until the work goes on',() => {
  const one = stopped('error',{error}),{conversation,prompt,update} = one;
  assert.deepEqual(stateOf(one),['failed','The model did not answer','The model refused']);
  assert.equal(conversation.turns[0].spent,2);
  // A terminal in the background ended, and the agent tells its state again.
  update('state_update',{state:'idle',stopReason:'error',error,background:[]});
  assert.deepEqual(stateOf(one),['failed','The model did not answer','The model refused']);

  prompt('p2','Again');
  assert.deepEqual(stateOf(one),['working',undefined]);
  assert.equal(conversation.turns[0].notice,'The model refused');
  assert.deepEqual(stateOf(stopped('refusal')),['failed','The model refused to continue']);
  assert.deepEqual(stateOf(stopped('error')),['failed','The agent stopped with an error']);
});

test('a stop of the user and a reached limit are no failure',() => {
  for (const [stopReason,notice] of [['cancelled','Stopped.'],['max_tokens','The reply reached the length limit.'],['max_turn_requests','The agent reached the limit of its steps.'],['end_turn',undefined]]) {
    const one = stopped(stopReason);
    assert.deepEqual([...stateOf(one),one.conversation.turns[0].notice],['idle',undefined,notice]);
  }
  const {conversation,page,prompt,update} = chat();
  prompt('p1','Work');
  update('user_message',{messageId:'u1',content:[text('Work')]});
  page({method:'session/cancel',params:{}});
  update('state_update',{state:'idle',stopReason:'error',error});
  assert.deepEqual([conversation.turns[0].fault,conversation.turns[0].notice],[undefined,'Stopped.'],'the broken call is a part of the stop');
});

// The agent tells the conversation again after a restart of its host, without the failure.
test('a failure of the model survives a replay, but not when the work went on',() => {
  const replay = ({page,agent,update}, more = () => {}) => {
    page({id:'r1',method:'session/resume',params:{replayFrom:{type:'start'}}});
    update('user_message',{messageId:'u1',content:[text('Work')]});
    more(update);
    update('replay_complete');
    update('state_update',{state:'idle'});
    agent({id:'r1',result:{}});
  };
  const one = stopped('error',{error});
  replay(one);
  assert.deepEqual(stateOf(one),['failed','The model did not answer','The model refused']);

  const later = stopped('error',{error});
  replay(later,update => update('user_message',{messageId:'u2',content:[text('Again')]}));
  assert.deepEqual(stateOf(later),['idle',undefined]);
  assert.equal(later.conversation.turns[0].notice,'The model refused');

  const longer = stopped('error',{error});
  replay(longer,update => update('agent_message',{messageId:'a1',content:[text('Done')]}));
  assert.deepEqual(stateOf(longer),['idle',undefined]);
});

test('an exit during work keeps its own note when an error comes with it',() => {
  for (const end of ['exit','lose']) {
    const gone = chat();
    gone.prompt('p1','Work');
    gone.update('user_message',{messageId:'u1',content:[text('Work')]});
    gone[end]();
    gone.update('state_update',{state:'idle',stopReason:'error',error});
    assert.equal(gone.conversation.turns[0].notice,undefined);
  }
});

test('a close during work is no failure, and a message during the close waits for the next start',() => {
  const {conversation,page,agent,exit,prompt,update} = chat();
  prompt('p1','Work');
  update('user_message',{messageId:'u1',content:[text('Work')]});
  update('state_update',{state:'running'});
  page({id:'r1',method:'session/close',params:{}});
  assert.equal(conversation.turns[0].notice,'Stopped.');
  conversation.prompt('p2','Wake up');
  // What the agent still tells while it stops.
  update('state_update',{state:'running'});
  update('state_update',{state:'idle',stopReason:'error'});
  exit();
  agent({id:'r1',result:{}});
  assert.equal(conversation.turns[0].fault,undefined);
  assert.equal(conversation.turns[0].working,false);
  assert.equal(conversation.turns[1].working,true);
  assert.equal(conversation.exited,true);
});

test('a tool can take several paths or a path that is no text',() => {
  const {conversation,update,prompt} = chat();
  prompt('p1','Look');
  update('user_message',{messageId:'u1',content:[text('Look')]});
  const call = (toolCallId, path) => update('tool_call_update',{toolCallId,title:'Search',kind:'search',status:'completed',rawInput:{path,query:'word'}});
  call('c1',['/work/app/a.js','/work/app/b.js']);
  call('c2',{id:'5'});
  assert.deepEqual(conversation.turns[0].tools.map(({actions:[{path,query}]}) => [path,query]),[['a.js, b.js','word'],['Search','word']]);
});

test('a picture goes to the agent as a block and comes back as the same attachment',async () => {
  const assets = new Map([['attachment:0a',{file:new Blob(['pixels'],{type:'image/png'}),name:'Shot'}],['attachment:0b',{file:new Blob(['x'],{type:'text/plain'}),name:'notes.txt'}]]);
  const pictures = load('real/pictures')({assets,save:(key,asset) => assets.set(key,asset)});
  const message = '![Attachment](attachment:0a)\n\nWhat is this?';
  const prompt = await pictures.toContent(message);
  assert.deepEqual(prompt,[{type:'image',data:btoa('pixels'),mimeType:'image/png'},text('What is this?')]);
  assert.deepEqual(await pictures.toContent('No picture'),[text('No picture')]);

  const conversation = createConversation({showPicture:pictures.show});
  conversation.take({time:'2026-01-01T10:00:00Z',direction:'to_agent',message:{id:'p1',method:'session/prompt',params:{prompt}}});
  assert.equal(conversation.turns[0].user,message);
  // A page that did not send the picture gets an attachment for it.
  const other = new Map(),shown = load('real/pictures')({assets:other,save:(key,asset) => other.set(key,asset)}).show(prompt[0]);
  assert.equal(await other.get(shown.match(/\((.*)\)/)[1]).file.text(),'pixels');
});

test('any other file goes to the machine of the agent, and its line comes back as the same attachment',async () => {
  const gif = {file:new Blob(['GIF89a'],{type:'image/gif'}),name:'dance.gif'},film = {file:new Blob(['film']),name:'talk.mp4'};
  const assets = new Map([['attachment:0a',gif],['attachment:0b',film]]),heard = [];
  const keepFile = async ({name,told}) => {
    told(.5);
    return `/home/me/.local/state/circus/attachments/1/${name}`;
  };
  const pictures = load('real/pictures')({assets,save:(key,asset) => assets.set(key,asset),keepFile});
  const message = '![Attachment](attachment:0a) ![Attachment](attachment:0b)\n\nWhat is this?';
  const prompt = await pictures.toContent(message,news => heard.push(news));
  assert.deepEqual(prompt,[text('<attached-file path="/home/me/.local/state/circus/attachments/1/dance.gif" type="image/gif"/>\n\n' +
    '<attached-file path="/home/me/.local/state/circus/attachments/1/talk.mp4" type="video/mp4"/>\n\nWhat is this?')]);
  assert.deepEqual(heard,[{name:'dance.gif',share:.5},{name:'talk.mp4',share:.5}]);

  const {conversation,page,update} = chat({showPicture:pictures.show,showFile:pictures.showFile});
  page({id:'p1',method:'session/prompt',params:{prompt:[text('First')]}});
  page({id:'p2',method:'session/prompt',params:{prompt}});
  // The agent takes them in another order, so the text must find its message.
  update('user_message',{messageId:'u2',content:prompt});
  assert.match(conversation.turns[1].user,/^!\[Attachment\]\(attachment:0a\)\s+!\[Attachment\]\(attachment:0b\)\n\nWhat is this\?$/);
  assert.equal(conversation.queue.length,0);
  // A window that did not send them shows the files of the machine.
  const other = chat();
  other.page({id:'p1',method:'session/prompt',params:{prompt}});
  assert.match(other.conversation.turns[0].user,/^!\[dance\.gif\]\(<\/home\/me\/.local\/state\/circus\/attachments\/1\/dance\.gif>\)/);
});

test('a recording goes to an agent that hears it, and its file comes back in its place',async () => {
  const recording = {file:new Blob(['RIFF'],{type:'audio/wav'}),name:'Voice message'},assets = new Map([['attachment:0a',recording]]);
  const save = (key,asset) => assets.set(key,asset),message = 'Listen\n\n![Voice message](attachment:0a)';
  const pictures = load('real/pictures')({assets,save,takesAudio:() => true}),prompt = await pictures.toContent(message);
  assert.deepEqual(prompt,[text('Listen'),{type:'audio',data:btoa('RIFF'),mimeType:'audio/wav'}]);

  const {conversation,page,update} = chat({showPicture:pictures.show});
  page({id:'p1',method:'session/prompt',params:{prompt:[text('First')]}});
  page({id:'p2',method:'session/prompt',params:{prompt}});
  assert.deepEqual(conversation.queue.map(({value}) => value),[message]);
  const kept = {type:'resource_link',uri:'file:///data/a.wav',name:'Voice message',mimeType:'audio/wav'};
  // The agent takes them in another order, so the text must find its message.
  update('user_message',{messageId:'u2',content:[text('Listen'),kept]});
  assert.deepEqual(conversation.turns.map(({user}) => user),['First','Listen\n\n![Voice message](</data/a.wav>)']);
  assert.equal(conversation.queue.length,0);
});

test('a session tells whether its agent hears recordings, and takes it back',() => {
  const {conversation,page,agent,update} = chat(),AUDIO = 'app.circus/audio';
  assert.equal(conversation.audio,undefined);
  page({id:'n',method:'session/new',params:{cwd:'/work/app'}});
  agent({id:'n',result:{sessionId:'s1',_meta:{[AUDIO]:true}}});
  assert.equal(conversation.audio,true);
  update('session_info_update',{title:'Trip'});
  assert.equal(conversation.audio,true);
  update('session_info_update',{_meta:{[AUDIO]:false}});
  assert.equal(conversation.audio,false);
});

test('the text of a message can follow its empty start',() => {
  const {conversation,update,prompt} = chat();
  prompt('p1','Hello');
  update('user_message',{messageId:'u1',content:[]});
  update('user_message_chunk',{messageId:'u1',content:text('Hello')});
  assert.deepEqual(conversation.turns.map(({user}) => user),['Hello']);
});

test('a stop marks the work and gives waiting messages back',() => {
  const {conversation,agent,page,update,prompt} = chat();
  prompt('p1','Work');
  update('user_message',{messageId:'u1',content:[text('Work')]});
  update('tool_call_update',{toolCallId:'c1',title:'sleep 9',kind:'execute',status:'in_progress'});
  prompt('p2','Then this');
  page({method:'session/cancel',params:{}});
  agent({id:'p2',error:{message:'Cancelled'}});
  update('state_update',{state:'idle',stopReason:'cancelled'});
  assert.equal(conversation.turns[0].notice,'Stopped.');
  assert.equal(conversation.turns[0].tools[0].cancelled,true);
  assert.deepEqual(conversation.returned.map(({value}) => value),['Then this']);
});

test('a permission shows the choices of the agent',() => {
  const {conversation,agent,page,prompt,update} = chat();
  prompt('p1','Delete it');
  update('tool_call_update',{toolCallId:'c1',title:'rm a',kind:'execute',status:'pending'});
  agent({id:7,method:'session/request_permission',params:{title:'Run a command?',
    subject:{type:'tool_call',toolCall:{toolCallId:'c1',title:'rm a',rawInput:{command:'rm a'}}},
    options:[{optionId:'y',name:'Yes',kind:'allow_once'},{optionId:'n',name:'No',kind:'reject_once'}]}});
  assert.deepEqual(conversation.turns[0].waits,{text:'Run a command?',command:'rm a',choices:['Yes','No']});
  const result = conversation.request.answer('No');
  assert.deepEqual(result,{outcome:{outcome:'selected',optionId:'n'}});
  page({id:7,result});
  assert.equal(conversation.turns[0].waits,undefined);
  assert.equal(conversation.turns[0].working,true);
  assert.equal(conversation.turns[0].tools[0].cancelled,'Denied');
});

test('an own answer goes into its own field and stays in the chat',() => {
  const {conversation,agent,page,prompt} = chat();
  prompt('p1','Ask me');
  agent({id:8,method:'elicitation/create',params:{message:'Which color?',mode:'form',requestedSchema:{properties:{
    q0:{type:'string',title:'Color',oneOf:[{const:'r',title:'Red'}]},q0_custom:{type:'string',title:'Other'}}}}});
  assert.deepEqual(conversation.turns[0].waits,{text:'Which color?',answers:['Red']});
  const result = conversation.request.answer('Teal');
  assert.deepEqual(result,{action:'accept',content:{q0_custom:'Teal'}});
  page({id:8,result});
  assert.equal(conversation.turns[0].responses[0].text,'**Which color?**\n\nTeal');
});

test('an exit during work is a failure, and the next message keeps the note about it',() => {
  const {conversation,exit,prompt} = chat();
  prompt('p1','Work');
  exit();
  assert.equal(conversation.turns[0].fault,'exit');
  prompt('p2','Again');
  assert.equal(conversation.turns[0].notice,'The agent exited unexpectedly.');
  assert.equal(conversation.turns.length,2);
});

const background = (...ids) => ids.map(terminalId => ({type:'terminal',terminalId}));
const summary = conversation => conversation.terminals().map(({id,name,command,isRunning,canStop,exit}) => [id,name || command,isRunning,canStop,exit]);

test('the terminals of Pi in the background come from the agent host',() => {
  const {conversation,update,prompt,exit} = chat({toClock:at => at});
  const about = (id, more) => ({terminalId:id,command:'npm run ' + id,capabilities:{cancel:{}},_meta:{'app.circus/background':{name:null,machine:'far',program:'node',toolCallId:'c1',startedAt:'2026-01-01T09:00:00Z',endedAt:null,...more}}});
  prompt('p1','Start it');
  update('tool_call_update',{toolCallId:'c1',title:'npm run dev',kind:'execute',status:'completed'});
  update('terminal_update',{terminalId:'short',command:'ls'});
  update('terminal_update',about('dev',{name:'server'}));
  update('terminal_update',about('test'));
  update('state_update',{state:'running',background:background('dev','test')});
  assert.deepEqual(summary(conversation),[['dev','server',true,true,undefined],['test','npm run test',true,true,undefined]]);
  const [{machine,program,call,began}] = conversation.terminals();
  assert.deepEqual([machine,program,call,began],['far','node','c1',Date.parse('2026-01-01T09:00:00Z')]);
  assert.equal(conversation.outputOf('dev'),undefined,'only the agent host has the output');

  update('terminal_update',{...about('dev',{endedAt:'2026-01-01T09:30:00Z'}),capabilities:null,exitStatus:{exitCode:2}});
  update('state_update',{state:'idle',background:background('test')});
  assert.deepEqual(summary(conversation),[['test','npm run test',true,true,undefined],['dev','npm run dev',false,false,2]]);
  assert.equal(conversation.terminals()[1].end,Date.parse('2026-01-01T09:30:00Z'));
  exit();
  assert.deepEqual(conversation.terminals(),[]);
});

test('a terminal that ended before the window opened is in the list',() => {
  const {conversation,update} = chat({toClock:at => at});
  update('terminal_update',{terminalId:'t1',command:'make',capabilities:null,exitStatus:{exitCode:null},_meta:{'app.circus/background':{startedAt:'2026-01-01T09:00:00Z',endedAt:'2026-01-01T09:01:00Z'}}});
  update('state_update',{state:'idle',background:[]});
  assert.deepEqual(summary(conversation),[['t1','make',false,false,undefined]]);
});

test('a terminal that starts again runs again',() => {
  const {conversation,update} = chat({toClock:at => at});
  const about = {'app.circus/background':{startedAt:'2026-01-01T09:00:00Z',endedAt:null}};
  update('terminal_update',{terminalId:'t1',command:'make',capabilities:null,exitStatus:{exitCode:1},_meta:about});
  update('terminal_update',{terminalId:'t1',command:'make',capabilities:{cancel:{}},_meta:about});
  update('state_update',{state:'idle',background:background('t1')});
  assert.deepEqual(summary(conversation),[['t1','make',true,true,undefined]]);
});

test('another agent sends the output of its terminals in the background',() => {
  const {conversation,update,prompt} = chat({toClock:at => at});
  prompt('p1','Start it');
  update('tool_call_update',{toolCallId:'c1',title:'npm run dev',kind:'execute',status:'in_progress',rawInput:{command:'npm run dev'}});
  update('state_update',{state:'running',background:background('c1')});
  update('terminal_output_chunk',{terminalId:'c1',data:btoa('ready\n')});
  update('terminal_update',{terminalId:'c1',command:'npm run dev'});
  assert.deepEqual(summary(conversation),[['c1','npm run dev',true,false,undefined]]);
  assert.equal(conversation.outputOf('c1'),'ready\n');
  assert.equal(conversation.terminals()[0].call,'c1');
  // It works on in the foreground.
  update('state_update',{state:'running',background:[]});
  assert.deepEqual(conversation.terminals(),[]);
});

test('an open terminal of another agent goes on after a replay, without lost or double text',() => {
  const {conversation,page,agent,update} = chat({toClock:at => at});
  const print = value => update('terminal_output_chunk',{terminalId:'c1',data:btoa(value)});
  function replay(id, output) {
    page({...resume,id});
    update('user_message',{messageId:'u1',content:[text('Start it')]});
    update('tool_call_update',{toolCallId:'c1',title:'npm run dev',kind:'execute',status:'in_progress'});
    print(output);
    update('state_update',{state:'running',background:background('c1')});
    update('replay_complete',{});
    agent({id,result:{}});
  }
  replay('r1','ready\n');
  let shown = '';
  const line = conversation.attachTo('c1',{clear() { shown = ''; },show(bytes) { shown += new TextDecoder().decode(bytes); }});
  print('one\n');
  replay('r2','ready\none\n');
  print('two\n');
  assert.equal(shown,'ready\r\none\r\ntwo\r\n');
  line.close();
  print('three\n');
  assert.equal(shown,'ready\r\none\r\ntwo\r\n');
});

test('a patch keeps the place of each change',() => {
  const [changed,created] = readPatch(`diff --git a/app/a.js b/app/a.js
--- a/app/a.js
+++ b/app/a.js
@@ -1,2 +1,3 @@
 first
+second
 third
@@ -40 +41 @@
-old
+new
\\ No newline at end of file
diff --git a/b.js b/b.js
--- /dev/null
+++ b/b.js
@@ -0,0 +1 @@
+only
`);
  assert.deepEqual([changed.path,changed.parts.map(({oldLine,line}) => [oldLine,line])],['app/a.js',[[1,1],[40,41]]]);
  assert.deepEqual(changed.parts[1],{oldLine:40,line:41,before:'old\n',after:'new\n'});
  assert.deepEqual([created.path,created.before,created.after],['b.js','','only\n']);
});

test('a command loses the shell call around it',() => {
  assert.equal(unwrapCommand(String.raw`/bin/bash -lc "rg -g '"'!a'"' \"b|c\" ."`),`rg -g '!a' "b|c" .`);
  assert.equal(unwrapCommand("/bin/bash -lc 'npm test'"),'npm test');
  assert.equal(unwrapCommand('bash run.sh'),'bash run.sh');
});

test('models keep their provider from a group or from the name',() => {
  const option = (options) => [{configId:'model',category:'model',type:'select',currentValue:'x',options}];
  assert.deepEqual(readOptions(option([{groupId:'o',name:'OpenAI',options:[{value:'o/x',name:'X'}]}])).models,[{key:'o/x',id:'X',from:'OpenAI'}]);
  assert.deepEqual(readOptions(option([{value:'o/x',name:'OpenAI / X'}])).models,[{key:'o/x',id:'X',from:'OpenAI'}]);
});

test('a model has only the facts that its agent tells',() => {
  const read = facts => {
    const model = {value:'o/x',name:'X',...(facts && {_meta:{'app.circus/model':facts}})};
    const [{key,id,from,...rest}] = readOptions([{configId:'model',category:'model',type:'select',currentValue:'o/x',options:[{groupId:'o',name:'OpenAI',options:[model]}]}]).models;
    return rest;
  };
  assert.deepEqual(read({size:272000,input:1.25,output:10,images:true}),{size:272,input:1.25,output:10,images:true});
  assert.deepEqual(read({images:false}),{images:false});
  assert.deepEqual(read(),{});
});

test('work that the agent begins by itself shows while a message still waits',() => {
  const {conversation,update,prompt} = chat();
  prompt('p1','Start the build');
  update('user_message',{messageId:'u1',content:[text('Start the build')]});
  prompt('p2','Then this');
  update('state_update',{state:'idle',stopReason:'end_turn'});
  assert.equal(conversation.isBusy(),false);

  update('state_update',{state:'running'});
  assert.equal(conversation.isBusy(),true);
  update('tool_call_update',{toolCallId:'c1',title:'npm test',kind:'execute',status:'in_progress'});
  assert.deepEqual([conversation.turns.length,conversation.turns[0].working],[1,true]);
  assert.deepEqual(conversation.queue.map(({value}) => value),['Then this']);

  update('user_message',{messageId:'u2',content:[text('Then this')]});
  assert.deepEqual(conversation.turns.map(({user,working}) => [user,working]),[['Start the build',false],['Then this',true]]);
});

test('an agent that the core puts to sleep rests, and its next start wakes it',() => {
  const {conversation,page,agent,update} = chat();
  const stop = () => conversation.take({time:'2026-01-01T11:00:00Z',direction:'host',text:'Exited: Circus Core stopped the terminal (session s1)'});
  update('state_update',{state:'idle'});
  stop();
  assert.deepEqual([conversation.exited,conversation.rests,conversation.turns.at(-1)?.fault],[true,true,undefined]);
  page({id:'r1',method:'session/resume',params:{}});
  agent({id:'r1',result:{}});
  assert.deepEqual([conversation.exited,conversation.rests],[false,false]);
});

test('an agent that the core stops at work does not rest',() => {
  const {conversation,prompt,update} = chat();
  prompt('p1','Go');
  update('state_update',{state:'running'});
  conversation.take({time:'2026-01-01T11:00:00Z',direction:'host',text:'Exited: Circus Core stopped the terminal (session s1)'});
  assert.deepEqual([conversation.rests,conversation.turns.at(-1).fault],[undefined,'exit']);
});
