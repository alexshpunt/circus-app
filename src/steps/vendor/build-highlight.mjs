// Makes highlight.js, with the common languages, highlight-languages.js, with all others, and highlight-names.js, with the
// names of the others. Each is minified, in one line.
// Run it in a folder with the packages @highlightjs/cdn-assets and esbuild: node <path>/build-highlight.mjs
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';

const load=createRequire(process.cwd()+'/');
const {transformSync}=load('esbuild');
const folder='node_modules/@highlightjs/cdn-assets/';
const {version}=JSON.parse(readFileSync(folder+'package.json','utf8'));
const common=readFileSync(folder+'highlight.min.js','utf8');
const hljs=load('./'+folder+'highlight.min.js');
const isKnown=new Set(hljs.listLanguages());
const others=readdirSync(folder+'languages').filter(file=>file.endsWith('.min.js')&&!isKnown.has(file.slice(0,-'.min.js'.length)));
const source=others.map(file=>readFileSync(folder+'languages/'+file,'utf8')).join('\n');
new Function('hljs',source)(hljs);
// A chat asks for these names before it loads the languages.
const names=hljs.listLanguages().filter(name=>!isKnown.has(name)).flatMap(name=>[name,...hljs.getLanguage(name).aliases??[]]).map(name=>name.toLowerCase());

// "<!--" has a meaning in a script of a page, also inside of a text.
const small=code=>transformSync(code,{minify:true,legalComments:'none'}).code.trim().replaceAll('<!--','<\\x21--');
const save=(name,code)=>writeFileSync(new URL(name,import.meta.url),
  `// highlight.js ${version}, BSD-3-Clause, Copyright (c) 2006 Ivan Sagalaev. Made by build-highlight.mjs.\n${code}\n`);
save('highlight.js',small(common));
save('highlight-languages.js',small(`window.codeLanguages=hljs=>{${source}}`));
save('highlight-names.js',small(`module.exports=new Set(${JSON.stringify([...new Set(names)].join(' '))}.split(' '))`));
