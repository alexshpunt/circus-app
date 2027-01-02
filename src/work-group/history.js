// The blocks of work in History. Each one has the steps of one work group in the chat, under the same
// heading. The heading separates the blocks and folds its own, as in the chat. The arrow leads to the chat.
function workBlockHtml({key='',heading,summary='',duration='',rows,live=false,open=live||!summary}){
  return `<details class="work-block" id="block-${key}" data-work="${key}" data-live="${live}" ${open?'open':''}>
    <summary class="work-mark ${summary?'summarized':''}">${summary?summaryHeading(summary,duration,'Go to in Chat'):`<span class="work-heading">${heading}</span>${chevron()}<button class="work-jump" title="Go to in Chat">${stepSigns.sign('goto')}</button>`}</summary>
    <div class="work-list" role="group" aria-label="Steps">${rows}</div></details>`;
}
function historyHtml(groups,turn,index){
  const isCut=({kind})=>kind==='compaction'&&stepFilter.takesCompactions();
  return groups.flatMap(group=>group.parts).filter(part=>part.kind==='work'&&part.memberIds.length||isCut(part)).map(work=>{
    if(isCut(work))return compactEntryHtml(turn,index,work.entry,'side-');
    if(stepFilter.isOn()){
      const shown=work.memberIds.filter(id=>stepFilter.takes(stepIn(turn,id),id));
      return shown.length?bareNotices(shown.map(id=>stepHtml(turn,index,id,true)).join('')):'';
    }
    if(standsAlone(work,turn))return bareNotices(work.memberIds.map(id=>stepHtml(turn,index,id,true)).join(''));
    const rows=stepRows(work,turn,index,id=>stepHtml(turn,index,id,true),true);
    const key=index+'-'+work.id;
    const live=isUnfinished(work,turn);
    const heading=workHeading(work,turn.started),summary=live?unfinishedWork:workSummary(turn,work);
    const preference=workPreference('block-'+key);
    // A line can come long after the work. It must not fold the steps before a reader who does not follow.
    if(preference.unnamed&&summary&&$('activity').follow===false)preference.open??=true;
    preference.unnamed=!summary;
    return workBlockHtml({key,heading,summary,duration:live?spentTime(turn):workDuration(heading),rows,live,open:preference.open});
  }).join('');
}
// History shows the same steps as the chat, so its rows stay empty until the user opens it. Otherwise each chat has all of its
// steps twice, and the browser walks through the hidden ones for each picture that it draws.
let keepsHistory=false;
const isHistoryShown=()=>!$('main').classList.contains('noact');
const hasWork=groups=>groups.some(({parts})=>parts.some(({kind,memberIds})=>kind==='work'&&memberIds.length));
function drawHistoryRow(side,groups,number,progress=''){
  side.isBehind=!keepsHistory&&!isHistoryShown();
  if(!side.isBehind)patchContent(side,receipt(side.turn,true)+historyHtml(groups,side.turn,number)+progress);
}
/** Draws what came while History was closed. */
function drawHistory(){
  if(!keepsHistory&&!isHistoryShown())return;
  turns.forEach((turn,index)=>{
    const side=$('activity').children[index+1];
    if(!side?.isBehind||side.turn!==turn)return;
    drawHistoryRow(side,markLastWork(agentGroups(turn,workRows(turn)),turn),firstTurn()+index);
    embeds.paint(side,{isRunning:!!st.running&&turn===turns.at(-1)});
  });
}
/** A comment stands on a step in History, and its words must be found also while History is closed. */
function keepHistory(){
  if(keepsHistory)return;
  keepsHistory=true;
  drawHistory();
}
// A jump from another place. The targets go to the center together, or their start to the top when
// they are too tall, and light up for a moment.
function showTargets(targets){
  if(!targets.length)return;
  const column=targets[0].closest('.col');
  const area=column.getBoundingClientRect();
  const scale=area.height/column.offsetHeight||1;
  // The player of a voice covers the top, and the message field the bottom.
  const {scrollPaddingTop,scrollPaddingBottom}=getComputedStyle(column),covered=parseFloat(scrollPaddingTop)||0;
  const free=column.clientHeight-covered-(parseFloat(scrollPaddingBottom)||0);
  const {top}=targets[0].getBoundingClientRect();
  const height=(targets.at(-1).getBoundingClientRect().bottom-top)/scale;
  column.scrollTop+=(top-area.top)/scale-covered-Math.max(8,(free-height)/2);
  // Following the latest content would take the targets away again.
  column.follow=atEnd(column);column.followTop=column.scrollTop;
  for(const target of targets){
    target.animate([{background:'var(--selected)'},{background:'var(--selected)',offset:.4},{background:'transparent'}],1400);
  }
}
// Who follows the arrow wants to see the steps, so the target opens. The place of the arrow stays as it was.
function showWork(...groups){
  revealHistory();
  openTargets(groups.map(group=>$('block-'+group.dataset.work)).filter(Boolean));
}
function openTargets(groups){
  for(const group of groups)for(const work of worksAround(group))openWork(work,true);
  showTargets(groups);
}
$('activity').addEventListener('click',event=>{
  const block=event.target.closest('.work-mark')?.parentElement;
  if(!block)return;
  event.preventDefault();
  if(!event.target.closest('.work-jump'))return openWork(block,!block.open);
  panels?.showChat();
  openTargets([...$('chat').querySelectorAll('.work-group,.work-part')].filter(group=>group.dataset.work===block.dataset.work));
});
// agentId: the ID that the agent gave the step. Returns whether the chat has it.
function showStep(agentId){
  const has=step=>step.agentId===agentId||step.members?.includes(agentId);
  const index=turns.findIndex(({tools})=>tools.some(has));
  const target=index>=0&&$(`inline-${index}-${turns[index].tools.findIndex(has)}`);
  if(!target)return false;
  panels?.showChat();
  openTargets([target]);
  return true;
}
// An element in the chat, such as a block of an extension. It can stand in work that is folded.
function showPlace(element){
  panels?.showChat();
  openTargets([element]);
  // Also at the end of the chat, new text of the agent must not take it away.
  holdPlace($('chat'));
}
/** Shows a step in History and opens it. index: the number of its turn, below 0 for an older one. id: its ID in the turn. */
function showHistoryStep(index,id){
  stepFilter.showAll();
  revealHistory();
  const step=stepIn(turnOf(index),id),target=$(`side-${index}-${id}`);
  if(!step||!target)return toast('This step is not in the history');
  step.sideOpen=target.open=true;
  $('activity').follow=false;
  openTargets([target]);
}
// The same step in the other column.
function peerStep(step){
  return $(step.id.replace(/^(side|inline)/,side=>side==='side'?'inline':'side'));
}
function jumpStep(step){
  if(step.id.startsWith('side-'))panels?.showChat();
  else revealHistory();
  const target=peerStep(step);
  if(!target)return;
  for(const work of worksAround(target))openWork(work,true);
  showTargets([target]);
}
