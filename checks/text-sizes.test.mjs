// New views take the text styles of the UI kit and write no sizes. Run: node --test checks/text-sizes.test.mjs
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const src = join(import.meta.dirname,'../src');
// The sizes from before the text styles. Lower the number when you replace one, and never raise it.
const LEFT = 183;
const SIZE = /\bfont(?:-size)?\s*:\s*(?:(?:italic|bold|\d00)\s+)*[\d.]+(?:px|r?em|pt)/g;

test('no view adds a text size of its own',() => {
  const found = readdirSync(src,{recursive:true}).filter(file => /\.(css|js|html)$/.test(file) && !/vendor|creative-studio/.test(file))
    .flatMap(file => [...readFileSync(join(src,file),'utf8').matchAll(SIZE)].map(([size]) => `${file}: ${size}`));
  assert.ok(found.length <= LEFT,`src/ has ${found.length} text sizes, and ${LEFT} are allowed. Take font:var(--font-body), --font-title or --font-code, see "Text styles" in docs/design.md.`);
});
