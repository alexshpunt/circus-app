// The work of a turn in the chat: the heading and all steps, which make the chat longer. A group is
// open while the agent works and folds after, unless the reader has set it or reads further up.
function workGroupHtml({key='',heading,summary='',duration='',warnings='',rows,live=false,open=false}){
  return `<details class="work-group" data-work="${key}" data-live="${live}" ${open?'open':''}>
    <summary class="${summary?'summarized':''}">${summary?summaryHeading(summary+(warnings&&' · '+warnings),duration,historyAction):`<span class="work-heading">${heading}${warnings&&' · '+warnings}</span>${chevron()}<button class="work-jump" title="${historyAction}">${stepSigns.sign('goto')}</button>`}</summary>
    <div class="work-list" role="group" aria-label="Steps">${rows}</div></details>`;
}
const workState=new Map();
function workPreference(key){
  if(!workState.has(key))workState.set(key,{});
  return workState.get(key);
}
// Work with nothing after it was cut short when the turn stopped. Work before a reply was finished.
function markLastWork(groups,turn){
  const work=groups.at(-1)?.parts.at(-1);
  if(work?.kind==='work'&&!standsAlone(work,turn))Object.assign(work,{last:true,stopped:/^(Stopped|Interrupted)\.$/.test(turn.notice)});
  return groups;
}
// Unfinished work has the same heading while it runs, waits for the user or has failed.
const unfinishedWork='Work so far';
function isUnfinished(group,turn){
  return group.state!=='done'||!!group.last&&agentTurn.unfinished(turn);
}
function spentTime(turn){
  return workDuration(workHeading({state:'working',label:'working'},turn.waits||turn.fault?clock.now()-(turn.spent??0)*1000:turn.started));
}
function nowLine(groups,turn){
  const work=groups.at(-1)?.parts.at(-1);
  const headed=work?.kind==='work'&&work.memberIds.length&&!standsAlone(work,turn);
  return agentTurn.now(turn,headed?'':spentTime(turn));
}
function workHeading(group,startedAt){
  const {label,milliseconds}=workLinePresentation({...group,startedAt},clock.now());
  const duration=milliseconds===undefined?'':nativeChat.formatWorkDuration(milliseconds);
  if(group.stopped)return duration?'Stopped after '+duration:'Stopped';
  return duration?label+' '+duration:label;
}
function workHtml(group,turn,index){
  // Before the first step the line below says it all.
  if(!group.memberIds.length)return '';
  if(standsAlone(group,turn))return bareNotices(group.memberIds.map(id=>stepHtml(turn,index,id)).join(''));
  const live=isUnfinished(group,turn),key=index+'-'+group.id,{failed,warnings}=live?{failed:[]}:noticesOf(group,turn);
  const preference=workPreference(key);
  // Folding must not take the steps away from a reader who does not follow the latest content.
  if(preference.live&&!live&&$('chat').follow===false)preference.open??=true;
  preference.live=live;
  const rows=stepRows({...group,memberIds:group.memberIds.filter(id=>!failed.includes(id))},turn,index,id=>{
    const call=stepIn(turn,id);
    const label=call.progress?`<div class="work-progress"><time>${esc(call.progressAt||call.t)}</time><span>·</span><em>${esc(call.progress)}</em></div>`:'';
    return label+stepHtml(turn,index,id);
  });
  // The folded work still tells about those that helped.
  const helpers=live?0:group.memberIds.reduce((sum,id)=>sum+(stepIn(turn,id).subagents?.length??0),0);
  const heading=workHeading(group,turn.started)+(helpers?' · '+counted(helpers,'subagent'):''),summary=live?unfinishedWork:workSummary(turn,group);
  const duration=live?spentTime(turn):workDuration(heading);
  return workGroupHtml({key,heading,summary,duration,warnings,rows,live,open:preference.open??live})
    +(failed.length?bareNotices(failed.map(id=>stepHtml(turn,index,id)).join('')):'');
}
const splitParts=require('work-group/parts');
function workPartHtml({key='',line,duration='',rows,side=false,open=false}){
  return `<details class="work-part" ${side?`id="block-${key}"`:''} data-work="${key}" ${open?'open':''}>
    <summary class="${side?'work-mark ':''}summarized">${summaryHeading(line,duration,side?'Go to in Chat':historyAction)}</summary>
    <div class="work-list" role="group" aria-label="Steps">${rows}</div></details>`;
}
// The steps of one block. A part with a line folds under it, so the steps without one are the latest.
function stepRows(work,turn,index,rowHtml,side=false){
  const stepOf=id=>stepIn(turn,id);
  if(!settingsSource.settings()?.summaries.enabled)return work.memberIds.map(rowHtml).join('');
  const keyOf=ids=>index+'-'+work.id+'-'+ids[0],own=key=>workPreference((side?'block-':'')+key);
  const preference=own(index+'-'+work.id),follows=$(side?'activity':'chat').follow!==false;
  const isRead=id=>stepOf(id)[side?'sideOpen':'open']||id.startsWith('t')&&$((side?'side-':'inline-')+index+'-'+id)?.open;
  const rows=splitParts(work.memberIds,stepOf,isUnfinished(work,turn));
  const html=rows.map(({id,line,ids})=>{
    if(id!==undefined)return rowHtml(id);
    const key=keyOf(ids),part=own(key);
    // A new line must not take the steps away from a reader who looks at them.
    if(preference.apart?.has(ids[0])&&(!follows||ids.some(isRead)))part.open??=true;
    return workPartHtml({key,line,duration:partDuration(ids.map(stepOf),turn),rows:ids.map(rowHtml).join(''),side,open:part.open});
  }).join('');
  preference.apart=new Set(rows.map(({id})=>id).filter(id=>id!==undefined));
  return html;
}
function partDuration(steps,turn){
  const start=step=>step.at??turnTime(turn,step.t);
  return nativeChat.formatWorkDuration(Math.max(...steps.map(step=>start(step)+(step.durationMs??0)))-start(steps[0]));
}
// A group in the chat and its block in History fold apart. Only the block has an ID.
function openWork(group,open){
  group.open=workPreference(group.id||group.dataset.work).open=open;
}
// The part and the block that a step or a part stands in, and the element itself.
function worksAround(element){
  const works=[];
  for(let work=element;work=work?.closest('.work-part,.work-group,.work-block');work=work.parentElement)works.push(work);
  return works;
}
$('chat').addEventListener('click',event=>{
  const group=event.target.closest('.work-part')??event.target.closest('.work-group');
  if(!group)return;
  const summary=event.target.closest('summary');
  if(event.target.closest('.work-jump')){
    event.preventDefault();showWork(group);
  }else if(summary?.parentElement===group){
    event.preventDefault();openWork(group,!group.open);
  }
  // What the reader opens must not vanish when the group folds after the work. A link to a subagent opens nothing here.
  if(summary&&!event.target.closest('.subagent-link')&&!summary.parentElement.matches('.work-group'))for(const around of worksAround(summary.parentElement.parentElement)){
    workPreference(around.dataset.work).open=true;
  }
});
