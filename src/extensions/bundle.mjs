// Joins the files of a built-in extension into one script for the page.
const FOLDER = 'built-in/';

/**
 * read: reads a file of src. Returns [{name, title, source, window, example, instructions, files}]. source is the body of a function
 * that gets `circus` in each chat. window is one for the window, or undefined. example: one
 * that shows in the settings what the extension adds, or undefined if the user sees nothing of it. instructions: lines for the agents, or
 * undefined. files: {path: text} of the half for hc, which is in TypeScript, or undefined. The require() of a script
 * knows only the files of the extension, so an extension cannot reach into Circus.
 */
export function bundleBuiltIn(read) {
  return JSON.parse(read(FOLDER + 'index.json')).map(folder => {
    const {circus: {name, title, extensions, window, instructions, core}, files} = JSON.parse(read(`${FOLDER}${folder}/package.json`));
    const isOfCore = file => file.endsWith('.ts');
    const forCore = core && Object.fromEntries(['package.json',...files.filter(isOfCore)].map(file => [file,read(`${FOLDER}${folder}/${file}`)]));
    const factories = files.filter(file => !isOfCore(file)).map(file =>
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
      example: files.includes('example.js') ? sourceOf(['./example.js']) : undefined, instructions, files: forCore};
  });
}
