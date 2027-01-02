// The page of Circus Prototype: the page of the product as it is, with a simulated world around it and the list of all states.
import {joinModules,readModules} from '../modules.mjs';

// What the panel of the states takes from the product.
const SHARED = ['icon-button','find-field','check-rows','find-icons','action-icons','minimal-icons','flat-icon','themes/glyphs','themes/glyph-sets'];
const embedded = value => JSON.stringify(value).replaceAll('<','\\u003c');
/** The modules of the states. A file of the catalogue is in the list of its index. */
function modulesOf(read, names) {
  const catalog = read('states/catalog/index.js'),places = [...catalog.matchAll(/require\('(catalog\/[^']+)'\)/g)].map(([,name]) => name);
  return [...names,...places].map(name => [name,read('states/' + name + '.js')]).concat([['catalog',catalog]]);
}
/** The script that plays a state in the page of the app: ({require}). */
export const statePlayer = read => '({require:' + joinModules(modulesOf(read,['window','host','disk','sound','user','world','side-panel','sidebar','play'])) + '})';

/** app: the page of the product, from assembleApp(). */
export function assembleStates(read, app) {
  const parts = {
    KIT_CSS:read('kit.css'),
    APP:embedded(app),
    PLAYER:embedded(statePlayer(read)),
    SHELL:'(()=>{const require=' + joinModules([...readModules(read,SHARED),...modulesOf(read,['disk','sound','world','side-panel','user','sidebar'])]) + ';\n' + read('states/shell.js') + '\n})()'
  };
  return read('states/shell.html').replace(/\/\*(KIT_CSS|APP|PLAYER|SHELL)\*\//g,(_,name) => parts[name]);
}
