module.exports=function createEditor({chat,history,marks,drafts,composerIcon,meaning,draftEditor,collection,
  selection:{lights,quoteRange,selectedQuote,wholeStep,owner}}){
  const selectionTools=require('annotations/toolbar');
  const panel=document.createElement('div');
  panel.hidden=true;
  panel.className='format-menu feedback-popup';
  document.body.append(panel);
  let current,original,anchor,editing=false,picker=false,above=true;
  const reactions=require('annotations/reaction-list')(panel,()=>picker=false);
  const frame=require('annotations/popup-frame')(panel,()=>position(true));
  const attachments=require('annotations/comment-attachments')(panel,{draftEditor,target:()=>current,changed(){
    panel.querySelector('[data-act=save]').disabled=!valid();position(true);
  }});
  const columns=[chat,history];
  function draw(focus=false){
    const {tools,action}=selectionTools(composerIcon,current,editing,picker);
    panel.hidden=false;
    // The popup lies outside the chat, but its main button has the color of the chat.
    panel.style.setProperty('--chat-accent',getComputedStyle(chat).getPropertyValue('--chat-accent')||'var(--chosen-ink)');
    panel.classList.toggle('wide',editing);
    panel.classList.toggle('format-bar',!editing);
    if(current.sent){
      panel.innerHTML='<header>Sent to agent'+action('close','Close',composerIcon('close'))+'</header><div class="sent-body"></div>';
      panel.lastChild.textContent=[meaning(current.reaction),current.comment].filter(Boolean).join('  ');
      if(current.attachments?.length)panel.lastChild.append(attachments.show(current.attachments));
    }else{
      panel.innerHTML=tools+
        (editing?'<textarea rows="2" aria-label="Comment for agent" placeholder="Comment for agent…"></textarea>'+
          '<div class="edit-actions">'+(original?'<button class="minibtn" data-act="remove">Remove</button>':'')+
          '<button class="mainbtn" data-act="save" title="Save annotation (Enter)">Save</button></div>':'');
      if(editing){
        const field=panel.querySelector('textarea');
        field.value=current.comment||'';
        const update=()=>{
          current.comment=field.value;
          panel.querySelector('[data-act=save]').disabled=!valid();
        };
        field.oninput=()=>{update();position(true)};update();attachments.paint();
        if(focus){field.focus({preventScroll:true});field.setSelectionRange(field.value.length,field.value.length)}
      }
    }
    lights();position();
  }
  // While the field grows, the popup stays on its side of the text.
  function position(keepSide=false){
    if(!current)return;
    if(frame.place())return reactions.place();
    const rects=quoteRange(current)?.getClientRects();
    const r=anchor?.isConnected?anchor.getBoundingClientRect():rects?.[0];
    if(!r)return;
    const width=panel.offsetWidth,h=panel.offsetHeight;
    const clamp=(n,max)=>Math.max(6,Math.min(n,max-6));
    const top=r.top-h-7;
    panel.style.left=clamp(r.left+(r.width-width)/2,innerWidth-width)+'px';
    if(!keepSide)above=top>=6;
    panel.style.top=clamp(above?top:(rects?.[rects.length-1]?.bottom??r.bottom)+7,innerHeight-h)+'px';
    reactions.place();
  }
  function openEditor(mark,origin){
    if(collection.pending()&&!mark.sent)collection.cancelPending();
    original=marks.includes(mark)?mark:null;
    current={...mark};
    editing=true;picker=false;anchor=origin;frame.reset();
    getSelection().removeAllRanges();
    draw(true);
    if(mark.sent)panel.querySelector('button').focus({preventScroll:true});
  }
  function closePanel(){
    panel.hidden=true;
    panel.replaceChildren();
    frame.reset();
    picker=false;editing=false;current=null;original=null;anchor=null;
    getSelection().removeAllRanges();
    lights();
  }
  function valid(){return current.reaction||current.comment?.trim()||current.attachments?.length}
  function commitEdit(){
    if(current.sent)return closePanel();
    if(!valid())return;
    const m={...current,comment:current.comment?.trim()||''};
    if(original)marks[marks.indexOf(original)]=m;
    else marks.push(m);
    closePanel();
    collection.changed(m);
  }
  panel.onpointerdown=e=>{if(e.target.closest('button'))e.preventDefault()};
  panel.onclick=e=>{
    const id=e.target.closest('button')?.dataset.act;
    if(!id)return;
    if(id==='close')return closePanel();
    if(id==='quote'){
      const runs=collection.quoteRuns(current);
      closePanel();
      collection.cancelPending();
      draftEditor.insertQuote(runs);
      return;
    }
    if(id==='comment'){
      // The second press goes back to the small menu. The text stays for the next time.
      editing=!editing;picker=false;frame.reset();draw(editing);
      if(!editing)panel.querySelector('[data-act=comment]').focus({preventScroll:true});
      return;
    }
    if(id==='more'){
      picker=!picker;draw();
      panel.querySelector(picker?'.emoji-grid button':'[data-act=more]').focus({preventScroll:true});return;
    }
    if(id==='save')return commitEdit();
    if(id==='remove')return collection.remove(original);
    if(!editing&&current.reaction===id&&!current.comment&&!current.attachments?.length)return collection.remove(original);
    current.reaction=current.reaction===id?'':id;
    picker=false;
    if(editing)draw(true);else commitEdit();
  };
  document.addEventListener('pointerdown',e=>{
    if(!current||panel.contains(e.target)||e.target.closest('#imageViewer'))return;
    if((editing||current.comment?.trim())&&!current.sent&&valid()&&
       (!original||original.reaction!==current.reaction||original.comment!==current.comment||original.attachments!==current.attachments))commitEdit();
    else closePanel();
  },true);
  window.addEventListener('keydown',e=>{
    if(e.isComposing||document.querySelector('#imageViewer[open]'))return;
    if(!current&&collection.pending()&&e.key==='Escape'){
      e.stopImmediatePropagation();e.preventDefault();collection.cancelPending();return;
    }
    if(!current)return;
    const key=e.key;
    if(key==='Escape'){
      e.preventDefault();e.stopImmediatePropagation();
      if(picker){picker=false;draw(editing);if(!editing)panel.querySelector('[data-act=more]').focus();return}
      const back=anchor;
      closePanel();
      if(back?.isConnected)back.focus({preventScroll:true});else draftEditor.focus();
      return;
    }
    if(key==='Tab'){
      const items=[...panel.querySelectorAll('button:not(:disabled),textarea')];
      const index=items.indexOf(e.target);
      e.preventDefault();e.stopImmediatePropagation();
      items[index<0?(e.shiftKey?items.length-1:0):(index+(e.shiftKey?-1:1)+items.length)%items.length].focus({preventScroll:true});
      return;
    }
    if(e.target.matches('.feedback-popup textarea')){
      e.stopImmediatePropagation();
      if(key==='Enter'&&!e.shiftKey){e.preventDefault();if(valid()){commitEdit();draftEditor.focus()}}
      return;
    }
    if(!panel.contains(e.target))return;
    e.stopImmediatePropagation();
    if(reactions.key(e)||frame.key(e))return e.preventDefault();
    if(key==='ArrowLeft'||key==='ArrowRight'){
      const buttons=[...panel.querySelectorAll('button:not(:disabled)')];
      e.preventDefault();
      buttons[(buttons.indexOf(e.target)+(key==='ArrowLeft'?-1:1)+buttons.length)%buttons.length].focus();
    }
  },true);
  window.addEventListener('resize',()=>position());
  document.addEventListener('scroll',e=>{
    if(!current||panel.contains(e.target))return;
    if(!editing&&columns.includes(e.target)){
      const r=quoteRange(current)?.getBoundingClientRect();
      if(!r||r.bottom<0||r.top>innerHeight)return closePanel();
    }
    position();
  },true);

  function same(a,b){
    return ['turn','index','own','step','from','to'].every(name=>a[name]===b[name]);
  }
  /** The comment on a whole step. */
  function openStep(step){
    const mark=wholeStep(step);
    const old=drafts().find(m=>same(mark,m));
    if(old)old.side=mark.side;
    openEditor(old||mark);
  }
  function showSelection(){
    const q=selectedQuote();
    if(!q||editing)return;
    const old=drafts().find(m=>same(q,m));
    if(old)old.side=q.side;
    const selectedText=getSelection().toString().trim()||q.quote;
    current=old?{...old}:{...q,passage:selectedText};
    editing=false;
    original=old||null;
    anchor=null;
    draw();
  }
  for(const column of columns){
    column.addEventListener('pointerup',e=>{
      if(e.button===0&&!e.target.closest('.quote-tag'))requestAnimationFrame(showSelection);
    });
    column.addEventListener('click',e=>{
      if(e.target.closest('a,button,summary')||!getSelection().isCollapsed)return;
      const side=column===history;
      const m=marks.find(m=>owner(m,side)?.contains(e.target)&&[...quoteRange(m,side)?.getClientRects()||[]]
        .some(r=>e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom));
      if(!m)return;
      // The comment opens where the user pressed.
      if(m.step!==undefined)m.side=side;
      openEditor(m);
    });
  }
  document.addEventListener('keyup',e=>{
    if(e.shiftKey&&e.key.startsWith('Arrow'))showSelection();
  });
  return {openEditor,openStep,closePanel,selected:()=>current};
}
