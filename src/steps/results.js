// The opened part of a step: the script, then what each of its actions did.
function section(label,body,open=true,title=''){
  return `<details class="tool-section" ${open?'open':''}><summary ${title?`title="${title}"`:''}>${label}${chevron()}</summary>${body}</details>`;
}
const plain=html=>`<pre>${html}</pre>`;
// The row names the command or the file. The opened step repeats it only if the row cuts it off.
function wholeTarget(html,always=false){return `<div class="whole-target ${always?'always':''}">${plain(html)}</div>`}
// The time in the row of a step or of an action. A command that failed also shows its exit code.
function actionTime(ms,exit){
  return (ms==null?'':elapsed(ms))+(exit?`${ms==null?'':' · '}<span class="errc">exit ${exit}</span>`:'');
}
function changeCount({added,removed}){
  const parts=[added||!removed?`<span class="okc">+${added}</span>`:'',removed?`<span class="errc">−${removed}</span>`:''];
  return `<span class="change-count">${parts.filter(Boolean).join(' ')}</span>`;
}
// A command can print megabytes, and a loop in a script can read a thousand files. The page gets as much as a person reads.
const MOST_LINES=400,MOST_CODE=60,MOST_ACTIONS=100,LONGEST_LINE=2000;
const shortLine=line=>line.length>LONGEST_LINE?line.slice(0,LONGEST_LINE)+'…':line;
const leftOut=(count,noun='line')=>`<div class="left-out">${counted(count,'more '+noun)}, not shown here</div>`;
// What is short shows at once. More than this would push the chat out of sight, so it waits for a press. A long line
// takes several rows of the page.
const SHORT=16,ROW_LENGTH=120;
const rowsOf=lines=>lines.reduce((sum,line)=>sum+Math.max(1,Math.ceil(line.length/ROW_LENGTH)),0);
// The end of the output says how a command ended, so the start folds.
function outputHtml(output){
  const all=output.replace(/\n$/,'').split('\n'),missing=Math.max(0,all.length-MOST_LINES);
  const last=all.slice(missing).map(shortLine);
  const lines=last.map(line=>{
    const style=/^\s*(✖|✗|not ok\b|\w*Error\b|error\b|FAIL)/i.test(line)?'errc':/^\s*(✔|✓|ok\b|PASS)/.test(line)?'okc':'';
    return {pieces:[{text:line,style}]};
  });
  let cut=0;
  if(rowsOf(last)>SHORT+3)for(cut=last.length-1;cut&&rowsOf(last.slice(cut-1))<=SHORT;)cut--;
  return (missing?leftOut(missing):'')+codeBlock((cut?codeGap(lines.slice(0,cut),'earlier lines'):'')+lines.slice(cut).map(codeRow).join(''),'plain');
}
// The colors of a line cost more than its text, and a script can read many files. The name of the file opens all of it.
function readHtml({text,path,line}){
  const lines=text.replace(/\n$/,'').split('\n'),missing=Math.max(0,lines.length-MOST_CODE);
  if(!missing&&lines.every(line=>line.length<=LONGEST_LINE))return fileHtml(text,path,line);
  return fileHtml(lines.slice(0,MOST_CODE).map(shortLine).join('\n'),path,line)+(missing?leftOut(missing):'');
}
function resultHtml(result){
  const lines=result.trimEnd().split('\n'),missing=Math.max(0,lines.length-MOST_LINES),isShort=rowsOf(lines)<=SHORT;
  const size=isShort?'':` <span>${lines.length>1?counted(lines.length,'line'):counted(result.length,'character')}</span>`;
  return section('Result'+size,plain(esc(lines.slice(0,MOST_LINES).map(shortLine).join('\n')))+(missing?leftOut(missing):''),isShort);
}
function matchesHtml(action){
  let left=MOST_CODE*2;
  const total=action.matches.reduce((sum,{lines})=>sum+lines.length,0),missing=total-left;
  return action.matches.map(({path,lines})=>{
    const shown=lines.slice(0,left);
    if(!shown.length)return '';
    left-=shown.length;
    const rows=shown.map(([number,whole])=>{
      const text=shortLine(whole);
      const ranges=[];
      for(let at=text.indexOf(action.query);action.query&&at>=0;at=text.indexOf(action.query,at+action.query.length))ranges.push([at,at+action.query.length]);
      return codeRow({number,pieces:codePieces(text,codeLanguage(path)),ranges});
    });
    return section(`${esc(path)} <span>${counted(lines.length,'match')}</span>`,codeBlock(rows.join('')),total<=SHORT);
  }).join('')+(missing>0?leftOut(missing):'');
}
// A picture stays out of the text of the page: a screenshot has some hundred kilobytes, and the page compares the text
// of a step again and again. Its address goes when the step goes.
const pictureUrls=new WeakMap(),oldPictures=new FinalizationRegistry(url=>URL.revokeObjectURL(url));
function pictureUrl(picture){
  if(!pictureUrls.has(picture)){
    const data=Uint8Array.fromBase64?.(picture.data)??Uint8Array.from(atob(picture.data),character=>character.charCodeAt(0));
    const url=URL.createObjectURL(new Blob([data],{type:picture.mimeType}));
    pictureUrls.set(picture,url);oldPictures.register(picture,url);
  }
  return pictureUrls.get(picture);
}
function picturesHtml(pictures=[]){
  return pictures.length?`<div class="step-pictures">${pictures.map(picture=>`<img src="${pictureUrl(picture)}" alt="Picture of the result" loading="lazy">`).join('')}</div>`:'';
}
// A sound, a file or a resource looks as in an answer, see embeds/index.js.
function filesHtml(files=[]){
  return files.length?`<div class="step-files">${files.map(file=>require('embeds/markup').placeOf('div',file,esc)).join('')}</div>`:'';
}
const mediaHtml=({pictures,files})=>picturesHtml(pictures)+filesHtml(files);
// The arguments of a tool that has no look of its own.
function inputHtml(input){
  const text=value=>typeof value==='string'?value:JSON.stringify(value,null,2);
  return section('Input',`<dl class="step-input">${Object.entries(input).map(([name,value])=>`<dt>${esc(name)}</dt><dd>${esc(text(value))}</dd>`).join('')}</dl>`);
}
const actionBodies=new WeakMap();
function actionBody(action,inside=false){
  if(!actionBodies.has(action))actionBodies.set(action,buildActionBody(action,inside));
  return actionBodies.get(action);
}
function buildActionBody(action,inside){
  return (action.input?inputHtml(action.input):'')+actionResult(action,inside)+mediaHtml(action);
}
function actionResult(action,inside){
  // Each changed part of a system prompt is a text of its own, so the reader sees which rule or tool changed.
  if(action.prompt)return action.prompt.map(({name,state,...change})=>section(esc(name)+(state?` <span>${{new:'New',gone:'Removed'}[state]}</span>`:''),diffHtml(change))).join('')+(action.missing?.length?plain(`Not known: ${esc(action.missing.join(', '))}`):'');
  if(action.hits)return require('history/search-result').html(action.hits,{esc,section,counted});
  const reason=text=>plain(`<span class="errc">${esc(text)}</span>`);
  const isLong=action.error&&rowsOf(action.error.split('\n'))>SHORT;
  const error=!action.error?'':isLong?reason(shortLine(action.error.split('\n')[0]))+resultHtml(action.error):reason(action.error);
  // The row of an action has room for the name and the folder of its file.
  const file=body=>(inside?'':wholeTarget(esc(action.path)))+body;
  // Below the error of an edit is the change that the agent wanted.
  if(action.after!==undefined)return error+file(diffHtml(action));
  if(error)return error;
  if(action.kind==='run'){
    const always=inside||!action.output||action.command?.includes('\n');
    return (action.command?wholeTarget(codeHtml(action.command,'shell'),always):'')+(action.output?outputHtml(action.output):'');
  }
  if(action.matches)return matchesHtml(action);
  if(action.text!==undefined)return file(readHtml(action));
  return action.output?resultHtml(action.output):'';
}
function actionRow(action,mixed){
  const failed=actionFailed(action),body=actionBody(action,true);
  const target=actionTarget(action),file=['edit','write','read'].includes(action.kind);
  const folder=file?require('links/names').folderOf(target):'';
  const fate=fileFate(action),said=fate&&`<span class="fate">${fateWords[fate][0]}${fate==='renamed'?' from '+esc(fileName(action.from)):''}</span>`;
  const facts=action.error?`<span class="errc">${esc(action.error.split('\n')[0])}</span>`:[said,esc(folder),esc(actionScope(action))].filter(Boolean).join(' · ');
  const row=`${mixed?`<span class="verb">${esc(actionVerb(action))}</span>`:''}<strong${file&&target?` data-path="${esc(target)}"`:''}>${esc(file?fileName(target):target)}</strong>${body?chevron():''}
    <span class="argument">${facts}</span>${action.after!==undefined&&!action.error?changeCount(editDiff(action)):''}<time>${actionTime(action.ms,action.exit)}</time>`;
  return body?`<details class="action-row ${failed?'failed':''}"><summary>${row}</summary><div class="action-body">${body}</div></details>`:
    `<div class="action-row ${failed?'failed':''}"><div class="action-line">${row}</div></div>`;
}
function stepBody(call,actions){
  const script=call.source||(call.name==='codemode'?call.hint:'');
  if(!script&&actions.length===1)return actionBody(actions[0])+mediaHtml(call);
  const mixed=actions.some(({kind})=>kind!==actions[0].kind||kind==='other');
  // A failure always has its row.
  const shown=actions.filter((action,at)=>at<MOST_ACTIONS||actionFailed(action)),missing=actions.length-shown.length;
  // First what the agent ran, then what came out of it, part by part.
  return (script?section('Script',scriptHtml(script),!actions.length,'Formatted for reading. Copy gives the original.'):'')+
    (actions.length?`<div class="action-list">${shown.map(action=>actionRow(action,mixed)).join('')}${missing?leftOut(missing,'action'):''}</div>`:'')+
    (call.result?resultHtml(call.result):call.out?section('Result',plain(call.out)):'')+mediaHtml(call);
}
const scriptColors=new Map();
function scriptHtml(source){
  if(!scriptColors.has(source))scriptColors.set(source,fileHtml(formatScript(source),'script.js',1,'plain'));
  return scriptColors.get(source);
}
// The text for Copy: the diff of an edit, or the result as the agent got it.
function stepOutput(call){
  const actions=stepActions(call),edits=actions.filter(action=>action.after!==undefined&&!action.error);
  if(edits.length)return edits.map(diffText).join('\n\n');
  if(actions[0]?.prompt)return actions[0].prompt.map(diffText).join('\n\n');
  const [action]=actions;
  return call.result||call.output||action?.text||action?.matches?.flatMap(({path,lines})=>lines.map(([n,text])=>`${path}:${n}: ${text}`)).join('\n')||'';
}
// Several changed files show at once, and so does a script where only a part worked. A script without a failure stays one
// line, because a long one would take the whole chat.
function opensItself({actions,failed},{source}){
  return actions.length>1&&(failed>0||!source&&actions.filter(action=>action.after!==undefined).length>1);
}
