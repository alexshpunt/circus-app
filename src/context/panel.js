// The section Context of the tab Usage: what fills the context, from the largest part to the smallest.
const contextPanel=(()=>{
  const {view,body}=usageSection('usageContext','Context');
  const opened=new Set();
  // Makes the inside of each closed row. The texts can be the whole conversation, so only an open row has them.
  const bodies=new Map();
  let painted,shown;

  // An extension can change what the agent sends, and the session does not keep this.
  const ONCE={added:['Added once','added this only for the last request.'],
    changed:['Changed once','changed this only for the last request. The session keeps the old text.'],
    removed:['Removed once','left this out of the last request. The session keeps it.']};
  const share=(tokens,limit)=>tokens&&tokens/limit<.001?'<0.1%':(tokens/limit*100).toFixed(1)+'%';
  const sizes=(tokens,limit)=>`<span class="context-size">${tokenCount(tokens)}</span><span class="context-share">${esc(share(tokens,limit))}</span>`;
  function fold(key,cls,title,body){
    bodies.set(key,body);
    return `<details class="${cls}" data-key="${key}" ${opened.has(key)?'open':''}><summary>${title}</summary>${opened.has(key)?body():''}</details>`;
  }
  function itemHtml(part,entry,limit){
    const detail=(entry.detail||'').replace(/\s+/g,' ').slice(0,160);
    const [once,done]=ONCE[entry.requestOnly]||[],story=once&&esc(`${entry.source||'An extension'} ${done}`);
    const label=once?`<small title="${story}">${once}</small>`:'';
    const title=mark=>`<span class="context-name"><b>${esc(entry.name)}</b>${mark}${label}${detail?`<span>${esc(detail)}</span>`:''}</span>${sizes(entry.tokens,limit)}`;
    if(!entry.text)return `<div class="context-item">${title('')}</div>`;
    return fold(part.kind+'-'+entry.id,'context-item',title(chevron()),()=>`${once?`<p>${story}</p>`:''}<pre>${esc(entry.text)}</pre>`);
  }
  function partHtml(part,limit){
    const title=`<i class="context-dot" data-part="${part.kind}"></i><span class="context-name"><b>${part.name}</b>${chevron()}</span>${sizes(part.tokens,limit)}`;
    return fold(part.kind,'context-part',title,()=>`<div class="context-items">${part.items.map(entry=>itemHtml(part,entry,limit)).join('')}</div>`);
  }
  function html({percent,used,limit,parts,isReading}){
    const agent=esc(HH().name),bar=parts||[{kind:'total',tokens:percent}];
    const width=part=>parts?part.tokens/limit*100:percent;
    const action=compaction?'<span role="status">Compacting…</span>':sessionIdle()?`<button data-compact>${compactIcon}Compact</button>`:'';
    const free=`<div class="context-part context-free"><i class="context-dot"></i><span class="context-name">Free</span>${sizes(limit-used,limit)}</div>`;
    const note=!parts&&isReading?'':!parts?`${agent} reports only the total.`:st.harness==='claude'?
      `The size of each part is an estimate. ${agent} does not show the text of hidden thinking.`:`${agent} estimates the size of each part.`;
    return `<header><div><b>${percent.toFixed(1)}% used</b>${limit?`<span>${tokenCount(used)} of ${tokenCount(limit)} tokens</span>`:''}</div>${action}</header>
      <div class="context-bar" aria-hidden="true">${bar.map(part=>`<i data-part="${part.kind}" style="width:${width(part)}%"></i>`).join('')}</div>
      ${parts?parts.map(part=>partHtml(part,limit)).join('')+free:''}<p>${note}</p>`;
  }
  const comparable=report=>html(report).replaceAll(' open>','>');
  // The report changes only between replies. An equal one must not touch the open text or the selection.
  function update(){
    const report=contextReport(),next=comparable(report);
    shown=report;
    if(next===painted)return;
    painted=next;
    bodies.clear();
    const panel=view.parentElement,top=panel.scrollTop;
    body.innerHTML=html(report);
    panel.scrollTop=top;
  }
  view.addEventListener('toggle',({target})=>{
    if(!target.isConnected)return;
    const {key}=target.dataset;
    opened[target.open?'add':'delete'](key);
    if(target.open===(target.children.length>1))return;
    if(target.open)target.insertAdjacentHTML('beforeend',bodies.get(key)());
    else target.lastElementChild.remove();
    // The row changed in place, so the next equal report has nothing to paint.
    painted=comparable(shown);
  },true);
  view.addEventListener('click',event=>{
    if(!event.target.closest('[data-compact]'))return;
    compact();
    view.parentElement.focus({preventScroll:true});
  });
  return {view,update};
})();
