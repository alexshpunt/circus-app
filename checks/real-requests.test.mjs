// What the agent asks the user, and how a request ends. Run: node --test checks/real-requests.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { chat } from './lib/told-chat.mjs';

const options = [{optionId:'y',name:'Yes',kind:'allow_once'},{optionId:'n',name:'No',kind:'reject_once'}],choices = ['Yes','No'];
const permission = (id, params) => ({id,method:'session/request_permission',params:{title:'Allow this?',options,...params}});
const command = (more = {}) => ({type:'command',command:'rm -rf dist',cwd:'/work/app',...more});
const link = {id:'q',method:'elicitation/create',params:{mode:'url',elicitationId:'e1',message:'Sign in',url:'https://example.com/in'}};
const cancel = requestId => ({method:'$/cancel_request',params:{requestId}});
const waitsOf = ({turns}) => turns.at(-1).waits;

function asked(params) {
  const told = chat();
  told.prompt('p1','Go');
  told.agent(permission(1,params));
  return waitsOf(told.conversation);
}

test('a permission for a command without a tool call shows the command',() => {
  assert.deepEqual(asked({subject:command()}),{text:'Allow this?',command:'rm -rf dist',choices});
  const {text,command:shown} = asked({description:'It clears the build.',subject:command({cwd:'/srv/other'})});
  assert.deepEqual([text,shown],['Allow this?\n\nIt clears the build.\n\nIn /srv/other','rm -rf dist']);
});

test('a permission without a subject, or with one that the app does not know, claims no command',() => {
  for (const subject of [undefined,null,{type:'network',host:'example.com'}]) {
    assert.deepEqual(asked({description:'It needs the network.',subject}),{text:'Allow this?\n\nIt needs the network.',choices});
  }
});

test('a permission for a tool call shows what the updates before it told',() => {
  const {conversation,update,prompt,agent,page} = chat();
  prompt('p1','Go');
  update('tool_call_update',{toolCallId:'c1',title:'bash',kind:'execute',status:'pending',rawInput:{command:['rm','a']}});
  agent(permission(1,{subject:{type:'tool_call',toolCall:{toolCallId:'c1'}}}));
  assert.deepEqual(waitsOf(conversation),{text:'Allow this?',command:'rm a',choices});
  page({id:1,result:conversation.request.answer('Yes')});

  // Nobody told of this call before.
  agent(permission(2,{subject:{type:'tool_call',toolCall:{toolCallId:'c2',title:'Edit a.js',kind:'edit',rawInput:{command:'insert'}}}}));
  assert.deepEqual(waitsOf(conversation),{text:'Allow this?',about:'Edit a.js',choices});
  assert.equal(conversation.turns[0].tools.length,2);
  page({id:2,result:conversation.request.answer('No')});
  assert.equal(conversation.turns[0].tools[1].cancelled,'Denied');

  agent(permission(3,{subject:{type:'tool_call',toolCall:{toolCallId:'c3',title:'Remote',rawInput:{command:'reboot'}}}}));
  assert.equal(waitsOf(conversation).about,'Remote\nreboot');
});

test('a question with a link closes when the user did what it asks for',() => {
  const {conversation,prompt,agent,page} = chat();
  prompt('p1','Sign in');
  agent(link);
  assert.deepEqual(waitsOf(conversation),{text:'Sign in https://example.com/in',answers:['Cancel','Continue']});
  agent({method:'elicitation/complete',params:{elicitationId:'another'}});
  assert.ok(waitsOf(conversation));
  agent({method:'elicitation/complete',params:{elicitationId:'e1'}});
  assert.equal(waitsOf(conversation),undefined);
  assert.equal(conversation.turns[0].working,true);
  assert.deepEqual(conversation.takeOwed(),[{id:'q',result:{action:'accept'}}]);
  assert.deepEqual(conversation.takeOwed(),[],'the agent gets one answer');
  page({id:'q',result:{action:'accept'}});
  assert.equal(conversation.turns[0].responses.length,0);
});

test('a request that the agent takes back closes, and the next one shows',() => {
  const {conversation,update,prompt,agent} = chat();
  prompt('p1','Go');
  update('tool_call_update',{toolCallId:'c1',title:'rm a',kind:'execute',status:'pending'});
  agent(permission(1,{subject:{type:'tool_call',toolCall:{toolCallId:'c1'}}}));
  agent(link);
  agent(cancel(1));
  assert.equal(waitsOf(conversation).text,'Sign in https://example.com/in');
  assert.equal(conversation.turns[0].tools[0].cancelled,undefined,'nobody denied it');
  agent(cancel('q'));
  assert.equal(waitsOf(conversation),undefined);
  assert.equal(conversation.turns[0].working,true);
  assert.deepEqual(conversation.takeOwed(),[{id:1,result:{outcome:{outcome:'cancelled'}}},{id:'q',result:{action:'cancel'}}]);
  agent(cancel('q'));
  assert.deepEqual(conversation.takeOwed(),[]);
});

test('a dialog of an extension that ends while the agent rests does not start its work',() => {
  const {conversation,update,prompt,agent} = chat();
  prompt('p1','Go');
  update('state_update',{state:'running'});
  update('state_update',{state:'idle',stopReason:'end_turn'});
  agent({id:'d',method:'elicitation/create',params:{mode:'form',message:'Go on?',requestedSchema:{properties:{answer:{type:'boolean'}}}}});
  assert.ok(waitsOf(conversation));
  agent(cancel('d'));
  assert.deepEqual([waitsOf(conversation),conversation.turns[0].working,conversation.isBusy()],[undefined,false,false]);
});

test('a page that opens later gives the answer that is missing, and no second one',() => {
  const ask = {direction:'from_agent',message:link},end = {direction:'from_agent',message:cancel('q')};
  const answer = {direction:'to_agent',message:{id:'q',result:{action:'cancel'}}},at = line => ({time:'2026-01-01T10:00:00Z',...line});
  const owedAfter = (...lines) => {
    const {conversation} = chat();
    conversation.takePast(lines.map(at));
    return conversation.takeOwed();
  };
  assert.deepEqual(owedAfter(ask,end),[{id:'q',result:{action:'cancel'}}]);
  assert.deepEqual(owedAfter(ask,end,answer),[]);
  assert.deepEqual(owedAfter(ask,end,{direction:'host',text:'Exited: exit status: 0'}),[]);
});

test('a question of a kind that the app does not know can only be cancelled',() => {
  const {conversation,prompt,agent} = chat();
  prompt('p1','Go');
  agent({id:'x',method:'elicitation/create',params:{mode:'scan',message:'Show your card'}});
  assert.deepEqual(waitsOf(conversation),{text:'Show your card',answers:['Cancel']});
  assert.deepEqual(conversation.request.answer('Cancel'),{action:'cancel'});
});

test('a field with the mark for a long text has a field of its own that begins with the text of the agent',() => {
  const {conversation,prompt,agent} = chat();
  const editor = (id, field) => ({id,method:'elicitation/create',params:{message:'Notes',requestedSchema:{properties:{answer:{type:'string',...field}}}}});
  const long = {_meta:{'app.circus/multiline':true}};
  prompt('p1','Go');
  agent(editor('e',{...long,default:'One\nTwo'}));
  assert.deepEqual(waitsOf(conversation),{text:'Notes',answers:[],field:{id:'e/answer',text:'One\nTwo'}});
  assert.deepEqual(conversation.request.answer('One\n\nThree\n'),{action:'accept',content:{answer:'One\n\nThree\n'}});
  agent(cancel('e'));
  agent(editor('short',{}));
  assert.deepEqual(waitsOf(conversation),{text:'Notes',answers:[]});
  agent(cancel('short'));
  agent(editor('list',{...long,enum:['A','B']}));
  assert.deepEqual(waitsOf(conversation),{text:'Notes',answers:['A','B']});
});
