// The menu of models: providers on the left, models on the right, and facts about the marked model below.
// With one provider it is a plain list. used is the size of the chat in thousands of tokens. none: the name of the row for
// no model, only where the user can leave it out. pick() gets undefined for it.
const modelSize=n=>n>=1000?n/1000+'M':n+'k';
function modelPicker({models,current,recent,none,used=0,canCompact,pick,compactAndPick}){
  const providers=[...new Set(models.map(m=>m.from))],many=providers.length>1,tabs=[...(recent.length?['Recent']:[]),...providers];
  const money=n=>'$'+(n<1?n.toFixed(2):n);
  let el,list,foot,filter,tab=recent.length?'Recent':models.find(m=>m.key===current)?.from??providers[0],query='',shown=[],at=0,asking;
  const small=model=>model.size<used;

  function found(){
    if(query){
      const words=query.split(/\s+/);
      return models.filter(m=>words.every(word=>`${m.from} ${m.id} ${m.key}`.toLowerCase().includes(word)));
    }
    const offered=!many?models:tab==='Recent'?recent:models.filter(m=>m.from===tab);
    return none?[{id:none},...offered]:offered;
  }
  function fill(){
    shown=found();asking=null;
    const mixed=many&&(query||tab==='Recent');
    list.innerHTML=shown.map((m,n)=>`<div class="pop-row${m.key===current?' chosen':''}${small(m)?' small':''}" data-n="${n}" role="option" aria-selected="${m.key===current}">
      <span class="name" title="${esc(m.id)}">${esc(m.id)}</span>${mixed&&m.from?`<span class="from">${esc(m.from)}</span>`:''}${m.size?`<span class="size">${modelSize(m.size)}</span>`:''}</div>`).join('')
      ||`<div class="pop-empty">No model matches “${esc(query)}”.</div>`;
    for(const b of el.querySelectorAll('[data-tab]'))b.classList.toggle('chosen',!query&&b.dataset.tab===tab);
    list.scrollTop=0;
    mark(Math.max(0,query?0:shown.findIndex(m=>m.key===current)));
  }
  function mark(n){
    at=n;asking=null;
    for(const row of list.querySelectorAll('.pop-row'))row.classList.toggle('sel',+row.dataset.n===n);
    list.querySelector('.sel')?.scrollIntoView({block:'nearest'});
    facts();
  }
  function facts(){
    const m=shown[at];
    foot.textContent=!m?'':small(m)?`Too small for this chat (${modelSize(Math.round(used))})`:
      m.size?`${m.images?'Text and images':'Text only'} · ${money(m.input)} in, ${money(m.output)} out per 1M`:'';
  }
  function choose(){
    const m=shown[at];
    if(!m)return;
    if(!small(m)){Pop.close(true);pick(m.key);return}
    // The chat does not fit. Ask here, not after the switch.
    asking=m;
    foot.innerHTML=`<b>This chat has ${modelSize(Math.round(used))} tokens, and the model takes ${modelSize(m.size)}.</b>
      <div><button class="minibtn" data-do="compact"${canCompact?'':' disabled title="Wait until the agent stops"'}>Compact and switch</button><button class="minibtn" data-do="cancel">Cancel</button></div>`;
    foot.querySelector('[data-do=compact]').onclick=()=>{Pop.close(true);compactAndPick(m.key)};
    foot.querySelector('[data-do=cancel]').onclick=cancel;
    foot.querySelector('button:enabled').focus();
  }
  function cancel(){asking=null;facts();focus()}
  function open(name){tab=name;query='';if(filter)filter.value='';fill();focus()}
  const focus=()=>(filter??el).focus({preventScroll:true});

  return {
    className:'models',width:many?436:316,focus,
    mount(root){
      el=root;
      const rows='<div class="pop-list" role="listbox" aria-label="Models"></div>';
      el.innerHTML=(models.length>10?'<input class="pop-filter" placeholder="Search models and providers" aria-label="Search models and providers">':'')
        +(many?`<div class="columns"><div class="tabs">${tabs.map(name=>`<button class="pop-row" data-tab="${esc(name)}" tabindex="-1"><span class="name">${esc(name)}</span></button>`).join('')}</div>${rows}</div>`:rows)
        +'<div class="foot"></div>';
      [list,foot,filter]=['.pop-list','.foot','.pop-filter'].map(name=>el.querySelector(name));
      // An agent can tell only the names of its models.
      foot.hidden=!models.some(m=>m.size);
      if(filter)filter.oninput=()=>{query=filter.value.trim().toLowerCase();fill()};
      const rowAt=event=>event.target.closest('.pop-row');
      list.onmousedown=event=>event.preventDefault();
      list.onpointermove=event=>{const row=rowAt(event);if(row&&+row.dataset.n!==at)mark(+row.dataset.n)};
      list.onclick=event=>{const row=rowAt(event);if(row){mark(+row.dataset.n);choose()}};
      for(const b of el.querySelectorAll('[data-tab]')){b.onmousedown=event=>event.preventDefault();b.onclick=()=>open(b.dataset.tab)}
      fill();
    },
    key(event){
      const step={ArrowDown:1,ArrowUp:-1}[event.key],side={ArrowRight:1,ArrowLeft:-1}[event.key];
      if(event.key==='Escape'&&asking)cancel();
      else if(event.target.closest?.('.foot'))return false;
      else if(step&&shown.length)mark((at+step+shown.length)%shown.length);
      else if(event.key==='Enter')choose();
      // In a typed query, Left and Right move the caret.
      else if(side&&many&&!query)open(tabs[(tabs.indexOf(tab)+side+tabs.length)%tabs.length]);
      else return false;
      return true;
    },
  };
}
