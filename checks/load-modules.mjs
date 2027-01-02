// Loads the modules of the page by their names, for tests without a browser.
import { readFileSync } from 'node:fs';
import { readModules } from '../src/modules.mjs';

const read = file => readFileSync(new URL('../src/' + file,import.meta.url),'utf8');
const loaded = {};

export function load(name) {
  if (loaded[name]) return loaded[name].exports;
  const module = loaded[name] = {exports:{}};
  const [[,source]] = readModules(read,[name]);
  new Function('module','exports','require',source)(module,module.exports,load);
  return module.exports;
}
