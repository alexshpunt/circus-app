// Joins modules of Circus into one script, with a require() that knows only them.
// The bundled packages, the modules of Circus itself, those of its connection to the agents, of their work and of the settings.
const LISTS = ['packages.json','modules.json','agent-modules.json','work-modules.json','settings-modules.json'].map(name => 'editor/vendor/' + name);

/** A pack of drawings as a module, {set: {name: svg}}. pack.json tells which sets have a drawing of each name, see agents/marks/README.md. */
function packOf(file, read) {
  const names = JSON.parse(read(file)),pack = {};
  for (const [name,{same = name}] of Object.entries(names)) for (const set of Object.keys(names[same])) {
    (pack[set] ??= {})[name] = read(file.replace('pack.json',`${set}/${same}.svg`)).trim();
  }
  return `module.exports = ${JSON.stringify(pack)};`;
}

const sourceOf = (file, read) => file.endsWith('/pack.json') ? packOf(file,read) : read(file);

/** Returns [name, source] of each module. names: without it all of them. */
export function readModules(read, names) {
  const modules = Object.assign({},...LISTS.map(list => JSON.parse(read(list))));
  // All sections of a package share one CommonJS scope, in upstream order.
  return (names ?? Object.keys(modules)).map(name => [name,modules[name].map(file => sourceOf('editor/vendor/' + file,read)).join('')]);
}

/** The script is an expression, and its value is this require(). require.source() gives the text of a module, for a script in a page of its own. */
export function joinModules(modules) {
  const factories = modules.map(([name,source]) => JSON.stringify(name) + ':function(module,exports,require){\n' + source + '\n}');
  return '(()=>{const factories={' + factories.join(',') +
    '},cache={};function require(name){if(!cache[name]){const m=cache[name]={exports:{}};' +
    'factories[name](m,m.exports,require)}return cache[name].exports}' +
    'require.source=name=>String(factories[name]);return require})()';
}
