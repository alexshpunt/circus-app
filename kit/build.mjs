// Build the UI kit as a separate page.
//   node kit/build.mjs [file]   write a self-contained page (default: .local/ui-kit.html)
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {assemble} from '../src/assemble.mjs';
import {composeKit,slice} from './compose.mjs';

const read = file => readFileSync(new URL('../src/'+file,import.meta.url),'utf8');

export function buildKit() {
  let frame;
  assemble(read,JSON.parse(read('example.json')),'demo',html => { frame = html; });
  return composeKit(read,frame).replace('/*VENDOR*/',() => slice(frame,'const require=','function startSession('));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = process.argv[2] ?? fileURLToPath(new URL('../.local/ui-kit.html',import.meta.url));
  writeFileSync(file,buildKit());
  console.log(file);
}
