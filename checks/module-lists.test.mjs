// The lists of the modules have one module in a line, in the order of their names. So two branches that add a module rarely meet.
// Run: node --test checks/module-lists.test.mjs. To put the lists in order: node checks/module-lists.test.mjs --write
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import test from 'node:test';

const LISTS = ['modules.json','agent-modules.json','work-modules.json','settings-modules.json'].map(name => new URL('../src/editor/vendor/' + name,import.meta.url));
const inOrder = text => {
  const rows = Object.entries(JSON.parse(text)).sort(([a],[b]) => a < b ? -1 : 1).map(([name,files]) => `  ${JSON.stringify(name)}: ${JSON.stringify(files)}`);
  return `{\n${rows.join(',\n')}\n}\n`;
};

if (process.argv.includes('--write')) for (const list of LISTS) writeFileSync(list,inOrder(readFileSync(list,'utf8')));
else test('the lists of the modules are in order',() => {
  for (const list of LISTS) {
    const text = readFileSync(list,'utf8');
    assert.ok(text === inOrder(text),`${list.pathname.split('/').at(-1)} is not in order. Run: node checks/module-lists.test.mjs --write`);
  }
});
