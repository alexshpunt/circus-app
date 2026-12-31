import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { assemble, assembleApp } from './assemble.mjs';
import { assembleStates } from './states/assemble.mjs';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const output = new URL('../prototype.html', import.meta.url);
// The distributable always embeds the synthetic example. Local recordings are never build inputs.
const html = assemble(read, JSON.parse(read('example.json')));
if (process.argv.includes('--check')) {
  // Every recess has one depth, also a field with the caret.
  if (/inset 0 1px [3-9]px|var\(--sunken-edge\),\s*0 0 0/.test(html)) throw new Error('Use only --sunken-edge of kit.css for a recess.');
  // One cross: another drawing or a letter in its place is refused.
  if (/>\s*[×✕✖]\s*<|content:\s*["'][×✕✖]|m0-[89]-[89] [89]|M6 6l12 12/.test(html.replaceAll('M4 4l8 8m0-8-8 8', ''))) throw new Error('Take the cross from src/cross.js.');
  // One way to open a dialog, so that a press outside closes each of them.
  const other = readdirSync(new URL('.', import.meta.url), {recursive: true}).filter(file => /\.(?:js|html)$/.test(file)
    && !/(?:^|[\\/])vendor[\\/]/.test(file) && file !== 'modal.js' && read(file).includes('.showModal('));
  if (other.length) throw new Error(`Open a dialog with src/modal.js, not with showModal(): ${other.join(', ')}`);
} else {
  writeFileSync(output, html);
  // The Windows apps show these pages until the watcher gives the current one, see windows/Edition.cs.
  writeFileSync(new URL('../windows/app.html', import.meta.url), assembleApp(read));
  writeFileSync(new URL('../windows/app-development.html', import.meta.url), assembleApp(read, undefined, 0, {isDevelopment: true}));
  writeFileSync(new URL('../windows/app-prototype.html', import.meta.url), assembleStates(read, assembleApp(read, undefined, 0, {edition: 'edition-prototype.js'})));
}
