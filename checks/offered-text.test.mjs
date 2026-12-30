// A text of an extension for the message field comes once and never over what the user wrote.
// Run: node --test checks/offered-text.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { openChat,user } from './lib/chat-host.mjs';

const at = minute => `2026-01-01T10:${String(minute).padStart(2,'0')}:00Z`;
const given = (minute, text) => ({time:at(minute),direction:'from_agent',message:{method:'_app.circus/draft',params:{sessionId:'s1',text}}});
const prompt = (minute, _meta) => ({time:at(minute),direction:'to_agent',message:{id:'p' + minute,method:'session/prompt',params:{sessionId:'s1',prompt:[],...(_meta && {_meta})}}});

/** A page with a field that has this text. Returns the texts that came into it too. */
async function openPage({past = [],offered,field = ''} = {}) {
  const placed = [];
  const page = openChat({session:'s1',offered},{past,replay:[],page:() => ({updates:[user('u1','Go')]}),ui:{offered() {},place(text) {
    if (field) return false;
    placed.push(text);
    return true;
  }}});
  await page.chat.restore();
  return {...page,placed,give:text => page.say('from_agent',{method:'_app.circus/draft',params:{text}})};
}
const NEVER = {time:''};

test('an empty field gets the text, and nothing waits',async () => {
  const {chat,placed,give} = await openPage();
  give('Go on with the plan');
  assert.deepEqual([placed,chat.offered.waiting()],[['Go on with the plan'],'']);
});

test('next to a text of the user it waits, the next one takes its place, and an empty one takes it back',async () => {
  const {chat,placed,give} = await openPage({field:'My own words'});
  give('First');
  give('Second');
  assert.deepEqual([placed,chat.offered.waiting()],[[],'Second']);
  give('');
  assert.equal(chat.offered.waiting(),'');
});

test('a text that waits is there after a reload, and one that the user took or dismissed is not',async () => {
  const past = [given(1,'Go on')],first = await openPage({past,offered:NEVER,field:'Mine'});
  assert.equal(first.chat.offered.waiting(),'Go on');
  const second = await openPage({past,offered:first.chat.save().offered});
  assert.deepEqual([second.placed,second.chat.offered.waiting()],[[],'Go on'],'also an empty field does not get it without the user');
  second.chat.offered.drop();
  const third = await openPage({past,offered:second.chat.save().offered});
  assert.deepEqual([third.placed,third.chat.offered.waiting()],[[],'']);
});

test('a page gets the last text that came without it',async () => {
  const past = [given(1,'Old'),given(2,'Newer'),given(3,'Newest')];
  assert.deepEqual((await openPage({past,offered:{time:at(1),text:''}})).placed,['Newest']);
  assert.deepEqual((await openPage({past,offered:{time:at(3),text:''}})).placed,[]);
});

test('a text from before the last message of the user does not come any more',async () => {
  assert.deepEqual((await openPage({past:[given(1,'Old'),prompt(2)],offered:NEVER})).placed,[]);
  const fromAgent = prompt(2,{'app.circus/fromCore':true});
  assert.deepEqual((await openPage({past:[given(1,'Still new'),fromAgent],offered:NEVER})).placed,['Still new']);
});

test('nothing comes from the past when nobody knows what the user saw',async () => {
  const {chat,placed} = await openPage({past:[given(1,'Old')]});
  assert.deepEqual([placed,chat.save().offered.time],[[],at(1)]);
});
