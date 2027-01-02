// Joins the files of a built-in extension into one script for the page.
const {search} = new URL(import.meta.url);
const {joinModules,readModules} = await import('../modules.mjs' + search);
const FOLDER = 'built-in/';
/** The parts of Circus that the half for circus can import, see core-kit.js. */
const KIT = 'circus.cjs',ENTRY = 'extensions/core-kit';
const OF_KIT = [ENTRY,'editor/engine','embeds/markup','embeds/memory','embeds/named','embeds/read-html','extensions/blocks','files/formats','links/line','links/names','markdown-it','zip'];
// It protects the page from the HTML of an agent, and it needs a page. In Node.js nothing shows this HTML.
const NO_PURIFIER = ['dompurify','module.exports={sanitize:html=>html}'];
const kitOf = read => `// The parts of Circus that need no page.\nmodule.exports=${joinModules([...readModules(read,OF_KIT),NO_PURIFIER])}(${JSON.stringify(ENTRY)});\n`;

/**
 * read: reads a file of src. Returns [{name, title, source, window, example, instructions, packages, files}]. source is the body of a function
 * that gets `circus` in each chat. window is one for the window, or undefined. example: one
 * that shows in the settings what the extension adds, or undefined if the user sees nothing of it. instructions: lines for the agents, or
 * undefined. packages: what the agent host downloads, or undefined. files: {path: text} for circus: the skill of the extension, and those of its
 * half for circus, which are the files in TypeScript and Markdown, those in `shared`, which both halves use, and circus.cjs if a file imports it. The require() of a script
 * knows only the files of the extension, so an extension cannot reach into Circus.
 */
export function bundleBuiltIn(read) {
  return JSON.parse(read(FOLDER + 'index.json')).map(folder => {
    const {circus: {name, title, extensions, window, instructions, packages, core, shared = []}, files} = JSON.parse(read(`${FOLDER}${folder}/package.json`));
    const isOfCore = file => /\.(ts|md)$/.test(file);
    const ofCore = core ? ['package.json',...files.filter(isOfCore),...shared] : files.filter(file => file.startsWith('skill/'));
    const forCore = Object.fromEntries(ofCore.map(file => [file,read(`${FOLDER}${folder}/${file}`)]));
    if (Object.values(forCore).some(text => text.includes(`"./${KIT}"`))) forCore[KIT] = kitOf(read);
    // The watcher runs the programs in this folder, see circus.servers.
    const factories = files.filter(file => !isOfCore(file) && !file.startsWith('server/')).map(file =>
      JSON.stringify(file) + ':function(module,exports,require){\n' + read(`${FOLDER}${folder}/${file}`) + '\n}');
    const sourceOf = scripts => `const files={${factories.join(',')}},loaded={};
function load(file,from){
  const path=new URL(file,'file:///'+from).pathname.slice(1),name=path.endsWith('.js')?path:path+'.js';
  if(!/^\\.\\.?\\//.test(file)||!Object.hasOwn(files,name))throw new Error('The extension has no file "'+file+'". It gets the rest from circus.');
  if(!loaded[name]){
    const module=loaded[name]={exports:{}};
    files[name](module,module.exports,file=>load(file,name));
  }
  return loaded[name].exports;
}
for(const script of ${JSON.stringify(scripts)})load(script,'')(circus);`;
    return {name, title, source: sourceOf(extensions), window: window && sourceOf([window]),
      example: files.includes('example.js') ? sourceOf(['./example.js']) : undefined, instructions, packages, files: forCore};
  });
}

/**
 * The module that gives the page this list. The scripts of an extension differ only in their last line, so the page has
 * the files of each extension once.
 */
export function builtInModule(list, embedded, asciiOnly) {
  const packed = list.map(({source, window, example, ...facts}) => {
    const end = source.lastIndexOf('\n'),lines = {source,window,example};
    for (const name in lines) lines[name] = lines[name]?.slice(end);
    return [facts,asciiOnly(source.slice(0,end)),lines];
  });
  return `module.exports=${embedded(packed)}.map(([facts,files,lines])=>{
for(const name in lines)facts[name]=files+lines[name];
return facts});`;
}
