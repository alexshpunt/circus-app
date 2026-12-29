// What the tooltip of a chat says about its agent. Run: node --test checks/agent-words.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';

const {agentOf,fact} = load('agents/state');
const turn = (texts, more) => ({responses:texts.map(text => ({text})),...more});

test('the last words are one line without Markdown, code and tags',() => {
  const {said} = agentOf(turn(['Old.','## Done\n\nThe **total** is in [the file](a.md):\n\n- one\n\n```js\nlet x = 1;\n```\n<img src="a.gif" alt="Party">![A chart](a.png)']));
  assert.equal(said,'Done The total is in the file: one');
});
test('a text that the agent still writes does not count, and neither does one with only code',() => {
  assert.equal(agentOf(turn(['I look for the cause.','I fou'],{working:true,streaming:true})).said,'I look for the cause.');
  assert.equal(agentOf(turn(['I look for the cause.','```js\nlet x = 1;\n```'])).said,'I look for the cause.');
  assert.equal('said' in agentOf(turn(['```html live\n<b>It is not finished'])),false);
});
test('a question in a reply is known by its words',() => {
  const {said,question} = agentOf(turn(['Two ways.\n\n```question\nWhich **one**?\n- A\n- B\n```']));
  assert.deepEqual([said,question],['Two ways.','Which one?']);
});
test('the words are short, also after a very long text',() => {
  assert.equal(agentOf(turn(['word '.repeat(10_000)])).said.length,300);
});
test('the sidebar gets the task and not the command',() => {
  const agent = agentOf(turn([],{working:true}),{step:'Running rg -c x a.out; head -1 a.out',task:'Running a command'});
  assert.equal(fact(agent),'Running a command');
});
