// The role of each part of a code block. The colors of the roles are in kit.css.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const source = readFileSync(new URL('../src/steps/highlight.js',import.meta.url),'utf8');
const esc = text => text.replace(/&/g,'&amp;').replace(/</g,'&lt;');
const blockHtml = new Function('esc',source + ';return blockHtml')(esc);
const roles = (text, language) => Object.fromEntries([...blockHtml(text,language).matchAll(/<span class="([\w-]+)">(.*?)<\/span>/g)].map(([,role,part]) => [part,role]));

test('a script has a role for words, constants, numbers, calls and types',() => {
  assert.deepEqual(roles('const a = pay(5, true, new Client("x")); // why','javascript'),
    {const:'k',pay:'code-call',5:'code-number',true:'code-constant',new:'k',Client:'code-type','"x"':'s','// why':'code-note'});
});
test('the keys of JSON differ from its texts',() => {
  assert.deepEqual(roles('{"name": "shop"}','json'),{'"name"':'code-key','"shop"':'s'});
});
test('CSS, HTML and shell have their own roles',() => {
  assert.equal(roles('.a { color: red }','css').color,'code-property');
  assert.equal(roles('<p class="a">','html')['&lt;p'],'code-name');
  assert.equal(roles('npm test','bash').npm,'code-name');
});
test('the text of a block stays as it is',() => {
  const text = 'if (a < b && c) return `<i>${d("&")}</i>`;';
  assert.equal(blockHtml(text,'ts').replace(/<\/?span[^>]*>/g,''),esc(text));
});
test('an unknown language and a very long block stay plain',() => {
  for (const args of [['a = 1','python'],['a = 1',''],['a();'.repeat(5000),'js']]) assert.equal(blockHtml(...args),'');
});
