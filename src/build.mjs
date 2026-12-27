import { readFileSync, writeFileSync } from 'node:fs';
import { assemble, assembleApp } from './assemble.mjs';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const output = new URL('../prototype.html', import.meta.url);
// The distributable always embeds the synthetic example. Local recordings are never build inputs.
const html = assemble(read, JSON.parse(read('example.json')));
if (process.argv.includes('--check')) {
  // Every recess has one depth, also a field with the caret.
  if (/inset 0 1px [3-9]px|var\(--sunken-edge\),\s*0 0 0/.test(html)) throw new Error('Use only --sunken-edge of kit.css for a recess.');
  // One cross: another drawing or a letter in its place is refused.
  if (/>\s*[×✕✖]\s*<|content:\s*["'][×✕✖]|m0-[89]-[89] [89]|M6 6l12 12/.test(html.replaceAll('M4 4l8 8m0-8-8 8', ''))) throw new Error('Take the cross from src/cross.js.');
  if (readFileSync(output, 'utf8') !== html) throw new Error('Rebuild prototype.html before committing.');
} else {
  writeFileSync(output, html);
  // The Windows app shows this page until its watcher gives the current one.
  writeFileSync(new URL('../windows/app.html', import.meta.url), assembleApp(read));
}
