// What a voice says of an answer: src/built-in/voice/spoken-words.js.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import test from 'node:test';

const spokenWords = createRequire(import.meta.url)('../src/built-in/voice/spoken-words.js');

test('a voice gets the words without code, pictures, addresses and signs', () => {
  const answer = [
    '## Result','','The button works ✅. See [the code](src/a.js:12) and `node <x> run`.','',
    '```js','pay()','```','','![the window](/tmp/a.png)','',
    '| Part | State |','|---|:--|','| tests | *passed* |','',
    '- [ ] first_item of __the__ list','1. second item','',
    'This line was','broken by hand: <https://example.com/page>','---','<details><summary>More</summary></details>'
  ].join('\n');
  assert.equal(spokenWords(answer),[
    'Result.','The button works. See the code and node <x> run.','Part, State.','tests, passed.',
    'first_item of the list.','1. second item.','This line was broken by hand:','More.'
  ].join('\n'));
});

test('a voice reads the question of an agent with its options', () => {
  const answer = ['Done.','```question','Where do we keep drafts?','For now: here','- In the host | one place (recommended)','- In the page | as now','```'].join('\n');
  assert.equal(spokenWords(answer),'Done.\nWhere do we keep drafts?\nIn the host, one place (recommended).\nIn the page, as now.');
});

test('an answer of only code has no words', () => {
  assert.equal(spokenWords('```html live\n<p>hello</p>\n```\n\n![x](x.png)\n\n```\nunclosed'),'');
});
