// The tokens and the cost of a chat, as its agent tells them. Run: node --test checks/real-spending.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';

const createConversation = load('real/conversation');
const createPayer = load('real/payer');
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

test('Claude Code says after each reply who pays, and only while the user looks',async () => {
  const settled = () => new Promise(resolve => setImmediate(resolve));
  let kind = 'account',asked = 0,drawings = 0;
  const now = createPayer({changed:() => {drawings++},ask:async () => {
    asked++;
    if (!kind) throw new Error('The agent is gone');
    return {state:'authenticated',accounts:[{label:'ada@example.com',active:true,_meta:{claudeCode:{kind}}}]};
  }});
  assert.equal(now(undefined,true),undefined);
  now({cost},false);
  assert.equal(asked,0);
  const shows = async wanted => {
    const spent = {cost:{...cost}};
    now(spent,true);
    await settled();
    assert.deepEqual(now(spent,true),{...spent,subscription:wanted});
  };
  await shows(true);
  await shows(true);
  assert.deepEqual([asked,drawings],[2,1]);
  kind = 'api_key';
  await shows(false);
  kind = 'gateway';
  await shows(undefined);
  kind = 'account';
  await shows(true);
  kind = undefined;
  await shows(undefined);
});
