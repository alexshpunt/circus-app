// The search over the icons for chats and projects: every icon has words, and its words find it.
import lines from '../src/minimal-icons.js';
import glyphs from '../src/themes/glyph-sets.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = name => readFileSync(new URL(`../src/sidebar/${name}.js`,import.meta.url),'utf8');
const {iconWords,iconGroups,findIcons,iconSheet} = new Function(['chat-icons','icon-words','icon-library'].map(read).join('\n')
  + '\nreturn {iconWords,iconGroups,findIcons,iconSheet}')();
const names = Object.values(iconGroups).flat();

test('every icon has words in English and in Russian',() => {
  assert.deepEqual(Object.keys(iconWords).sort(),[...names].sort());
  for (const [name,words] of Object.entries(iconWords)) assert.match(words,/^[a-z ]+\|[а-я ]+$/,name);
});
test('every icon is found by its name and by each of its words',() => {
  for (const name of names) for (const word of [name,...iconWords[name].split(/[ |]/)]) assert.ok(findIcons(word).includes(name),`${name}: ${word}`);
});
test('the names come before the other words, and all words count',() => {
  assert.equal(findIcons('chart')[0],'Bar chart');
  assert.deepEqual(findIcons('gift'),['Gift','Gift card']);
  assert.equal(findIcons('ДЕНЬГ')[0],'Vault');
  assert.deepEqual(findIcons('щит аудит'),['Checked shield']);
  assert.deepEqual(findIcons('wi-fi'),findIcons('wifi'));
  assert.deepEqual(findIcons('шестерёнка'),['Settings']);
  assert.deepEqual(findIcons('zzzz'),[]);
});
test('each icon in the sheet has gradients of its own',() => {
  const sheet = iconSheet(),ids = [...sheet.matchAll(/ id="(.*?)"/g)].map(([,id]) => id);
  assert.equal(new Set(ids).size,ids.length);
  for (const [,id] of sheet.matchAll(/url\(#(.*?)\)/g)) assert.ok(ids.includes(id),id);
});

test('each icon has a character in each set, and no two icons of the library share one',() => {
  const {logos,...sets} = glyphs,keyOf = name => name.replace(/([a-z])([A-Z])/g,'$1-$2').toLowerCase().replace(/[^a-z0-9]+/g,'-');
  const own = Object.keys(lines).filter(name => name !== 'library');
  for (const [set,drawings] of Object.entries(sets)) {
    for (const name of [...own,...names]) assert.match(drawings[keyOf(name)] ?? '',/^[Mm]/,`${set}: ${name} needs a row in tools/glyphs/names.txt`);
    assert.equal(new Set(names.map(name => drawings[keyOf(name)])).size,names.length,set);
  }
});

test('each library icon has its own Minimal drawing',() => {
  assert.deepEqual(Object.keys(lines.library).sort(),[...names].sort());
  const drawings = names.map(name => lines.library[name]);
  for (const drawing of drawings) assert.match(drawing,/^</);
  assert.equal(new Set(drawings).size,names.length);
});
