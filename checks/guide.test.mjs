// The user guide of `circus guide` names only what the app has. When a name or a key changes, change the page too.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = path.resolve(import.meta.dirname,'..'),guide = path.join(root,'src/built-in/guide'),pages = path.join(guide,'pages');
const read = file => fs.readFileSync(file,'utf8');
const names = fs.readdirSync(pages);
const sources = fs.readdirSync(path.join(root,'src'),{recursive:true,withFileTypes:true})
  .filter(file => file.isFile() && /\.(js|html|mjs|ts)$/.test(file.name)).map(file => path.join(file.parentPath,file.name))
  .filter(file => !file.startsWith(guide) && !/samples?\b|example|vendor/.test(path.relative(root,file))).map(read).join('\n');
// A text of the app stands between quotes or tags. A name such as "Settings" can also begin a longer text, so only the whole one counts.
const isInApp = name => ["'",'"','`','>'].some(start => ["'",'"','`','<',' <','…'].some(end => sources.includes(start + name + end)));
const KEY = /(?:(?:Ctrl|Alt|Shift)\+)+(?:[A-Z][a-z]*|[0-9,+-])|\bF\d+\b/g;

for (const file of names) test(`the page ${file} is complete and names only what the app has`,() => {
  const text = read(path.join(pages,file)),[first,title,empty,about,after] = text.split('\n');
  const described = first.match(/^<!-- Describes: (.+) -->$/)?.[1].split(', ');
  assert.ok(described,'the first line names the files that the page describes');
  for (const place of described) assert.ok(fs.existsSync(path.join(root,place)),place);
  assert.match(title,/^# \S/);
  assert.ok(!empty && about && !after,'one sentence about the page stands between two empty lines');
  const bold = file === 'missing.md' ? [] : [...text.matchAll(/\*\*(.+?)\*\*/g)].flatMap(([,name]) => name.replace(/\.$/,'').split(' → '));
  assert.deepEqual([...new Set(bold)].filter(name => !isInApp(name)),[]);
  assert.deepEqual([...new Set(text.match(KEY))].filter(key => !sources.includes(key) && !['Shift+Enter','Ctrl+Enter','Alt+Enter'].includes(key)),[]);
});
test('a page that another one names is there',() => {
  // "See the page archive." With an article it is a page of the app, such as "the page of an agent".
  for (const file of names) for (const [,name] of read(path.join(pages,file)).matchAll(/[Ss]ee the page ([a-z-]+)/g)) assert.ok(names.includes(name + '.md'),`${file}: ${name}`);
});
