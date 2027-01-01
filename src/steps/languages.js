// The colors of all languages that Circus does not read itself, from highlight.js. Its common languages are
// in each chat and load at the first need. The others are a megabyte, so only the page around the chats has them.
const SCRIPT=/^(?:[cm]?[jt]sx?|json[cl5]?|jsonl|ndjson|geojson|webmanifest|ipynb|javascript|typescript)$/;
const SHELL=/^(?:sh|bash|zsh|ksh|shell|console|shellsession|terminal|bashrc|zshrc|profile)$/;
// The names that highlight.js lacks or gives to a rarer language, with the nearest language.
const NAMES={
  xml:'vue svelte astro xaml axaml csproj fsproj vbproj props targets resx config nuspec uxml drawio',
  yaml:'unity prefab asset meta mat anim controller clang-format',
  ini:'env conf editorconfig gitconfig gitmodules npmrc service tf hcl tfvars',
  csharp:'csx razor cshtml',objectivec:'m',cpp:'ino cu',glsl:'hlsl shader cginc compute wgsl',python:'pyi pyw',ruby:'rake gemfile rakefile podfile',
  css:'uss pcss postcss',groovy:'jenkinsfile',makefile:'gnumakefile',cmake:'cmakelists.txt',powershell:'psm1 psd1 pwsh',sql:'sqlite mysql',diff:'rej',
  plaintext:'txt text plain log',
};
const nearest=new Map(Object.entries(NAMES).flatMap(([language,names])=>names.split(' ').map(name=>[name,language])));
const STYLES={
  keyword:'k',literal:'code-constant',symbol:'code-constant',number:'code-number',string:'s',regexp:'s','char.escape':'code-constant',link:'s',code:'s',formula:'s',
  addition:'s',deletion:'k',comment:'code-note',quote:'code-note',doctag:'code-note',type:'code-type','title.class':'code-type',section:'code-type',
  title:'name',built_in:'name',attr:'code-key',attribute:'code-property',name:'code-name',tag:'',meta:'code-name',bullet:'code-name',
  'selector-tag':'code-name','selector-class':'code-name','selector-id':'code-name','selector-attr':'code-name','selector-pseudo':'code-name',
  subst:'',params:'',
};
// In these languages highlight.js leaves most types and calls plain. They get their colors by the rule of a script.
const NAMED=new Set(['C','C++','C#','Dart','GLSL','Go','Gradle','Groovy','Java','Kotlin','Lua','Objective-C','PHP','Python','Ruby','Rust','Scala','Swift']);
const WORD=/[\p{L}_][\p{L}\p{N}_]*/gu;
// More text than this would stop the page for too long.
const MOST=300_000;

let engine;
function addOthers(){
  let source;
  // An isolated page, such as a shared file, has no access to the page around it. There these languages stay plain.
  try{source=window.parent.codeLanguages}catch{}
  // The code of highlight.js compares constructors, so it has to run in the window of its engine.
  if(source)new Function('return '+source)()(engine);
}
function find(name){
  engine??=require('highlight');
  if(!engine.getLanguage(name)&&require('highlight/names').has(name))addOthers();
  return engine.getLanguage(name)?name:'';
}
/** The language with this name, such as the one of a code block. '' if nothing knows it. */
function languageNamed(name){
  const word=name.toLowerCase();
  if(SCRIPT.test(word))return 'script';
  if(SHELL.test(word))return 'shell';
  const language=nearest.get(word)??word;
  return language==='plaintext'?'':find(language);
}
/** The language of a file. Some files have no ending, such as Dockerfile. */
function languageOf(path=''){
  const file=path.split(/[\\/]/).at(-1).toLowerCase();
  if(nearest.has(file))return languageNamed(file);
  const [,start,end]=file.match(/^(.*?)\.?([^.]*)$/);
  return end&&languageNamed(end)||(/^(?:docker|make)file$/.test(start.split('.')[0])?languageNamed(start.split('.')[0]):'');
}
function styleOf(scope,outer){
  for(let name=scope;name;name=name.slice(0,Math.max(0,name.lastIndexOf('.'))))if(name in STYLES)return STYLES[name];
  return outer;
}
/** The style of a name from the text around it: a call has a bracket after it. */
function nameStyle(before,after,name){
  if(/^\s*(?:<[\w\s,.]*>)?\(/.test(after)&&!/\bnew\s+$/.test(before))return 'code-call';
  return !name||/^\p{Lu}.*\p{Ll}/u.test(name)&&!/[.$@]$/.test(before)?'code-type':'';
}
function namePieces({text,style},at,whole){
  const around=(from,to)=>[whole.slice(Math.max(0,at+from-9),at+from),whole.slice(at+to,at+to+80)];
  if(style==='name')return [{text,style:text.includes('-')?'code-call':nameStyle(...around(0,text.length))}];
  const pieces=[];let from=0;
  for(const {0:name,index} of text.matchAll(WORD)){
    const own=nameStyle(...around(index,index+name.length),name);
    if(!own)continue;
    pieces.push({text:text.slice(from,index),style:''},{text:name,style:own});
    from=index+name.length;
  }
  return [...pieces,{text:text.slice(from),style:''}];
}
/** The text in pieces, each with the style of its role. */
function languagePieces(text,language){
  if(text.length>MOST)return [{text,style:''}];
  const pieces=[],isNamed=NAMED.has(engine.getLanguage(language).name);
  let at=0;
  const collect=(node,style,parent)=>{
    if(typeof node==='string'){
      const piece={text:node,style};
      pieces.push(...style==='name'||!style&&isNamed?namePieces(piece,at,text):[piece]);
      at+=node.length;
      return;
    }
    const own=node.scope==='attr'&&parent==='tag'?'code-type':styleOf(node.scope,style);
    for(const child of node.children)collect(child,own,node.scope);
  };
  // _emitter has the tree of the parts. The HTML of highlight.js has other classes, and cannot go apart into lines.
  collect(engine.highlight(text,{language,ignoreIllegals:true})._emitter.rootNode,'','');
  return pieces;
}
module.exports={languageNamed,languageOf,languagePieces};
