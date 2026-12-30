// The prompts that an agent expects next, as the chat keeps them. Run: node --test checks/suggestions.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { chat,text } from './lib/told-chat.mjs';

const suggest = (update, ...prompts) => update('prompt_suggestions_update',{suggestions:prompts.map(prompt => ({prompt:[prompt].flat()}))});
/** The agent answered the first message and rests. */
function rested(own = chat()) {
  own.prompt('p1','Fix the gap');
  own.update('user_message',{messageId:'u1',content:[text('Fix the gap')]});
  own.update('agent_message',{messageId:'a1',content:[text('Done.')]});
  own.update('state_update',{state:'idle',stopReason:'end_turn'});
  return own;
}

test('each update replaces the suggestions, and an empty one takes them back',() => {
  const {conversation,update} = rested();
  suggest(update,text('Run the checks'),text('Show me the picture'));
  assert.deepEqual(conversation.suggestions,['Run the checks','Show me the picture']);
  suggest(update,text('Commit it'));
  assert.deepEqual(conversation.suggestions,['Commit it']);
  suggest(update);
  assert.deepEqual(conversation.suggestions,[]);
});

test('a suggestion can name a file, and one with other content is left out',() => {
  const {conversation,update} = rested();
  const file = {type:'resource_link',name:'plan [new].md',uri:'file:///work/app/plan (1).md'};
  suggest(update,[text('Go on with '),file],[text('Compare it with '),{type:'image',data:'AA==',mimeType:'image/png'}],text(' '));
  assert.deepEqual(conversation.suggestions,['Go on with [plan \\[new\\].md](<file:///work/app/plan (1).md>)']);
});

test('the suggestions go away with the next message',() => {
  const {conversation,update,prompt} = rested();
  suggest(update,text('Run the checks'));
  prompt('p2','Something else');
  assert.equal(conversation.suggestions,undefined);
  // The agent can tell new ones before its work ends, and they stay after it.
  update('user_message',{messageId:'u2',content:[text('Something else')]});
  suggest(update,text('Commit it'));
  update('state_update',{state:'idle',stopReason:'end_turn'});
  assert.deepEqual(conversation.suggestions,['Commit it']);
});

test('a message from another place ends them too',() => {
  const {conversation,update} = rested();
  suggest(update,text('Run the checks'));
  update('user_message',{messageId:'u2',content:[text('Typed in the terminal')]});
  assert.equal(conversation.suggestions,undefined);
});

/** The agent tells the conversation again, as after a restart of its host. */
function replay({agent,update,page}, more = []) {
  page({id:'r1',method:'session/resume',params:{sessionId:'s1',cwd:'/work/app',replayFrom:{type:'start'}}});
  update('user_message',{messageId:'u1',content:[text('Fix the gap')]});
  update('agent_message',{messageId:'a1',content:[text('Done.')]});
  for (const [kind,fields] of more) update(kind,fields);
  agent({id:'r1',result:{}});
}

test('a replay does not tell them, so they stay when nothing came after them',() => {
  const same = rested();
  suggest(same.update,text('Run the checks'));
  replay(same);
  assert.deepEqual(same.conversation.suggestions,['Run the checks']);

  const later = rested();
  suggest(later.update,text('Run the checks'));
  replay(later,[['user_message',{messageId:'u2',content:[text('Typed elsewhere')]}]]);
  assert.equal(later.conversation.turns.length,2);
  assert.equal(later.conversation.suggestions,undefined);
});
