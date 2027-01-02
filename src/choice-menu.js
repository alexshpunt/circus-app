// The menu for a choice from many: groups on the left, their rows on the right, and facts about the marked row below.
// With one group it is a plain list. The menus of models, voices and transcribers are made of it. It is a view for Pop in
// kit.js, and an extension opens it with kit.choose().
const PLAY_SMALL='<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.5v9l7.5-4.5z"/></svg>',STOP_SMALL='<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 2.5h7v7h-7z"/></svg>';
/**
 * name: a class for the sizes of this menu. label: what the user chooses, for a screen reader.
 * groups: [{name, rows, isMixed}]. A row is {id, name, from, words, note, isSmall, canListen}. from: its group, which the
 *   user sees where rows of several groups stand together, by default the name of the group. words: more that the search
 *   finds it by. isMixed: rows that other groups have too.
 * general: the rows above those of each group, such as "As in Settings". current: the ID of the chosen row. start: the name
 *   of the group that is open first.
 * search: the text in the empty search field. Without it there is no field.
 * facts(row): the HTML below the rows. Without it there is no such place.
 * more: {name, title, run}, a quiet row below the groups.
 * sound: {listen(row), playing()}, for rows with canListen. playing() gives the ID of the row that sounds.
 * question(row): {text, buttons: [{name, title, off, run}]} to ask below the rows before the choice, or nothing. Cancel stands before
 *   the buttons, so the main one is the last.
 * pick(row): the menu is closed then. stays: the choice is a part of a larger sheet of a phone. The groups stand below each other there, and the
 *   sheet stays open. Its owner calls choose(id) when another row is chosen.
 */
function choiceMenu({name,label,groups,general=[],current,start,search,facts,more,sound,question,pick,stays}){
  const all=groups.flatMap(({name,rows,isMixed})=>isMixed?[]:rows.map(row=>({from:name,...row}))),many=groups.length>1;
  let el,list,foot,filter,group=groups.find(group=>group.name===start)??groups[0]??{rows:[]},query='',shown=[],at=0,isAsking=false;

  function found(){
    if(!query&&stays&&many){
      // One long list has each row once.
      const mixed=new Set(groups.flatMap(({rows,isMixed})=>isMixed?rows.map(({id})=>id):[]));
      return [...general,...groups.flatMap(({name,rows,isMixed})=>rows.filter(({id})=>isMixed||!mixed.has(id)).map((row,n)=>({...row,isMixed,head:n?undefined:name})))];
    }
    if(!query)return [...general,...group.rows];
    const words=query.split(/\s+/);
    return all.filter(row=>words.every(word=>`${row.from} ${row.name} ${row.words??''}`.toLowerCase().includes(word)));
  }
  function earOf({id,name}){
    const isPlaying=sound.playing()===id;
    return `<button type="button" class="listen" data-listen tabindex="-1" aria-pressed="${isPlaying}" title="${isPlaying?'Stop':'Listen to '+esc(name)}">${isPlaying?STOP_SMALL:PLAY_SMALL}</button>`;
  }
  function rowOf(row,n){
    const isChosen=row.id===current,isMixed=many&&(query||(stays?row.isMixed:group.isMixed))&&row.from;
    const look=[isChosen&&'chosen',row.isSmall&&'small',!query&&n===general.length-1&&'last-general'].filter(Boolean).map(name=>' '+name).join('');
    return `${row.head?`<div class="pop-head">${esc(row.head)}</div>`:''}<div class="pop-row${look}" data-n="${n}" role="option" aria-selected="${isChosen}">
      <span class="name" title="${esc(row.name)}">${esc(row.name)}</span>${isMixed?`<span class="from">${esc(row.from)}</span>`:''}${row.note?`<span class="size">${esc(row.note)}</span>`:''}${row.canListen?earOf(row):''}</div>`;
  }
  function fill(){
    shown=found();
    list.innerHTML=shown.map(rowOf).join('')||`<div class="pop-empty">Nothing matches “${esc(query)}”.</div>`;
    for(const tab of el.querySelectorAll('[data-tab]'))tab.classList.toggle('chosen',!query&&tab.dataset.tab===group.name);
    list.scrollTop=0;
    mark(Math.max(0,query?0:shown.findIndex(({id})=>id===current)));
  }
  function mark(n){
    at=n;
    for(const row of list.querySelectorAll('.pop-row'))row.classList.toggle('sel',+row.dataset.n===n);
    list.querySelector('.sel')?.scrollIntoView({block:'nearest'});
    showFacts();
  }
  function showFacts(){
    isAsking=false;foot.hidden=!facts;
    foot.innerHTML=facts&&shown[at]?facts(shown[at]):'';
  }
  function choose(){
    const row=shown[at],asked=row&&question?.(row);
    if(asked)ask(asked);
    else if(row){if(!stays)Pop.close(true);pick(row)}
  }
  function ask({text,buttons}){
    isAsking=true;foot.hidden=false;
    const answers=[{name:'Cancel',title:'Back to the rows',run:cancel},...buttons.map(({run,...button})=>({...button,run(){Pop.close(true);run()}}))];
    foot.innerHTML=`<b>${esc(text)}</b><div>${answers.map(({name,title,off})=>`<button type="button" class="minibtn" title="${esc(title)}"${off?' disabled':''}>${esc(name)}</button>`).join('')}</div>`;
    foot.querySelectorAll('button').forEach((button,n)=>{button.onclick=answers[n].run});
    [...foot.querySelectorAll('button:enabled')].at(-1).focus();
  }
  function cancel(){showFacts();focus()}
  function open(next){
    group=next;query='';
    if(filter)filter.value='';
    fill();focus();
  }
  // On a phone the search field would bring the keyboard.
  const focus=()=>(require('phone/index').isPhone?el:filter??el).focus({preventScroll:true});

  return {
    className:'choice',width:many||more?436:316,focus,
    mount(root){
      el=root;
      el.classList.add(name);
      const rows=`<div class="pop-list" role="listbox" aria-label="${esc(label)}"></div>`;
      const tabs=groups.map(({name})=>`<button type="button" class="pop-row" data-tab="${esc(name)}" tabindex="-1" title="${esc(name)}"><span class="name">${esc(name)}</span></button>`).join('');
      const last=more?`<button type="button" class="pop-row more" title="${esc(more.title)}"><span class="name">${esc(more.name)}</span></button>`:'';
      el.innerHTML=(search?`<input class="pop-filter" placeholder="${esc(search)}" aria-label="${esc(search)}">`:'')
        +(!stays&&(many||more)?`<div class="columns"><div class="tabs">${tabs}${last}</div>${rows}</div>`:rows)+'<div class="foot"></div>';
      [list,foot,filter]=['.pop-list','.foot','.pop-filter'].map(name=>el.querySelector(name));
      if(filter)filter.oninput=()=>{query=filter.value.trim().toLowerCase();fill()};
      // The focus stays in the search field.
      for(const part of [list,el.querySelector('.tabs')])if(part)part.onmousedown=event=>event.preventDefault();
      const rowAt=event=>event.target.closest('.pop-row');
      list.onpointermove=event=>{const row=rowAt(event);if(row&&+row.dataset.n!==at)mark(+row.dataset.n)};
      list.onclick=event=>{
        const row=rowAt(event);
        if(!row)return;
        mark(+row.dataset.n);
        if(event.target.closest('[data-listen]'))sound.listen(shown[at]);else choose();
      };
      for(const tab of el.querySelectorAll('[data-tab]'))tab.onclick=()=>open(groups.find(({name})=>name===tab.dataset.tab));
      if(more)el.querySelector('.more').onclick=()=>{Pop.close(true);more.run()};
      fill();
    },
    /** Another row is the chosen one now, see stays. */
    choose(id){
      current=id;
      for(const row of list.querySelectorAll('.pop-row')){
        const isChosen=shown[row.dataset.n].id===id;
        row.classList.toggle('chosen',isChosen);
        row.setAttribute('aria-selected',isChosen);
      }
    },
    /** Another row sounds now, or none. problem: why, in the place of the facts until another row is marked. */
    update(problem){
      for(const button of list.querySelectorAll('[data-listen]'))button.outerHTML=earOf(shown[button.closest('.pop-row').dataset.n]);
      showFacts();
      if(problem)foot.innerHTML=`<b role="alert">${esc(problem)}</b>`;
    },
    key(event){
      const step={ArrowDown:1,ArrowUp:-1}[event.key],side={ArrowRight:1,ArrowLeft:-1}[event.key];
      if(event.key==='Escape'&&isAsking)cancel();
      // These buttons work as everywhere. Tab leads to them.
      else if(event.target.closest?.('.foot,.more'))return false;
      else if(step&&shown.length)mark((at+step+shown.length)%shown.length);
      else if(event.key==='Enter')choose();
      else if(event.key===' '&&!query&&shown[at]?.canListen)sound.listen(shown[at]);
      // In a typed query, Left and Right move the caret.
      else if(side&&many&&!query)open(groups[(groups.indexOf(group)+side+groups.length)%groups.length]);
      else return false;
      return true;
    },
  };
}
