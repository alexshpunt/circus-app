// Loads the modules of the page by their names, for tests without a browser.
import { readFileSync } from 'node:fs';

const vendor = new URL('../src/editor/vendor/',import.meta.url);
const sections = Object.assign({},...['packages.json','modules.json','agent-modules.json','work-modules.json','settings-modules.json'].map(list => JSON.parse(readFileSync(new URL(list,vendor),'utf8'))));
const loaded = {};

export function load(name) {
  if (loaded[name]) return loaded[name].exports;
  const module = loaded[name] = {exports:{}};
  const source = sections[name].map(file => readFileSync(new URL(file,vendor),'utf8')).join('');
  new Function('module','exports','require',source)(module,module.exports,load);
  return module.exports;
}
