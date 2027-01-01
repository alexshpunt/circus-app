// The role of each part of a code block. The colors of the roles are in kit.css.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {load} from './load-modules.mjs';

const source = readFileSync(new URL('../src/steps/highlight.js',import.meta.url),'utf8');
const esc = text => text.replace(/&/g,'&amp;').replace(/</g,'&lt;');
const blockHtml = new Function('esc','require',source + ';return blockHtml')(esc,load);
// The page around the chats has the rarer languages.
globalThis.window = {parent:{}};
new Function('window',readFileSync(new URL('../src/steps/vendor/highlight-languages.js',import.meta.url),'utf8'))(window.parent);
const {languageNamed,languageOf,languagePieces} = load('steps/languages');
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
  assert.equal(roles('<p class="a">','html').p,'code-name');
  assert.equal(roles('npm test','bash').npm,'code-name');
});
test('the text of a block stays as it is',() => {
  const text = 'if (a < b && c) return `<i>${d("&")}</i>`;';
  assert.equal(blockHtml(text,'ts').replace(/<\/?span[^>]*>/g,''),esc(text));
});
test('C#, Python and YAML have the same roles as a script',() => {
  assert.deepEqual(roles('def pay(order): # why\n  print("x", 5, None)','python'),
    {def:'k',pay:'code-call','# why':'code-note',print:'code-call','"x"':'s',5:'code-number',None:'code-constant'});
  const sharp = roles('public class Shop { int n = Pay("x"); Cart c = new Cart(); }','c#');
  assert.deepEqual([sharp.public,sharp.Shop,sharp.int,sharp.Pay,sharp.Cart,sharp['"x"']],['k','code-type','code-type','code-call','code-type','s']);
  assert.deepEqual(roles('name: shop # why\nlive: true','yaml'),{'name:':'code-key',shop:'s','# why':'code-note','live:':'code-key',true:'code-constant'});
});
test('a file has the language of its ending or of its name',() => {
  const files = {'src/Shop.cs':'cs','a/main.py':'py','deploy.yml':'yml','C:\\shop\\Dockerfile':'dockerfile','Dockerfile.dev':'dockerfile',Makefile:'makefile',
    'CMakeLists.txt':'cmake','.env':'ini','Cargo.toml':'toml','main.rs':'rs','App.vue':'xml','Lit.shader':'glsl','pay.test.ts':'script','run.sh':'shell','notes.txt':'',
    'data.unknown':'',LICENSE:'','':''};
  for (const [file,language] of Object.entries(files)) assert.equal(languageOf(file),language,file);
});
test('each language keeps the text, also an unfinished one',() => {
  languageNamed('haskell');
  const text = 'fn main() {\n  let a = "<b> ${x';
  const names = load('highlight').listLanguages();
  assert.ok(names.length > 190);
  for (const name of names) assert.equal(languagePieces(text,name).map(piece => piece.text).join(''),text,name);
});
test('an unknown language and a very long block stay plain',() => {
  for (const args of [['a = 1','nothing'],['a = 1','text'],['a = 1',''],['a();'.repeat(5000),'js']]) assert.equal(blockHtml(...args),'');
});
