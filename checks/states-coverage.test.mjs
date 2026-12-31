// The gate of the states: which code no state ran, and which part of it draws. Run: node --test checks/states-coverage.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {createCoverage} from './lib/coverage.mjs';
import {drawing,isExcused,needsStates,readChanges} from './lib/uncovered.mjs';

const CARD = `// A card.
module.exports = function createCard(ready) {
  const card = document.createElement('section');
  if (ready) return showReady(card);
  card.textContent = 'The update did not start';
  return card;
};
`;
/** The coverage of a page with this script, where these parts did not run. */
function ran(source, ...missed) {
  const coverage = createCoverage();
  coverage.addScripts([{source,functions:[{ranges:[{startOffset:0,endOffset:source.length,count:1},
    ...missed.map(part => ({startOffset:source.indexOf(part),endOffset:source.indexOf(part) + part.length,count:0}))]}]}]);
  return coverage;
}

test('a part that did not run is found in the file, also when the page has other files around it',() => {
  const page = 'const other = 1;\n' + CARD.replace('// A card.\n','') + 'const last = 2;\n';
  assert.deepEqual(ran(page,"card.textContent = 'The update did not start';").missing(CARD),[{line:5,text:"card.textContent = 'The update did not start';"}]);
});

test('a part that ran in one of several pages is not missing',() => {
  const coverage = ran(CARD,'return showReady(card);');
  coverage.addScripts([{source:CARD,functions:[{ranges:[{startOffset:0,endOffset:CARD.length,count:1}]}]}]);
  assert.deepEqual(coverage.missing(CARD),[]);
});

test('the parts of a run on several machines give one result',() => {
  const [one,two] = ['return showReady(card);',"card.textContent = 'The update did not start';"].map(part => ran(CARD,part,'return card;')),whole = createCoverage();
  for (const part of [one,two]) whole.add(part.save());
  assert.deepEqual(whole.missing(CARD).map(({text}) => text),['return card;']);
});

test('a file that begins like another one is not mistaken for it',() => {
  const start = "const menu = require('row-menu');\nconst place = require('at-pointer');\n",one = start + Array.from({length:12},(_, index) => `const one${index} = 'number ${index}';`).join('\n'),
    two = start + Array.from({length:12},(_, index) => `const two${index} = 'number ${index}';`).join('\n');
  assert.deepEqual(ran(one + '\n' + two,"'number 11';\nconst menu").missing(two),[]);
  assert.deepEqual(ran(one + '\n' + two,"const two3 = 'number 3';").missing(two),[{line:6,text:"const two3 = 'number 3';"}]);
});

test('a copy of the file in a string did not run',() => {
  const coverage = ran(CARD,"card.textContent = 'The update did not start';"),holder = `const page = ${JSON.stringify(CARD)};`;
  coverage.addScripts([{source:holder,functions:[{ranges:[{startOffset:0,endOffset:holder.length,count:1}]}]}]);
  assert.deepEqual(coverage.missing(CARD).map(({line}) => line),[5]);
});

test('a file that no page has gives nothing',() => assert.equal(ran('const something = 1;').missing(CARD),undefined));

test('a rule that no element used is missing, but not one for the mouse',() => {
  const sheet = '.card{display:grid;padding:8px}\n.card.failed{color:var(--red)}\n.card:hover{background:var(--hover)}\n@media (prefers-reduced-motion:reduce){.card{transition:none}}\n@keyframes come{from{opacity:0}to{opacity:1}}\n',coverage = createCoverage();
  coverage.addStyles([{text:sheet,ranges:[{start:0,end:sheet.indexOf('\n')}]}]);
  assert.deepEqual(coverage.missing(sheet).map(({line}) => line),[2]);
});

test('only code that draws needs a state',() => {
  const drawn = text => drawing([{line:1,text}],false).length === 1;
  for (const text of ["button.textContent = 'Retry'",'return `<b class="name">${name}</b>`',"failed('The agent is gone')",'row.hidden = true']) assert.ok(drawn(text),text);
  for (const text of ['throw error','return cache.get(id)',"if (type === 'update') return"]) assert.ok(!drawn(text),text);
  assert.equal(drawing([{line:1,text:'.card.failed{color:red}'}],true).length,1);
  assert.ok(needsStates('updates/index.js') && !needsStates('updates/watcher.mjs') && !needsStates('review/bar.js') && !needsStates('tasks/samples.js'));
});

test('the changed lines come from the diff, and a line can say why it has no state',() => {
  const changes = readChanges('diff --git a/src/a.js b/src/a.js\n--- a/src/a.js\n+++ b/src/a.js\n@@ -3 +3,2 @@ x\n+one\n+two\n@@ -9,2 +10,0 @@\n-gone\n--- a/src/b.js\n+++ /dev/null\n@@ -1 +0,0 @@\n');
  assert.deepEqual([...changes].map(([file,lines]) => [file,[...lines]]),[['a.js',[3,4]]]);
  const source = 'one();\n// No state: only Windows can draw it.\ntwo();\nthree();';
  assert.deepEqual([1,2,3,4].map(line => isExcused(source,line)),[false,true,true,false]);
});
