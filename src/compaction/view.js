const compactReasons={manual:'/compact',threshold:'Auto · context threshold',overflow:'Context overflow'};
function compactElapsed(){
  const seconds=Math.floor((clock.now()-compaction.started)/1000);
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}
function compactProgress(){
  return `<div class="compact-run">
    <time>${compaction.time}</time><i aria-hidden="true"></i><span role="status">Compacting context…</span>
    <div class="compact-detail"><span>${compactReasons[compaction.reason]??''}</span><time id="compactElapsed">${compactElapsed()}</time>
      <button data-cancel-compact title="Cancel compaction (Esc)">Cancel</button></div></div>`;
}

function tickCompaction(){
  const elapsed=$('compactElapsed'),value=compactElapsed();
  if(elapsed&&elapsed.textContent!==value)elapsed.textContent=value;
}

function compactEntries(turn){
  // Replay samples mark a boundary after the last reply, not a measured usage event.
  const entries=turn.compactions||[];
  if(!turn.compact)return entries;
  const time=localStamp(turn,turn.responses?.at(-1)?.rt||turn.t);
  return [{summary:turn.compact,time,reason:'threshold'},...entries];
}

// A real agent compacts in the middle of its work too, so its compactions stand between the steps and
// the replies. The samples have no such time: their compactions end the turn.
function compactRows(turn){
  return compactEntries(turn).flatMap(({at},entry)=>at?[{kind:'compaction',id:'k'+entry,timestamp:at,entry}]:[]);
}
function compactHtml(turn,index){
  return compactEntries(turn).map(({at},n)=>at?'':compactEntryHtml(turn,index,n)).join('');
}
function compactEntryHtml(turn,index,n,place=''){
  const entries=compactEntries(turn),entry=entries[n],id=`${place}compact-${index}-${n}`;
  if(entry.summary)return compactDivider(id,n,entry);
  return compactNotice(id,entry,turn===turns.at(-1)&&n===entries.length-1);
}

function compactNotice(id,{error,cancelled,time},latest){
  const label=error?'Compaction failed: '+error:cancelled?'Compaction cancelled. The context is unchanged.':'Nothing to compact yet';
  const retry=error&&latest&&!st.running&&!disconnected;
  return `<div id="${id}" class="compact-notice ${error?'error':''}" role="status">
    <time>${esc(time)}</time><i></i><span>${esc(label)}</span>${retry?'<button data-retry-compact>Retry</button>':''}</div>`;
}

const compactIcon=require('themes/glyphs').withGlyph('<svg class="compact-icon" aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2.5h10M3 13.5h10M8 4.5v3M6 6l2 2 2-2M8 11.5v-3M6 10l2-2 2 2"/></svg>','compact');
// The first message that stays: keptId is its ID from the agent, and firstKept the number of its turn in a sample.
function compactDivider(id,n,{time,keptId,firstKept,tokensBefore}){
  const count=tokensBefore==null?'':`· ${tokensBefore.toLocaleString('en-US')} tokens summarized `;
  const kept=keptId??(turns[firstKept]&&firstKept);
  const jump=kept!==undefined?`<button class="iconbtn" data-kept="${esc(String(kept))}" title="Go to first kept message">${ICONS.goto}</button>`:'';
  return `<details class="compact" id="${id}" data-entry="${n}">
    <summary aria-labelledby="${id}-label">
      <span class="compact-label" id="${id}-label">${compactIcon}<span><b>Context compacted</b> ${count}· <time>${esc(time)}</time></span>${chevron()}</span>
      <span class="compact-actions">${jump}<button class="iconbtn" data-copy-summary title="Copy full summary">${ICONS.copy}</button></span>
    </summary><div class="md"></div></details>`;
}

function summaryOf(el){
  return compactEntries(el.closest('.turn,.a-turn').turn)[el.dataset.entry].summary;
}

function openCompactSummary(el){
  const body=el.querySelector('.md');
  if(!body.hasChildNodes())body.innerHTML=draftEditor.render(summaryOf(el));
}

$('main').addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button)return;
  if(button.hasAttribute('data-cancel-compact')&&compaction&&button.isConnected)return stop();
  if(button.hasAttribute('data-retry-compact'))return compact();
  const result=button.closest('.compact');
  if(!result)return;
  event.preventDefault();
  if(button.hasAttribute('data-copy-summary'))return copy(summaryOf(result));
  const {kept}=button.dataset;
  if(kept===undefined)return;
  if(real)showKept(kept);
  else showMessage($('chat').children[kept]);
});
function showMessage(row){
  const target=row?.querySelector('.u-wrap');
  if(!target)return;
  $('chat').follow=false;
  target.tabIndex=-1;target.focus({preventScroll:true});
  target.scrollIntoView({block:'center'});
  target.animate([{background:'var(--selected)'},{background:'transparent'}],700);
  updateJump();
}
