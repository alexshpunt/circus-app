// Every text takes a text style of the UI kit, and nothing writes a size of its own. Run: node --test checks/text-sizes.test.mjs
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const src = join(import.meta.dirname,'../src');
const SIZE = /\bfont(?:-size)?\s*:\s*(?:(?:italic|bold|\d00)\s+)*[\d.]+(?:px|r?em|pt)/g;
const body = readFileSync(join(src,'kit.css'),'utf8').match(/--font-body: (\S+)/)[1];

// What is not text of the interface keeps its sizes: [file, number of sizes, reason].
const EXCEPTIONS = [
  ['frame.html',2,'the headings of a written text, as Markdown has them'],
  ['panels/panels.css',1,'the heading of a document'],
  ['export/page.js',2,'the exported file is a page of its own without the UI kit: its body and its heading'],
  ['embeds/page.js',1,'a page in an answer is a frame of its own without the UI kit'],
  ['files/styles.js',5,'a spreadsheet has the sizes of its file'],
  ['document-review/pricing.css',7,'a sample page, not a part of the interface'],
  ['built-in/browser/styles.js',6,'a sample web site, not a part of the interface'],
  ['built-in/terminals/example.js',1,'a sample of a terminal'],
  ['states/world.js',1,'a sample web site, not a part of the interface'],
  ['review/bar.css',3,'the windows of other programs around the prototype'],
  ['desktop.html',1,'the desktop around the prototype'],
  ['document-review/picture.css',1,'an emoji'],
  ['built-in/annotations/popup-styles.js',1,'an emoji'],
  ['built-in/annotations/styles.js',1,'an emoji'],
  ['built-in/emoji/styles.js',1,'an emoji'],
  ['editor/format.css',4,'signs that are the icons of the format bar'],
  ['kit.js',1,'a letter in the place of a logo'],
  ['chevron.js',1,'a sign: the chevron of Terminal'],
  ['themes/terminal.css',1,'a picture of letters: the tent and the clown of Terminal'],
];

test('only what is not text of the interface has a size of its own',() => {
  const allowed = {}, found = {};
  for (const [file,count] of EXCEPTIONS) allowed[file] = (allowed[file] ?? 0) + count;
  for (const file of readdirSync(src,{recursive:true}).map(name => name.replaceAll('\\','/'))) {
    // The pages and the files that a state shows are samples.
    if (!/\.(css|js|html)$/.test(file) || /vendor|creative-studio|^states\/catalog\//.test(file)) continue;
    const sizes = readFileSync(join(src,file),'utf8').match(SIZE);
    if (sizes) found[file] = sizes.length;
  }
  assert.deepEqual(found,allowed,'Take font:var(--font-body), --font-title, --font-large or --font-code, see "Text styles" in docs/design.md. If you removed an exception, lower its number here.');
});

test('a page without the UI kit repeats its text style',() => {
  for (const file of ['export/page.js','embeds/page.js']) assert.ok(readFileSync(join(src,file),'utf8').includes(`font:${body} `),`${file} must have ${body}, as --font-body in kit.css`);
});
