// The files that a program of Circus needs when it runs without its checkout.
import { readFileSync } from 'node:fs';

const source = path => new URL('../' + path,import.meta.url);
const BUILT_IN = 'src/built-in/';

/** Returns the paths of the programs, of all that they import, and of the programs of the built-in extensions, which they start. */
export function filesOf(...programs) {
  const found = new Set();
  function visit(file) {
    if (found.has(file)) return;
    found.add(file);
    const imports = readFileSync(source(file),'utf8').matchAll(/^import\s(?:[^'"]*from\s*)?['"](\.[^'"]+)['"]/gm);
    for (const [,path] of imports) visit(new URL(path,'file:///' + file).pathname.slice(1));
  }
  programs.forEach(visit);
  const readJson = file => JSON.parse(readFileSync(source(file),'utf8'));
  // What the program reads to find the extensions.
  found.add(BUILT_IN + 'index.json');
  for (const name of readJson(BUILT_IN + 'index.json')) {
    const {circus,files} = readJson(`${BUILT_IN}${name}/package.json`);
    if (circus.servers) for (const file of ['package.json',...files.filter(file => file.startsWith('server/'))]) found.add(`${BUILT_IN}${name}/${file}`);
  }
  return [...found].sort();
}
