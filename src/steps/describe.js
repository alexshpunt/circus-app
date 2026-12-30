// What a step did, in words. A step is one tool call. A script (codemode) can do many things in one
// call, so a step has a list of actions: {kind, path, query, command, before, after, text, matches, output, error, ms}.
// A tool without a kind has the words that say what it did, such as Clicked, and its whole input.
const actionKinds={read:'read',write:'write',edit:'edit',replace:'edit',insert:'edit',delete:'edit',
  search:'search',grep:'search',find:'search',file_search:'search',web_search:'search',bash:'run'};
// The first kind names the step. A change matters more to the reader than what the agent read for it.
const kindOrder=['edit','write','run','search','read','other'];
const kindWords={
  edit:['Edited','Editing','Changed','Changing','file'],
  write:['Wrote','Writing','Wrote','Writing','file'],
  run:['Ran','Running','Ran','Running','command'],
  search:['Searched','Searching','Ran','Running','search'],
  read:['Read','Reading','Read','Reading','file'],
};
const doneActions=new WeakMap();
function stepActions(call){
  if(call.actions)return call.actions;
  if(call.live)return callActions(call);
  if(!doneActions.has(call))doneActions.set(call,callActions(call));
  return doneActions.get(call);
}
function callActions(call){
  const kindOf=name=>actionKinds[name]||'other';
  if(call.nested)return call.nested.map(({name,file,ms})=>({kind:kindOf(name),name,path:file,ms}));
  if(call.name==='codemode')return [];
  const target=call.cmd||call.hint||call.args||call.query||'',kind=kindOf(call.name);
  return [{...call,kind,ms:call.durationMs,exit:call.exit,error:call.fail&&kind!=='run'?call.result||'Failed':undefined,
    path:call.path||target,query:call.query||target,command:target,output:call.output??call.result}];
}
const counted=(n,word)=>`${n} ${word}${n===1?'':/ch$/.test(word)?'es':'s'}`;
const fileName=path=>path?require('links/names').nameOf(path):'';
function actionFailed(action){return !!action.error||action.exit>0}
function actionTarget(action){
  if(action.kind==='other')return action.path||'';
  return (action.kind==='run'?action.command:action.kind==='search'?action.query:action.path)||action.path||action.name||'';
}
// How much the agent saw: the lines of a file or the matches of a search.
function actionScope({matches,text,line=1,range,purpose,scope}){
  if(scope)return scope;
  if(matches)return counted(matches.reduce((sum,{lines})=>sum+lines.length,0),'match')+' in '+counted(matches.length,'file');
  if(text!==undefined)return `lines ${line}–${line+text.replace(/\n$/,'').split('\n').length-1}`;
  if(range)return `lines ${range.join('–')}`;
  return purpose??'';
}
// What happened to the file, if it is more than an ordinary edit and the agent told enough to know it.
const fateWords={new:['New','Created','Creating'],deleted:['Deleted','Deleted','Deleting'],
  renamed:['Renamed','Renamed','Renaming'],rewritten:['Rewritten','Rewrote','Editing']};
function fileFate(action){
  if(action.error)return '';
  if(action.deleted)return 'deleted';
  if(action.from)return 'renamed';
  if(action.before==='')return 'new';
  if(!action.before||action.after===undefined)return '';
  const {rows,removed}=editDiff(action),kept=rows.filter(row=>row.kind==='same'&&row.text.trim()).length;
  return removed>=8&&kept<removed*.2?'rewritten':'';
}
function actionVerb(action,live){
  if(action.kind==='other')return action.words?.[live?1:0]??action.name;
  const fate=fileFate(action);
  if(fate)return fateWords[fate][live?2:1];
  return kindWords[action.kind][live?1:0];
}
// One file can get several edits. The reader counts files.
function countActions(kind,actions){
  return ['run','search','other'].includes(kind)||!actions[0].path?actions.length:new Set(actions.map(action=>action.path)).size;
}
function describeStep(call){
  const actions=stepActions(call);
  if(!actions.length)return {verb:call.live?'Running a script':'Ran a script',target:scriptPurpose(call.source||call.hint),actions,error:call.error};
  const failed=actions.filter(actionFailed);
  const changes=actions.filter(action=>action.after!==undefined&&!action.error).map(editDiff);
  const sum=name=>changes.reduce((total,change)=>total+change[name],0);
  const facts={actions,error:call.error,failed:failed.length,added:sum('added'),removed:sum('removed'),changed:changes.length>0};
  // Some agents tell only that a script ran a command, not which one. Then the script is all there is to show.
  const known=action=>action.path||action.query||action.command||action.kind==='other';
  if(!actions.some(known)){
    const [{kind}]=actions,total=actions.filter(action=>action.kind===kind).length,words=kindWords[kind];
    if(total===actions.length)return {...facts,verb:words[call.live?3:2]+' '+(total>1?counted(total,words[4]):'a '+words[4]),target:scriptPurpose(call.source||call.hint)};
  }
  if(actions.length===1)return {...facts,verb:actionVerb(actions[0],call.live),target:actionTarget(actions[0]),scope:actionScope(actions[0]),error:actions[0].error??call.error};
  const groups=kindOrder.map(kind=>[kind,actions.filter(action=>action.kind===kind)]).filter(([,list])=>list.length);
  const phrase=([kind,list],live)=>{
    // What failed has its own count.
    const done=list.filter(action=>!action.error),total=countActions(kind,done.length?done:list);
    if(kind==='other')return `${live?'Using':'Used'} ${counted(total,'tool')}`;
    const words=kindWords[kind];
    return `${words[live?3:2]} ${counted(total,words[4])}`;
  };
  const names=[...new Set(groups[0][1].filter(known).map(action=>['run','search','other'].includes(action.kind)?actionTarget(action):fileName(action.path)||action.name))];
  const also=groups.slice(1).map(group=>phrase(group).toLowerCase()).join(', ');
  return {...facts,verb:phrase(groups[0],call.live),target:[names.filter(Boolean).join(', '),also&&'also '+also].filter(Boolean).join(' · ')};
}
// The same in a few words, for a place without room for a command or a pattern. Some agents say themselves what a command is for.
function briefAction(action){
  if(!action)return 'Running a script';
  const {kind,purpose,path,words,name}=action;
  if(purpose)return purpose;
  if(kind==='run')return 'Running a command';
  if(kind==='search')return 'Searching';
  if(kind==='other')return words?[words[1],path].filter(Boolean).join(' '):'Using '+name;
  return [actionVerb(action,true),fileName(path)].filter(Boolean).join(' ');
}
// A comment at the start of a script says what it is for.
function scriptPurpose(source=''){
  return source.trim().match(/^\/\/\s*([^\n]+)/)?.[1]||source.replace(/\s+/g,' ').trim();
}
