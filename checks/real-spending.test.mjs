// The tokens and the cost of a chat, as its agent tells them. Run: node --test checks/real-spending.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';

const createConversation = load('real/conversation');
const time = '2026-01-01T10:00:00Z';

function start() {
  const conversation = createConversation({now:() => Date.parse(time)});
  const send = (direction, message) => conversation.take({time,direction,message});
  const tell = fields => send('from_agent',{method:'session/update',params:{sessionId:'s1',update:{sessionUpdate:'usage_update',used:10,size:100,...fields}}});
  return {conversation,send,tell};
}
const cumulativeUsage = {totalTokens:120,inputTokens:100,outputTokens:20,cachedReadTokens:60,cachedWriteTokens:5};
const cost = {amount:.5,currency:'USD'};
const tokens = {input:100,cached:60,output:20};

test('each report replaces the one before it',() => {
  const {conversation,tell} = start();
  tell({cumulativeUsage,cost});
  assert.deepEqual(conversation.spent,{tokens,cost,subscription:undefined});
  tell({cumulativeUsage:{...cumulativeUsage,outputTokens:30},cost:{...cost,amount:.7}});
  assert.deepEqual(conversation.spent,{tokens:{...tokens,output:30},cost:{...cost,amount:.7},subscription:undefined});
});

test('a field that is missing stays, and null clears it',() => {
  const {conversation,tell} = start();
  tell({cumulativeUsage,cost});
  tell({});
  assert.deepEqual([conversation.spent.tokens,conversation.spent.cost],[tokens,cost]);
  tell({cost:null});
  assert.deepEqual([conversation.spent.tokens,conversation.spent.cost],[tokens,undefined]);
});

test('the word about the subscription goes with each report',() => {
  const {conversation,tell} = start(),about = value => ({cost,_meta:{'app.circus/subscription':value}});
  tell(about(true));
  assert.equal(conversation.spent.subscription,true);
  tell(about(false));
  assert.equal(conversation.spent.subscription,false);
  tell({cost});
  assert.equal(conversation.spent.subscription,undefined);
});

test('the numbers stay when the agent tells the conversation again without them',() => {
  const {conversation,send,tell} = start();
  tell({cumulativeUsage,cost});
  send('to_agent',{id:'r1',method:'session/resume',params:{sessionId:'s1',cwd:'/work/app',replayFrom:{type:'start'}}});
  send('from_agent',{method:'session/update',params:{sessionId:'s1',update:{sessionUpdate:'replay_complete'}}});
  send('from_agent',{id:'r1',result:{}});
  assert.deepEqual(conversation.spent.tokens,tokens);
});
