// The row of a notice from the agent, in the chat and in History. It looks like the row of a step, see call-row-styles.js.
const {wordsOf:noticeWords,isWaiting:waitsForTry,countdown:tryCountdown,counted:countedNotices,retryStep}=require('notice/words');
const isNotice=id=>id[0]==='n';
// The host tells a change of the system prompt, so it is no work of the agent and folds under no heading of its own.
const standsAlone=(part,turn)=>part.kind==='work'&&part.memberIds.length>0&&part.memberIds.every(id=>isNotice(id)||stepIn(turn,id).name==='prompt');
function noticeHtml(notice,index,id,side=false){
  const key=placeOfStep(side)+index+'-'+id,{name,tone,lead,reason,fact,body}=noticeWords(notice),{count,retry}=notice;
  const facts=[lead&&esc(lead),reason&&`<span class="${{failed:'errc',warned:'warnc'}[tone]??''}">${esc(reason)}</span>`,fact&&esc(fact)].filter(Boolean).join(' · ');
  const time=waitsForTry(notice)?tryCountdown(notice,clock.now()):notice.durationMs===undefined?'':elapsed(notice.durationMs);
  const tries=(retry?.tries??[]).map(({attempt,t})=>`<li>Try ${attempt}${retry.limit?' of '+retry.limit:''}${t?' · '+t:''}</li>`).join('');
  const often=count>1?`<p class="notice-facts">${count} times, the last one at ${stampFor(notice.last)}</p>`:'';
  return stepOnce(key,`<details class="call notice-row ${tone}" id="${key}" data-t="${index}" data-j="${id}" ${notice[side===true?'sideOpen':'open']?'open':''}><summary>
    <time>${esc(notice.t)}</time>
    <strong>${name}</strong>${count>1?`<span class="times">×${count}</span>`:''}${chevron()}<time>${time}</time><span class="argument">${facts}</span>
    <div class="call-actions">${stepButtons(side)}<button data-copy-notice title="Copy">${stepSigns.sign('copy')}</button></div></summary>
    <div class="call-content notice-text">${body.filter(Boolean).map(text=>`<p>${esc(text)}</p>`).join('')}${tries&&`<ol>${tries}</ol>`}${often}</div></details>`);
}
// Without work around them, these rows have no heading to fold under.
const bareNotices=rows=>`<div class="work-list kept-notices">${rows}</div>`;
// Finished work folds. What failed must stay in sight, and a warning must not go without a trace.
function noticesOf(work,turn){
  const tones=work.memberIds.filter(isNotice).map(id=>[id,noticeWords(stepIn(turn,id)).tone]);
  const failed=tones.filter(([,tone])=>tone==='failed').map(([id])=>id),warned=tones.filter(([,tone])=>tone==='warned').length;
  return {failed,warnings:warned?countedNotices(warned,'warning'):''};
}
// The clock ticks only while it has a job, and during a pause nothing else gives it one.
let tryBeat;
function followTries(){
  const isPaused=()=>st.running&&turns.at(-1)?.notices?.findLast(waitsForTry)?.retry.until>clock.now();
  if(!isPaused())return;
  tryBeat??=clock.every(1000,()=>{if(!isPaused()){clock.cancel(tryBeat);tryBeat=undefined}});
}
// The pause before the next try gets shorter while nothing is drawn.
function tickNotices(turn){
  const at=turn.notices?.findLastIndex(waitsForTry)??-1;
  if(at<0)return;
  const time=tryCountdown(turn.notices[at],clock.now());
  for(const side of ['inline','side']){
    const shown=$(side+'-'+(firstTurn()+turns.indexOf(turn))+'-n'+at)?.querySelector('summary>time:nth-of-type(2)');
    if(shown&&shown.textContent!==time)shown.textContent=time;
  }
  const line=$('chat').querySelector('.now .doing'),step=retryStep(turn.notices,clock.now());
  if(line&&!turn.quiet&&line.textContent!==step)line.textContent=step;
}
