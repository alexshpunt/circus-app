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
// The end of the output says how a command ended, so the start folds.
function outputHtml(output,limit=16){
  const lines=output.replace(/\n$/,'').split('\n').map(line=>{
    const style=/^\s*(✖|✗|not ok\b|\w*Error\b|error\b|FAIL)/i.test(line)?'errc':/^\s*(✔|✓|ok\b|PASS)/.test(line)?'okc':'';
    return {pieces:[{text:line,style}]};
  });
  const cut=lines.length>limit+3?lines.length-limit:0;
  return codeBlock((cut?codeGap(lines.slice(0,cut),'earlier lines'):'')+lines.slice(cut).map(codeRow).join(''),'plain');
}
function matchesHtml(action){
  return action.matches.map(({path,lines})=>{
    const rows=lines.map(([number,text])=>{
      const ranges=[];
      for(let at=text.indexOf(action.query);action.query&&at>=0;at=text.indexOf(action.query,at+action.query.length))ranges.push([at,at+action.query.length]);
      return codeRow({number,pieces:codePieces(text,codeLanguage(path)),ranges});
    });
    return section(`${esc(path)} <span>${counted(lines.length,'match')}</span>`,codeBlock(rows.join('')));
  }).join('');
}
const actionBodies=new WeakMap();
function actionBody(action,inside=false){
  if(!actionBodies.has(action))actionBodies.set(action,buildActionBody(action,inside));
  return actionBodies.get(action);
}
function buildActionBody(action,inside){
  const error=action.error?plain(`<span class="errc">${esc(action.error)}</span>`):'';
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
  if(action.text!==undefined)return file(fileHtml(action.text,action.path,action.line));
  return action.output?section('Result',plain(esc(action.output))):'';
}
function actionRow(action,mixed){
  const failed=actionFailed(action),body=actionBody(action,true);
  const target=actionTarget(action),file=['edit','write','read'].includes(action.kind);
  const folder=file&&target.includes('/')?target.slice(0,target.lastIndexOf('/')):'';
  const fate=fileFate(action),said=fate&&`<span class="fate">${fateWords[fate][0]}${fate==='renamed'?' from '+esc(fileName(action.from)):''}</span>`;
  const facts=action.error?`<span class="errc">${esc(action.error.split('\n')[0])}</span>`:[said,esc(folder),esc(actionScope(action))].filter(Boolean).join(' · ');
  const row=`${mixed?`<span class="verb">${esc(actionVerb(action))}</span>`:''}<strong${file&&target?` data-path="${esc(target)}"`:''}>${esc(file?fileName(target):target)}</strong>${body?chevron():''}
    <span class="argument">${facts}</span>${action.after!==undefined&&!action.error?changeCount(editDiff(action)):''}<time>${actionTime(action.ms,action.exit)}</time>`;
  return body?`<details class="action-row ${failed?'failed':''}"><summary>${row}</summary><div class="action-body">${body}</div></details>`:
    `<div class="action-row ${failed?'failed':''}"><div class="action-line">${row}</div></div>`;
}
function stepBody(call,actions){
  const script=call.source||(call.name==='codemode'?call.hint:'');
  if(!script&&actions.length===1)return actionBody(actions[0]);
  const mixed=new Set(actions.map(action=>action.kind)).size>1;
  // First what the agent ran, then what came out of it, part by part.
  return (script?section('Script',scriptHtml(script),!actions.length,'Formatted for reading. Copy gives the original.'):'')+
    (actions.length?`<div class="action-list">${actions.map(action=>actionRow(action,mixed)).join('')}</div>`:'')+
    (call.result?section('Result',plain(esc(call.result))):call.out?section('Result',plain(call.out)):'');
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
  const [action]=actions;
  return call.result||call.output||action?.text||action?.matches?.flatMap(({path,lines})=>lines.map(([n,text])=>`${path}:${n}: ${text}`)).join('\n')||'';
}
// Several changed files show at once, and so does a script where only a part worked.
function opensItself({actions,failed}){
  return actions.length>1&&(failed>0||actions.filter(action=>action.after!==undefined).length>1);
}
