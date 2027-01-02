// The address below the pointer in a terminal: whole, and without the text around it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {linkIn} = createRequire(import.meta.url)('../src/built-in/terminals/links.js');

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
