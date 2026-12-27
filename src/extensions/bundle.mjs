// Joins the files of a built-in extension into one script for the page.
const FOLDER = 'built-in/';

/**
 * read: reads a file of src. Returns [{name, title, source}]. The source is the body of a function that gets `circus`.
 * Its require() knows only the files of the extension, so an extension cannot reach into Circus.
 */
export function bundleBuiltIn(read) {
  return JSON.parse(read(FOLDER + 'index.json')).map(folder => {
    const {circus: {name, title, extensions}, files} = JSON.parse(read(`${FOLDER}${folder}/package.json`));
    const factories = files.map(file =>
      JSON.stringify(file) + ':function(module,exports,require){\n' + read(`${FOLDER}${folder}/${file}`) + '\n}');
    return {name, title, source: `const files={${factories.join(',')}},loaded={};
function load(file,from){
  const path=new URL(file,'file:///'+from).pathname.slice(1),name=path.endsWith('.js')?path:path+'.js';
  if(!/^\\.\\.?\\//.test(file)||!Object.hasOwn(files,name))throw new Error('The extension has no file "'+file+'". It gets the rest from circus.');
  if(!loaded[name]){
    const module=loaded[name]={exports:{}};
    files[name](module,module.exports,file=>load(file,name));
  }
  return loaded[name].exports;
}
for(const script of ${JSON.stringify(extensions)})load(script,'')(circus);`};
  });
}
