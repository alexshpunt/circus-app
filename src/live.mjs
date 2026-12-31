import { existsSync, readFileSync, statSync, watch } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { CHECKOUT } from './checkout.mjs';
import { versionOf } from './committed.mjs';

const dir = pathToFileURL(CHECKOUT);
const local = new URL('.local/session.json', dir);

/** The prototype. root: the folder with src and kit, by default this checkout. */
export async function preview(validate, root = dir) {
  const { read, assemble } = await assembler(root);
  const useLocal = !process.argv.includes('--demo') && existsSync(local);
  const fixture = useLocal ? readFileSync(local, 'utf8') : read('example.json');
  return assemble(read, JSON.parse(fixture), useLocal ? 'recording' : 'demo', validate);
}
/** The page of the app Circus Prototype: every state of the program, see docs/states.md. */
export async function statesPreview(validate, root = dir, version = versionOf()) {
  const { read, assembleApp, assembleStates } = await assembler(root);
  return assembleStates(read, assembleApp(read, validate, version, {edition:'edition-prototype.js'}));
}
/** The page of the app, for real agents. version: that of these sources, see committed.mjs. look: see assembleApp(). */
export async function appPreview(validate, root = dir, version = versionOf(), look) {
  const { read, assembleApp } = await assembler(root);
  return assembleApp(read, validate, version, look);
}
async function assembler(root) {
  const src = new URL('src/', root);
  const read = file => readFileSync(new URL(file, src), 'utf8');
  const buildFiles = ['assemble.mjs', 'modules.mjs', 'extensions/bundle.mjs', 'app/stand-ins.mjs', '../kit/compose.mjs', 'states/assemble.mjs'].map(file => new URL(file, src));
  // Node keeps a module until the process ends. The version in the address loads an edited one, so
  // that a change of the build itself also reaches a running preview.
  const version = Math.max(...buildFiles.map(file => statSync(file).mtimeMs));
  return {read, ...await import(buildFiles[0].href + '?v=' + version), ...await import(buildFiles.at(-1).href + '?v=' + version)};
}

export function watchPreview(refresh) {
  let pending;
  function reload() {
    clearTimeout(pending);
    pending = setTimeout(refresh, 180);
  }
  watch(dir, (_, name) => { if (!name || name === 'prototype.html') reload(); });
  for (const folder of ['src/', 'kit/']) watch(new URL(folder, dir), {recursive: true}, reload);
}
