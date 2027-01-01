// The messages of other agents in the journal of a chat. Run: node --test checks/agent-messages.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';

const read = load('real/agent-message');
const createConversation = load('real/conversation');
const createSenders = load('message/senders');

test('a quote that ends in the middle of a message still tells who wrote it',() => {
  assert.deepEqual(read.readQuote('[2026-12-28T10:00:00Z] <circus from="t7 Reviewer of pay">Look at the'),{name:'Reviewer of pay',text:'Look at the'});
  assert.deepEqual(read.readQuote('<circus from="t7">Done</circus>'),{name:'Another agent',text:'Done'});
  assert.deepEqual(read.readQuote('<circus>t7 is done.</circus>'),{name:'Circus Core',text:'t7 is done.'});
  assert.equal(read.readQuote('What does <circus> mean?'),undefined);
});

test('a chat that is named after its first message has no tag in its name',() => {
  assert.equal(read.readTitle('<circus from="t7 Reviewer" reach="circus send t7 when done or stuck">Paint the shop'),'Paint the shop');
  assert.equal(read.readTitle('[2026-12-28T10:00:00Z] <circus from="t7">Paint</circus>'),'Paint');
  // The host cuts a long title anywhere.
  assert.equal(read.readTitle('<circus from="t7">Paint the shop</circ'),'Paint the shop');
  assert.equal(read.readTitle('<circus from="t7 Reviewer of the pay'),undefined);
  for (const title of ['Paint the shop','Why does <circus> show?','',undefined,null]) assert.equal(read.readTitle(title),title);
});

test('the tags of the core become a sender, what happened and the text',() => {
  assert.deepEqual(read('<circus from="t7 Reviewer of pay">Look at **pay.js**\nand the test</circus>'),
    [{address:'t7',name:'Reviewer of pay',text:'Look at **pay.js**\nand the test'}]);
  assert.deepEqual(read('<circus>t7 finished its turn. Its answer:\nAll tests pass.\n\nSee: circus read t7</circus>'),
    [{address:'t7',name:'',word:'finished',text:'All tests pass.'}]);
  assert.deepEqual(read('[2026-01-01 10:00] <circus>box/t7 hit an error: no credit.</circus>'),
    [{address:'box/t7',name:'',word:'failed',bad:true,text:'no credit'}]);
  assert.deepEqual(read('<circus from="nightly">Built</circus>'),[{name:'nightly',text:'Built'}]);
  const both = read('<circus>t7 is done.</circus>\n<circus>t8 asks you. Its answer:\nWhich key?</circus>');
  assert.deepEqual(both.map(({address,word,text}) => [address,word,text]),[['t7','finished',''],['t8','asks','Which key?']]);
});

test('a message of the user stays one, also when it is about the tags',() => {
  for (const text of ['Fix the login','Why does <circus from="t7">text</circus> look so?','<circus from="t7">text</circus> looks bad','<circus from="t7">half']) {
    assert.equal(read(text),undefined,text);
  }
});

function chat() {
  const conversation = createConversation({folder:'/work/app'});
  let seconds = 0;
  const update = (sessionUpdate,fields) => conversation.take({time:new Date(Date.parse('2026-01-01T10:00:00Z') + 1000 * seconds++).toISOString(),
    direction:'from_agent',message:{method:'session/update',params:{update:{sessionUpdate,...fields}}}});
  return {
    conversation,update,
    state:state => update('state_update',{state}),
    hear:(messageId,text) => update('user_message',{messageId,content:[{type:'text',text}]}),
    call:id => update('tool_call_update',{toolCallId:id,title:'ls',kind:'execute',status:'completed'}),
    reply:(messageId,text) => update('agent_message',{messageId,content:[{type:'text',text}]}),
    shown:() => conversation.turns.map(({user,messages}) => [user,messages.map(({text}) => text)])
  };
}
const from = text => `<circus from="t7 Reviewer">${text}</circus>`;

test('a message during the work is a part of it, and one after the reply starts a turn',() => {
  const {state,hear,call,reply,shown} = chat();
  hear('u1','Start');
  state('running');
  call('c1');
  hear('u2',from('One'));
  call('c2');
  hear('u3',from('Two'));
  reply('a1','Done');
  state('idle');
  hear('u4',from('Three'));
  state('running');
  reply('a2','Thanks');
  state('idle');
  hear('u5','More');
  assert.deepEqual(shown(),[['Start',['One','Two']],['',['Three']],['More',[]]]);
});

test('the task after a compaction is a step, also when it came inside a message of the user',() => {
  const {state,hear,call,reply,update,conversation} = chat();
  const steps = () => conversation.turns.map(({user,messages}) => [user,messages.map(({isTaskAgain,text}) => [isTaskAgain,text])]);
  hear('u1','Start');
  state('running');
  call('c1');
  hear('u2','<circus from="Task">\nYour context was compacted, so Circus gives you your task again. This is no new request.\n\n# Pay\n\nOnce</circus>');
  reply('a1','Done');
  state('idle');
  // Codex sends the parts of a message one by one.
  update('user_message',{messageId:'u3',content:[]});
  update('user_message_chunk',{messageId:'u3',content:{type:'text',text:'Go on'}});
  for (let time = 0; time < 2; time++) {
    update('user_message_chunk',{messageId:'u3',content:{type:'text',text:''},_meta:{'app.circus/taskAgain':'# Pay'}});
  }
  assert.deepEqual(steps(),[['Start',[[true,'# Pay\n\nOnce']]],['Go on',[[true,'# Pay']]]]);
  assert.deepEqual(read('<circus from="Task">Look</circus>'),[{name:'Task',text:'Look'}],'a script can have this name');
});

test('a message after stopped work starts a turn',() => {
  const {state,hear,call,shown} = chat();
  hear('u1','Start');
  state('running');
  call('c1');
  state('idle');
  state('running');
  hear('u2',from('Go on'));
  assert.deepEqual(shown(),[['Start',[]],['',['Go on']]]);
});

test('a chat learns a sender once and keeps its name',async () => {
  const known = {},asked = [],drawn = [];
  let chats = [];
  const senders = createSenders({
    known,keep() {},machine:() => undefined,changed:() => drawn.push(senders.of({address:'t7'}).name),
    projects:() => ({withSession:({session}) => chats.find(chat => chat.session === session)}),
    async ask(address) {
      asked.push(address);
      if (address !== 't7') throw new Error('The terminal is gone');
      return {agent:'pi',session:'s7',title:'Review'};
    }
  });
  assert.equal(senders.of({address:'t7',name:'Reviewer'}).name,'Reviewer');
  assert.equal(senders.of({address:'t8',name:''}).name,'t8');
  assert.equal(senders.of({name:'nightly'}).name,'nightly');
  await new Promise(resolve => setTimeout(resolve));
  senders.of({address:'t8',name:''});
  assert.deepEqual([asked,known.t7],[['t7','t8'],{agent:'pi',session:'s7',title:'Review'}]);

  chats = [{session:'s7',name:'Review of the payment'}];
  senders.update();
  senders.update();
  chats = [];
  senders.update();
  assert.deepEqual(drawn,['Review','Review of the payment','Review']);
});

test('a sender that was saved with the tag in its title shows without it',() => {
  const known = {t7:{agent:'pi',session:'s7',title:'<circus from="t5">Paint the shop'},t8:{agent:'pi',session:'s8',title:'<circus from="t5 Own'}};
  const senders = createSenders({known,machine:() => undefined,projects:() => undefined});
  assert.equal(senders.of({address:'t7',name:''}).name,'Paint the shop');
  assert.equal(senders.of({address:'t8',name:''}).name,'t8');
});
