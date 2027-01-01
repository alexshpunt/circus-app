// Style rules that make the browser style a whole chat again for each new step. Run: node --test checks/style-rules.test.mjs
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const src = join(import.meta.dirname,'../src');
const HAS = String.raw`:has\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)`;
// :has() and then a part that fits every element, such as .row:has(.icon)>:first-child.
const FITS_ALL = new RegExp(HAS + String.raw`\)*\s*(?:[>+~]\s*|\s)(?:\*|:(?!:|is\(\.))`,'g');
// The whole chat is in #main. A search in it without a fixed depth reads each element of the chat.
const SEARCHES_CHAT = /#(?:main|chat|activity):has\((?!>[^\s()]+(?:>[^\s()]+(?:\([^()]*\))?)*(?:\([^()]*\))*\))/g;

const rules = pattern => readdirSync(src,{recursive:true}).map(name => name.replaceAll('\\','/'))
  .filter(file => /\.(css|js|html)$/.test(file) && !/vendor|creative-studio/.test(file))
  .flatMap(file => [...readFileSync(join(src,file),'utf8').matchAll(pattern)].map(([rule]) => file + ': ' + rule));

test('the patterns find the slow rules and leave the fast ones',() => {
  for (const rule of ['.a:has(>[b=true])>:first-child','.a:has(>.b form:not([hidden]))>:nth-child(2)','.a:has(.b) *']) assert.match(rule,new RegExp(FITS_ALL.source),rule);
  for (const rule of ['.a>:first-child:has(~.b)','.a:has(.b)>.c','.a:has(.b)::before','.a:has(.b):hover','.a:has(.b)>:is(.c,.d)']) assert.doesNotMatch(rule,new RegExp(FITS_ALL.source),rule);
  for (const rule of ['#main:has(.b)','#main:has(>.a .b)','#main:has(#b:not([hidden]))']) assert.match(rule,new RegExp(SEARCHES_CHAT.source),rule);
  for (const rule of ['#main:has(>.a>.b)','#main:has(>.a>#b:not([hidden]))']) assert.doesNotMatch(rule,new RegExp(SEARCHES_CHAT.source),rule);
});

test('no rule styles the whole chat again for one new element',() => {
  assert.deepEqual(rules(FITS_ALL),[],'Put :has() on the element that changes, such as .row>:first-child:has(~.icon), or name the element after it by its class. See "Long chats" in docs/architecture.md.');
  assert.deepEqual(rules(SEARCHES_CHAT),[],'Give each step from #main its own >, such as #main:has(>.dockwrap>.name), or set a class on #main.');
});
