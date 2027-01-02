document.head.append(Object.assign(document.createElement('style'),{textContent:require('call-row/styles')}));
const stepSigns=require('step-signs')({goto:ICONS.goto,copy:ICONS.copy,comment:composerIcon('comment'),
  zoom:'<svg viewBox="0 0 16 16" stroke="currentColor" fill="none" stroke-width="1.5"><circle cx="6.4" cy="6.4" r="4.3"/><path d="m9.5 9.5 4 4"/></svg>'});
document.head.append(Object.assign(document.createElement('style'),{textContent:stepSigns.css}));
// Code looks as large as the text around it. The same height of the letters is not enough, because
// the letters of the code font are wider. The size is the middle between both matches.
function matchCodeSize(){
  const ctx=document.createElement('canvas').getContext('2d');
  const measure=family=>{
    ctx.font='200px '+family;
    return ctx.measureText('x').actualBoundingBoxAscent*ctx.measureText('abcdefghijklmnopqrstuvwxyz').width;
  };
  const ratio=Math.sqrt(measure('"Segoe UI",system-ui')/measure(getComputedStyle($('main')).getPropertyValue('--mono')));
  if(Number.isFinite(ratio))document.documentElement.style.setProperty('--mono-size',13.2*ratio+'px');
}
document.fonts.load('13.2px RunnerMono').then(matchCodeSize,matchCodeSize);
document.head.append(Object.assign(document.createElement('style'),{textContent:require('work-group/filter').css+require('history/search-result').css+require('settings/history').css+require('settings/projects').css+require('memory/settings').css+require('tasks/copy-settings').css}));
const stepFilter=require('work-group/filter')({area:$('activity'),turns:()=>turns??[],actionsOf:stepActions,hasFailed:actionFailed,toneOf:notice=>noticeWords(notice).tone,
  compactionsOf:compactEntries,open:options=>Pop.open(options),item:(...given)=>item(...given),
  older:{place:()=>real?.conversation.before,countFailed:()=>real.countFailed()},
  changed(){turns.forEach(renderTurn);olderTurns&&olderTurns.fill()}});
const stampFor=ms=>new Date(ms).toTimeString().slice(0,8);
// Minimal hides the seconds (chat.css). The tooltip always has them.
const timeMarkup=time=>time?`<span title="${time}">${time.slice(0,5)}<i class="seconds">${time.slice(5)}</i></span>`:'<span></span>';
const localStamp=(turn,t)=>turn.recorded?stampFor(Date.parse(turn.date+'T'+t+'Z')):t;
function attachMetadata(history){
  for(const turn of history)for(const call of turn.tools)call.t=stampFor(call.at);
  return history;
}
function elapsed(ms){return ms<1000?ms+' ms':(ms/1000).toFixed(1)+' s'}
const commentButton=()=>`<button data-comment-call title="Comment">${stepSigns.sign('comment')}</button>`;
// Where a step stands: in the chat (false), in History (true) or in the work of a subagent.
const APART='apart';
const placeOfStep=side=>side===APART?'apart-':side?'side-':'inline-';
// The work of a subagent is in no other column.
const jumpButton=side=>side===APART?'':`<button data-jump-call title="${side?'Go to in Chat':historyAction}">${stepSigns.sign('goto')}</button>`;
const stepButtons=side=>side===APART?'':commentButton()+jumpButton(side);
function callHtml(call,i,j,side=false){
  const key=`${i}-${j}`,id=placeOfStep(side)+key;
  if(call.subagents)return subagentView.list.stepHtml(call,{id,turn:i,index:j,side,open:call[side===true?'sideOpen':'open']??side!==true});
  const step=describeStep(call),{actions}=step,failed=call.fail||actions.length===1&&actionFailed(actions[0]);
  const body=subagentView.list.referencesHtml(call)+stepBody(call,actions);
  const state=call.cancelled?(call.cancelled===true?'Stopped':call.cancelled):call.live?(call.name==='bash'?'running':''):actionTime(call.durationMs,call.exit);
  const facts=esc([step.target,step.scope].filter(Boolean).join(' · '))+(step.error?` · <span class="errc">${esc(step.error.split('\n')[0])}</span>`:'');
  const notes=(actions.length>1&&step.failed?`<span class="step-failed">${step.failed} failed</span>`:'')+(step.changed?changeCount(step):'')+subagentView.list.linksHtml(call);
  const open=call[side===true?'sideOpen':'open']??opensItself(step,call);
  // Zoom shows only on a clipped step and keeps its place, so it is first: the other buttons stand together.
  const zoom=side?'':`<button data-zoom-call title="Zoom ${esc(call.name)}">${stepSigns.sign('zoom')}</button>`;
  const buttons=zoom+stepButtons(side);
  return stepOnce(id,`<details class="call ${failed?'failed':''}" id="${id}" data-t="${i}" data-j="${j}" ${open?'open':''}><summary data-tool title="${esc(call.t+' · '+call.name)}" ${failed?'aria-label="Failed: '+esc(step.verb+' '+step.target)+'"':''}>
    <time class="${call.live?'pending':''}">${esc(call.t)}</time>
    <strong>${esc(step.verb)}</strong>${chevron()}<time>${state}</time><span class="argument">${facts}</span>${notes}
    <div class="call-actions">${buttons}<button data-copy-call title="Copy">${stepSigns.sign('copy')}</button></div></summary>
    <div class="call-content">${body||`<span>${state} · ${esc(call.t)}</span>`}</div></details>`);
}
function thoughtHtml(thought,index,id,side=false){
  const key=placeOfStep(side)+index+'-'+id;
  const text=esc(thought.text);
  return stepOnce(key,`<details class="thought" id="${key}"${real?'':' title="Simulated thinking"'}><summary><time>${thought.t??stampFor(thought.at)}</time>
    <strong>Thinking</strong>${chevron()}<time></time><span class="argument">${text.replaceAll("**","")}</span>
    <div class="call-actions">${stepButtons(side)}<button data-copy-thought title="Copy thinking">${stepSigns.sign('copy')}</button></div></summary><em>${text}</em></details>`);
}
// A turn has four kinds of steps. The ID tells the kind: a thought is t0, a message of another agent m0, a notice n0, a call 0.
function stepIn(turn,id){
  const kind={t:'thoughts',m:'messages',n:'notices'}[id[0]];
  return kind?turn[kind][id.slice(1)]:turn.tools[id];
}
// It draws steps before the later parts of the page are there, so it asks for those only when it needs them.
// The steps of a subagent look as those of the chat, and all of them show, also one that runs.
const subagentView=require('subagents/view')({
  main:$('main'),documents:()=>$('documents'),store:()=>real?.subagents,panels:()=>panels,patch:(...given)=>patchContent(...given),
  markdown:text=>draftEditor.renderAnswer(text),stepHtml:(turn,key,id)=>stepHtml(turn,key,id,APART),
  stepsOf:turn=>[...turn.tools.map(({at,isStart},j)=>({at,isStart,id:String(j)})).filter(({isStart})=>!isStart),...turn.thoughts.map(({at},j)=>({at,id:'t'+j})),...(turn.notices??[]).map(({at},j)=>({at,id:'n'+j}))],
  list:{agent:()=>st.harness,duration:ms=>nativeChat.formatWorkDuration(ms),once:(...given)=>stepOnce(...given),buttons:side=>stepButtons(side)}
});
function stepHtml(turn,index,id,side=false){
  const step=stepIn(turn,id);
  if(id[0]==='m')return agentMessages.html(step,index,id,side);
  if(isNotice(id))return noticeHtml(step,index,id,side);
  return (id[0]==='t'?thoughtHtml:callHtml)(step,index,id,side);
}
function rowTime(row){return row.startedAt??row.timestamp}
// A step comes here when it is over: until then it is the line below. That line is away while the work
// waits for the user or broke off, so an unfinished step stands here then.
function workRows(turn){
  const unfinished=agentTurn.unfinished(turn),thoughts=turn.thoughts||[];
  const rows=turn.tools.map((c,j)=>({kind:'tool',id:String(j),startedAt:c.at??turnTime(turn,c.t),durationMs:c.durationMs,resultTimestamp:c.end}))
    .filter(({id})=>(unfinished||!turn.tools[id].live)&&!turn.tools[id].isStart);
  // The message that woke the agent came at the same time as its work, or just before.
  rows.unshift(...(turn.messages??[]).map((message,j)=>({kind:'delivery',id:'m'+j,timestamp:message.at,delivery:message})));
  for(const [j,thought] of (turn.thinking?thoughts.slice(0,-1):thoughts).entries()){
    rows.push({kind:'reasoning',id:'t'+j,timestamp:thought.at});
  }
  // They take part in the work like a thought, because they show no result.
  rows.push(...(turn.notices??[]).map(({at},j)=>({kind:'reasoning',id:'n'+j,timestamp:at})));
  return rows.sort((a,b)=>rowTime(a)-rowTime(b));
}
function turnTime(turn,t){return Date.parse(`${turn.date||'2000-01-01'}T${t}Z`)}
// What extensions draw at this time of the chat. What came before the first message stands in the first turn, unless the
// chat has older turns that are not here yet.
function drawnRows(turn){
  const next=turns[turns.indexOf(turn)+1],began=({at,...own})=>at??turnTime(own,own.t);
  const isFirst=turn===turns[0]&&!real?.conversation.before;
  return answerEntries?.rows(isFirst?-Infinity:began(turn),next?began(next):Infinity)??[];
}
function agentGroups(turn,work){
  const live=!!(turn.working||turn.tools.some(c=>c.live)),drawn=drawnRows(turn);
  if(!work.length&&!drawn.length&&!turn.responses?.length&&turn.reply===undefined&&!live&&!compactRows(turn).length)return [];
  const ms=t=>turnTime(turn,t);
  const rows=work.concat(compactRows(turn),drawn);
  for(const [j,response] of (turn.responses||[]).entries())rows.push({kind:'assistant',id:'r'+j,timestamp:response.at??ms(response.rt),html:draftEditor.renderAnswer(response.text)});
  if(turn.responses)rows.sort((a,b)=>rowTime(a)-rowTime(b));
  if(turn.reply!==undefined)rows.push({kind:'assistant',id:'reply',timestamp:ms(turn.t)+1000*turn.seconds,html:turn.reply});
  rows.unshift({kind:'user',id:'user',timestamp:ms(turn.t)});
  return nativeChat.chatWorkGroups(rows,{active:!!live},{splitAfterPause:true}).filter(g=>g.kind==='agent');
}
function partHtml(part,turn,index){
  if(part.kind==='work')return workHtml(part,turn,index);
  if(part.kind==='communication')return part.memberIds.map(id=>stepHtml(turn,index,id)).join('');
  if(part.kind==='compaction')return compactEntryHtml(turn,index,part.entry);
  return `<div class="response" data-answer="${esc(answerOf([part],turn,index)[0][0]??'')}">${part.html}</div>`;
}
// The texts of an answer with their IDs. A sample has no IDs of an agent.
function answerOf(parts,turn,index){
  const ids=parts.flatMap(({id,memberIds})=>memberIds??[id]).filter(id=>/^r(?:\d+|eply)$/.test(id));
  const texts=ids.map(id=>turn.responses?.[id.slice(1)]);
  return [ids.map((id,i)=>texts[i]?.agentId??`sample-${index}-${id}`),texts.map(text=>text?.text).filter(Boolean).join('\n\n')];
}
// The places of the last answer among the texts of the turn. What the agent said between its steps is not the answer.
function lastTexts(parts){
  const isText=({id})=>/^r(?:\d+|eply)$/.test(id),end=parts.findLastIndex(isText)+1;
  return parts.slice(parts.slice(0,end).findLastIndex(part=>!isText(part))+1,end).map(({id})=>id);
}
// What the agent answered in the turns before this one, if something else than the user woke it since their message.
function answersBefore(turn){
  const answers=[];
  for(let at=turns.indexOf(turn);at>0&&!turns[at].user;at--){
    const {responses=[]}=turns[at-1];
    answers.unshift(...responses.filter((response,index)=>response.text&&(response.isFinal||index===responses.length-1)));
  }
  return answers;
}
// The texts on which the agent stopped in this turn: its report, and what it added after something woke it. What it said between its
// steps is not one of them.
function finalTexts(parts,turn,isWorking){
  const finals=[],run=[];
  for(const part of parts){
    if(/^r(?:\d+|eply)$/.test(part.id)){
      run.push(part);
      if(turn.responses?.[part.id.slice(1)]?.isFinal)finals.push(...run.splice(0));
    }else if(part.kind==='work'||part.kind==='communication')run.length=0;
  }
  return isWorking?finals:finals.concat(run);
}
function agentHtml(groups,turn,index){
  return groups.map((g,n)=>{
    // One time serves the message and its reply. The reply gets its own after two quiet minutes, or if the message has none.
    // A replay without times leaves the time of its turns empty.
    const timed=turn.recorded||real&&turn.t;
    const stamp=timed&&Number.isFinite(g.startedAt)?stampFor(g.startedAt):localStamp(turn,turn.t);
    const late=n||turn.user===''||turn.recorded&&g.startedAt-turnTime(turn,turn.t)>=120_000;
    // The row of a message has its own time.
    const start=g.parts[0]?.kind==='communication'?'':late||turn.receipt==='follow-up'?`<div class="r-meta">${timeMarkup(stamp)}</div>`:'';
    // The buttons belong to the finished reply, so a compaction, a notice or a change of the system prompt after it stands below them.
    const end=turn.working?g.parts.length:g.parts.findLastIndex(part=>part.kind!=='compaction'&&!standsAlone(part,turn))+1;
    const html=parts=>parts.map(part=>partHtml(part,turn,index)).join('');
    if(!end)return html(g.parts);
    const shown=g.parts.slice(0,end),last=lastTexts(shown);
    // The words on which the agent stopped since the message of the user. An extension can read them aloud.
    const isWorking=turn.working&&n===groups.length-1;
    let finals=finalTexts(groups.slice(0,n).flatMap(one=>one.parts).concat(shown),turn,isWorking);
    if(!finals.length&&!isWorking)finals=shown.filter(({id})=>last.includes(id));
    const [finalIds,finalWords]=answerOf(finals,turn,index);
    const before=isWorking?[]:answersBefore(turn),firstId=before[0]?.agentId??finalIds[0];
    const lastWords=isWorking?undefined:[...before.map(({text})=>text),finalWords].filter(Boolean).join('\n\n');
    // A quiet pause can part a message from its reply. The buttons of its row are enough for it.
    const acts=g.parts.every(part=>part.kind==='communication')?'':`<div class="acts left"><button class="iconbtn" title="${historyAction}">${ICONS.goto}</button><button class="iconbtn" title="Copy">${ICONS.copy}</button>${forkButton.markup(turn,answerOf(g.parts,turn,index)[0].at(-1),n===groups.length-1)}${messageFooters?.markup(...answerOf(shown,turn,index),lastWords,finalIds.at(-1),firstId)??''}${moreButton.markup(last)}</div>`;
    return `<div class="reply-wrap">${start}<div class="reply md">${html(g.parts.slice(0,end))}</div>
      ${acts}</div>`+html(g.parts.slice(end));
  }).join('');
}
$('main').addEventListener('click',event=>{
  const b=event.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-subagent')){event.preventDefault();return subagentView.open(b.dataset.subagent)}
  if(b.hasAttribute('data-copy-thought'))return copy(b.closest('.thought').querySelector('em').textContent);
  if(b.hasAttribute('data-copy-notice')){
    event.preventDefault();
    const {t,j}=b.closest('.call').dataset;
    return copy(noticeWords(stepIn(turnOf(t),j)).body.filter(Boolean).join('\n'));
  }
  if(b.hasAttribute('data-jump-call')){event.preventDefault();return jumpStep(b.closest('.call,.thought'))}
  if(b.matches('[data-copy-message],[data-open-sender]')){event.preventDefault();return agentMessages.press(b)}
  if(b.hasAttribute('data-edit'))return editButton.press(b.closest('.turn'));
  if(b.hasAttribute('data-fork'))return forkButton.press(b,b.closest('.turn').turn);
  if(b.hasAttribute('data-more'))return moreButton.press(b);
  if(b.hasAttribute('data-comment-call')){event.preventDefault();return contents.commentStep(b.closest('.call,.thought'))}
  const call=b.closest('.call');
  // The text of a message has buttons of its own, and so has a row that an extension draws.
  if(!call?.dataset.j||call.matches('.hc'))return;
  event.preventDefault();
  const entry=turnOf(call.dataset.t).tools[call.dataset.j];
  const main=entry.source||entry.cmd||entry.path||describeStep(entry).target,output=stepOutput(entry)||call.querySelector('.tool-section:last-child pre .okc')?.parentElement.textContent||'';
  if(b.hasAttribute('data-zoom-call')){
    showText(entry.name,main);
  }
  if(b.hasAttribute('data-copy-call')){
    const items=toolCopyFormats(entry.name).map(({id,label})=>({id,name:label,off:id==='output'&&!output}));
    Pop.open({anchor:b,items,width:240,align:'right',onPick:item=>copy(formatToolCopy({main,output},item.id))});
  }
});
require('reveal').watch($('main'));
$('main').addEventListener('toggle',event=>{
  const el=event.target;if(!el.isConnected)return;
  if(el.matches('.compact')&&el.open)return openCompactSummary(el);
  // A step opens only where the reader opened it. The other column stays as it was.
  if(el.matches('.call[data-j]')){
    stepIn(turnOf(el.dataset.t),el.dataset.j)[el.id.startsWith('side-')?'sideOpen':'open']=el.open;
  }
},true);

const callObserver=new ResizeObserver(entries=>{
  for(const entry of entries){
    const text=entry.target;
    if(text.clientWidth)text.closest('summary').classList.toggle('clipped',text.scrollWidth>text.clientWidth+1);
  }
});
function refreshCallLayout(root){
  root.querySelectorAll('.argument').forEach(el=>callObserver.observe(el));
}
function tickWork(){
  const turn=turns.at(-1);
  if(!turn||!st.running)return;
  if(compaction)return tickCompaction();
  const spent=spentTime(turn);
  for(const time of $('main').querySelectorAll(':is(#chat,#activity)>:last-child :is([data-live=true]>summary>time,.now>time)')){
    if(time.textContent!==spent)time.textContent=spent;
  }
  tickNotices(turn);
  agentTurn.tick(turn);
}
// One window for any long text: a step, a file or the shortcuts.
function showText(title,text){
  $('toolZoomName').textContent=title;
  $('toolZoomText').textContent=text;
  $('toolZoomCopy').onclick=()=>copy(text);
  require('modal')($('toolZoom'));
}
$('toolZoomCopy').innerHTML=ICONS.copy;
$('toolZoomClose').innerHTML=require('cross').cross;
$('toolZoomClose').onclick=()=>$('toolZoom').close();
