// The address or file below the pointer in a terminal: whole, and without the text around it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {linkIn} = require('../src/built-in/terminals/links.js'),{createLook} = require('../src/built-in/terminals/paths.js');

/** A terminal of cols columns. lines: each breaks into rows as in a terminal. past: so many rows are above the screen. */
function terminal(lines, {cols = 40,past = 0} = {}) {
  const rows = [];
  for (const line of lines) {
    const cells = (Array.isArray(line) ? line : [line]).flatMap(part => {
      const {text,uri} = typeof part === 'string' ? {text:part} : part;
      return [...text].flatMap(sign => {
        const cell = {char:sign.codePointAt(0),width:/[\u3000-\u9fff\u{1f300}-\u{1faff}]/u.test(sign) ? 2 : 1,linkUri:uri};
        return cell.width === 2 ? [cell,{char:0,width:0}] : [cell];
      });
    });
    do rows.push({cells:cells.splice(0,cols),wrapsToNext:cells.length > 0}); while (cells.length);
  }
  const cellOf = (row, col) => row.cells[col] ?? {char:0,width:1};
  const above = back => rows[past - 1 - back];
  return {
    getScrollbackCount:() => past,getRows:() => rows.length - past,getCols:() => cols,
    getScrollbackLineLen:back => above(back).cells.length,
    getScrollbackCell:(back, col) => cellOf(above(back),col),getCell:(row, col) => cellOf(rows[past + row],col),
    getScrollbackRowMetadata:back => above(back),getRowMetadata:row => rows[past + row]
  };
}
const urlAt = (lines, row, col, size) => linkIn(terminal(lines,size),{row,col})?.url;

test('only the address is a link',() => {
  const lines = ['Local: http://localhost:5173/ ready'];
  assert.equal(urlAt(lines,0,7),'http://localhost:5173/');
  assert.equal(urlAt(lines,0,28),'http://localhost:5173/');
  assert.equal(urlAt(lines,0,6),undefined);
  assert.equal(urlAt(lines,0,29),undefined);
  assert.equal(urlAt(lines,0,39),undefined);
});

for (const [text,url] of [
  ['See https://example.com/a.','https://example.com/a'],
  ['(https://example.com/a)','https://example.com/a'],
  ['(https://example.com/a).','https://example.com/a'],
  ['https://example.com/a_(b)','https://example.com/a_(b)'],
  ['"https://example.com/?q=1&r=2",','https://example.com/?q=1&r=2'],
  ['│https://example.com/a│','https://example.com/a'],
  ['**https://example.com/a**','https://example.com/a']
]) test('the text around it is not a part: ' + text,() => assert.equal(urlAt([text],0,text.indexOf('https') + 2),url));

test('an address over several rows is whole from each of them',() => {
  const url = 'https://example.com/login?token=' + 'a1'.repeat(40),lines = ['Open this:',url,'Press ENTER'];
  for (const row of [1,2,3]) assert.equal(urlAt(lines,row,3),url);
  assert.equal(urlAt(lines,4,3),undefined);
  // The first part is already above the screen.
  for (const row of [1,2,3]) assert.equal(urlAt(lines,row,3,{past:2}),url);
  assert.deepEqual([...new Set(linkIn(terminal(lines),{row:2,col:0}).cells.map(cell => cell.row))],[1,2,3]);
});

test('two rows of two lines do not join',() => {
  const full = 'https://example.com/'.padEnd(40,'x');
  assert.equal(urlAt([full,'next'],0,3),full);
});

test('wide signs before it do not move it',() => {
  const lines = ['日本 🎪 https://example.com/a'];
  assert.equal(urlAt(lines,0,8),'https://example.com/a');
  assert.equal(urlAt(lines,0,7),undefined);
});

test('words can have an address behind them, but only one of the web',() => {
  const lines = [['Read ',{text:'the notes',uri:'https://example.com/notes'},' or ',{text:'run',uri:'file:///etc/passwd'}]];
  assert.equal(urlAt(lines,0,6),'https://example.com/notes');
  assert.equal(linkIn(terminal(lines),{row:0,col:6}).cells.length,9);
  assert.equal(urlAt(lines,0,19),undefined);
});


const namesAt = (line, word, size) => linkIn(terminal([line],size),{row:0,col:line.indexOf(word)})?.names;
for (const [line,word,...names] of [
  ['  modified:   src/pay.js','pay','src/pay.js'],
  ['src/pay.js:12:5: error: no name','pay','src/pay.js:12:5'],
  ['src/pay.js:12:const a = 1','pay','src/pay.js:12'],
  ['src/pay.js:import a','pay','src/pay.js'],
  ['src/pay.ts(12,5): error','pay','src/pay.ts'],
  ['   --> src/main.rs:4:9','main','src/main.rs:4:9'],
  ['at run (/home/ada/shop/pay.js:3:1)','pay','/home/ada/shop/pay.js:3:1'],
  ['wrote ~/notes.md.','notes','~/notes.md'],
  ['C:\\shop\\pay.js:12','pay','C:\\shop\\pay.js:12'],
  ['--config=tools/a.json','tools','tools/a.json'],
  ['+++ b/src/pay.js','pay','b/src/pay.js','src/pay.js'],
  ['readme.md  src/','src','src/'],
  ['readme.md  src/','readme','readme.md']
]) test('a path in the output: ' + line,() => assert.deepEqual(namesAt(line,word),names));

test('a word without a folder and an extension, and the text around a path, name no file',() => {
  for (const [line,word] of [['npm test','test'],['src/pay.js:12:const','const'],['--config=a.json','config'],['took 1.5 s','1.5'],['../..','..']]) assert.equal(namesAt(line,word),undefined,line);
});

test('a program can put a file behind its words',() => {
  const names = uri => linkIn(terminal([[{text:'pay',uri}]]),{row:0,col:1})?.names;
  assert.deepEqual(names('file://workstation/home/ada/my%20shop/pay.js#L12'),['/home/ada/my shop/pay.js:12']);
  assert.deepEqual(names('file:///C:/shop/pay.js'),['C:/shop/pay.js']);
});

test('the disk is asked once for a moment, in the folder of the terminal, and never for another machine',async () => {
  const asked = [],here = {folder:'/shop/'};
  let changes = 0;
  const look = createLook({files:{find:async paths => { asked.push(paths); return paths[0].endsWith('a.js') ? {path:paths[0]} : undefined; }},terminal:() => here,changed() { changes++; }});
  assert.equal(look(['a.js']).file,undefined);
  await look(['a.js']).done;
  assert.deepEqual(look(['a.js']).file,{path:'/shop/a.js'});
  await look(['/b.js']).done;
  assert.deepEqual([asked,changes],[[['/shop/a.js'],['/b.js']],1]);
  here.isElsewhere = true;
  assert.deepEqual(look(['a.js']),{});
});
