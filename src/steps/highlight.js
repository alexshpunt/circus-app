// Code as pieces with a color. Works on parts of a file too, so nothing here fails on unfinished code.
const scriptWords=new Set(('as async await break case catch class const continue default delete do else export extends false '+
  'finally for from function if import in instanceof let new null of return static super switch this throw true try typeof '+
  'undefined var void while yield').split(' '));
const scriptConstants=new Set('false null true undefined'.split(' '));
// After these words a slash starts a regular expression, and a bracket does not belong to the word.
const wordsBeforeValue=new Set('await case delete do else in instanceof new of return throw typeof void yield'.split(' '));
const scriptMarks=/^(?:>>>=|\.\.\.|===|!==|\*\*=|<<=|>>=|>>>|&&=|\|\|=|\?\?=|=>|==|!=|<=|>=|&&|\|\||\?\?|\?\.(?!\d)|\+\+|--|\+=|-=|\*=|\/=|%=|&=|\|=|\^=|\*\*|<<|>>|[\s\S])/;

function endsValue(token){
  if(!token)return false;
  if(token.type==='word')return !wordsBeforeValue.has(token.text);
  return ['string','template','number','regex'].includes(token.type)||/^(?:[)\]}]|\+\+|--)$/.test(token.text);
}
// The end of a template, with the code inside ${…}, which can hold templates again.
function templateEnd(source,start){
  let i=start+1;
  while(i<source.length){
    if(source[i]==='\\')i+=2;
    else if(source[i]==='`')return i+1;
    else if(source.startsWith('${',i))i=insertEnd(source,i+2);
    else i++;
  }
  return source.length;
}
function insertEnd(source,start){
  let i=start,depth=1;
  while(i<source.length){
    const c=source[i];
    if(c==='`'){i=templateEnd(source,i);continue}
    if(c==='"'||c==="'"){i+=source.slice(i).match(/^(["'])(?:\\.|(?!\1)[^\\\n])*\1?/)[0].length;continue}
    if(c==='{')depth++;
    if(c==='}'&&!--depth)return i+1;
    i++;
  }
  return source.length;
}
function scriptTokens(source){
  const tokens=[];let last,i=0;
  const rules=[
    ['space',/^\s+/],['comment',/^(?:\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))/],
    ['string',/^(?:"(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\[\s\S]|[^'\\\n])*'?)/],
    ['number',/^(?:\d[\w.]*|\.\d\w*)/],['word',/^[\p{L}_$][\p{L}\p{N}_$]*/u]];
  while(i<source.length){
    const rest=source.slice(i,i+20000);
    let type='mark',text='';
    if(rest[0]==='`'){type='template';text=source.slice(i,templateEnd(source,i))}
    for(const [name,pattern] of rules){
      if(text)break;
      const match=rest.match(pattern);
      if(match){type=name;text=match[0]}
    }
    if(!text&&rest[0]==='/'&&!endsValue(last)){
      const match=rest.match(/^\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+\/\w*/);
      if(match){type='regex';text=match[0]}
    }
    if(!text)text=rest.match(scriptMarks)[0];
    const token={type,text};
    if(type==='mark'&&/^[-+]$/.test(text))token.unary=!endsValue(last);
    tokens.push(token);i+=text.length;
    if(type!=='space'&&type!=='comment')last=token;
  }
  return tokens;
}
function scriptPieces(source){
  const tokens=scriptTokens(source);
  return tokens.flatMap(({type,text},i)=>{
    if(type==='comment')return [{text,style:'code-note'}];
    if(type==='string'||type==='regex')return [{text,style:tokens[i+1]?.text===':'&&/^["']/.test(text)?'code-key':'s'}];
    if(type==='number')return [{text,style:'code-number'}];
    if(type==='word')return [{text,style:wordStyle(text,tokens[i+1])}];
    return type==='template'?templatePieces(text):[{text,style:''}];
  });
}
function wordStyle(word,next){
  if(scriptConstants.has(word))return 'code-constant';
  if(scriptWords.has(word))return 'k';
  if(/^\p{Lu}.*\p{Ll}/u.test(word))return 'code-type';
  return next?.text==='('?'code-call':'';
}
function templatePieces(text){
  const pieces=[];let from=0,i=1;
  while(i<text.length){
    if(text[i]==='\\'){i+=2;continue}
    if(!text.startsWith('${',i)){i++;continue}
    const end=insertEnd(text,i+2);
    pieces.push({text:text.slice(from,i+2),style:'s'},...scriptPieces(text.slice(i+2,end-1)));
    from=end-1;i=end;
  }
  return [...pieces,{text:text.slice(from),style:'s'}];
}

// The other languages need only a few marks. Each group of a pattern has one style.
const codePatterns={
  css:[/(\/\*[\s\S]*?(?:\*\/|$))|("[^"\n]*"?|'[^'\n]*'?)|(@[\w-]+|--?[\w-]+(?=\s*:)|\b[a-z][\w-]*(?=\s*:\s))/g,'code-note','s','code-property'],
  html:[/(<!--[\s\S]*?(?:-->|$))|("[^"]*"|'[^'\n]*')|(<\/?[\w-]+)/g,'code-note','s','code-name'],
  shell:[/((?:^|(?<=\s))#[^\n]*)|("(?:\\[\s\S]|[^"\\])*"?|'[^']*'?)|((?<=^\s*|[|&;(]\s*|\bdo\s+|\bthen\s+)[\w./-]+(?![\w=]))/g,'code-note','s','code-name'],
};
function codeLanguage(path=''){
  const type=path.match(/\.(\w+)$/)?.[1]?.toLowerCase();
  if(/^([cm]?[jt]sx?|json[cl]?)$/.test(type))return 'script';
  if(/^(css|scss|less)$/.test(type))return 'css';
  if(/^(html?|xml|svg|vue)$/.test(type))return 'html';
  return /^(sh|bash|zsh)$/.test(type)?'shell':'';
}
function codePieces(text,language){
  if(language==='script')return scriptPieces(text);
  if(!codePatterns[language])return [{text,style:''}];
  const [pattern,...styles]=codePatterns[language],pieces=[];let from=0;
  for(const match of text.matchAll(pattern)){
    if(!match[0])continue;
    pieces.push({text:text.slice(from,match.index),style:''},{text:match[0],style:styles[match.slice(1).findIndex(Boolean)]});
    from=match.index+match[0].length;
  }
  return [...pieces,{text:text.slice(from),style:''}];
}
// The marked ranges of a line are what changed in it, or what a search found.
function piecesHtml(pieces,ranges=[]){
  let at=0;
  return pieces.map(({text,style})=>{
    const cuts=[...new Set([0,text.length,...ranges.flat().map(n=>n-at).filter(n=>n>0&&n<text.length)])].sort((a,b)=>a-b);
    const html=cuts.slice(1).map((end,n)=>{
      const part=esc(text.slice(cuts[n],end)),place=at+cuts[n];
      return ranges.some(([from,to])=>place>=from&&place<to)?`<mark>${part}</mark>`:part;
    }).join('');
    at+=text.length;
    return style&&text?`<span class="${style}">${html}</span>`:html;
  }).join('');
}
function codeHtml(text,language){return piecesHtml(codePieces(text,language))}
// A code block of a Markdown text names its language, not a file. The page draws a growing answer again and again, so a
// very long block stays without colors.
const languageNames={javascript:'js',typescript:'ts',shell:'sh',console:'sh'};
function blockHtml(text,name){
  const language=text.length<20000&&codeLanguage('.'+(languageNames[name.toLowerCase()]??name));
  return language?codeHtml(text,language):'';
}
// A comment or a template can go over many lines, so the colors come from the whole text.
function codeLines(text,language){
  const lines=[[]];
  for(const {text:part,style} of codePieces(text,language)){
    part.split('\n').forEach((line,n)=>{
      if(n)lines.push([]);
      if(line)lines.at(-1).push({text:line,style});
    });
  }
  return lines;
}
