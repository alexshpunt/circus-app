module.exports=function createEditor({chat,history,marks,drafts,composerIcon,meaning,draftEditor,collection,
  selection:{lights,quoteRange,selectedQuote,wholeStep,owner}}){
  const createWindow=require('annotations/window');
  const columns=[chat,history];
  let current,original,anchor;
  const popup=createWindow({parent:document.body,draftEditor,composerIcon,label:'Comment for agent',placeholder:'Comment for agent…',
    buttons:[{id:'remove',label:'Remove'},{id:'save',label:'Save',title:'Save annotation (Enter)',main:true}],
    comment:()=>current,place,fill,press,
    submit(){if(valid()){commitEdit();draftEditor.focus()}},
    typed(text){current.comment=text;check()},filesChanged:check});
  function check(){popup.button('save').disabled=!valid()}
  function fill(){
    popup.input.value=current.comment||'';
    popup.button('remove').hidden=!original;
    check();
  }
  function place({box,kept}){
    const lines=[...quoteRange(current)?.getClientRects()||[]];
    const first=anchor?.isConnected?anchor.getBoundingClientRect():lines[0];
    if(first)return createWindow.besideWords(box,{rects:[first,...lines.slice(-1)],frame:new DOMRect(0,0,innerWidth,innerHeight),kept});
  }
  function open(large){
    // The popup lies outside the chat, but its main button has the color of the chat.
    popup.box.style.setProperty('--chat-accent',getComputedStyle(chat).getPropertyValue('--chat-accent')||'var(--chosen-ink)');
    popup.show(large);
    lights();
  }
  function openEditor(mark,origin){
    if(collection.pending()&&!mark.sent)collection.cancelPending();
    original=marks.includes(mark)?mark:null;
    current={...mark};
    anchor=origin;
    getSelection().removeAllRanges();
    open(!mark.sent);
    if(mark.sent)popup.showSent({title:'Sent to agent',text:[meaning(mark.reaction),mark.comment].filter(Boolean).join('  '),files:mark.attachments});
    else popup.focus();
  }
  function closePanel(){
    popup.hide();
    current=null;original=null;anchor=null;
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
  function press(id){
    if(id==='close')return closePanel();
    if(id==='quote'){
      const runs=collection.quoteRuns(current);
      closePanel();
      collection.cancelPending();
      draftEditor.insertQuote(runs);
      return;
    }
    if(id==='save')return commitEdit();
    if(id==='remove')return collection.remove(original);
    const large=popup.isExpanded();
    if(!large&&current.reaction===id&&!current.comment&&!current.attachments?.length)return collection.remove(original);
    current.reaction=current.reaction===id?'':id;
    if(large){popup.paintTools();check();popup.focus()}else commitEdit();
  }
  document.addEventListener('pointerdown',e=>{
    if(!current||popup.box.contains(e.target)||e.target.closest('#imageViewer'))return;
    if((popup.isExpanded()||current.comment?.trim())&&!current.sent&&valid()&&
       (!original||original.reaction!==current.reaction||original.comment!==current.comment||original.attachments!==current.attachments))commitEdit();
    else closePanel();
  },true);
  window.addEventListener('keydown',e=>{
    if(e.isComposing||document.querySelector('#imageViewer[open]'))return;
    if(!current&&collection.pending()&&e.key==='Escape'){
      e.stopImmediatePropagation();e.preventDefault();collection.cancelPending();return;
    }
    if(!current)return;
    if(popup.key(e)){e.preventDefault();e.stopImmediatePropagation();return}
    if(e.key==='Escape'){
      e.preventDefault();e.stopImmediatePropagation();
      const back=anchor;
      closePanel();
      if(back?.isConnected)back.focus({preventScroll:true});else draftEditor.focus();
    }else if(popup.box.contains(e.target))e.stopImmediatePropagation();
  },true);
  window.addEventListener('resize',()=>popup.position());
  document.addEventListener('scroll',e=>{
    if(!current||popup.box.contains(e.target))return;
    if(!popup.isExpanded()&&columns.includes(e.target)){
      const r=quoteRange(current)?.getBoundingClientRect();
      if(!r||r.bottom<0||r.top>innerHeight)return closePanel();
    }
    popup.position();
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
    if(!q||popup.isExpanded())return;
    const old=drafts().find(m=>same(q,m));
    if(old)old.side=q.side;
    const selectedText=getSelection().toString().trim()||q.quote;
    current=old?{...old}:{...q,passage:selectedText};
    original=old||null;
    anchor=null;
    open(false);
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
