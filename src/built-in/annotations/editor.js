module.exports=function createEditor({signal,chat,chatPlaces:places,marks,inChat,targetAt,ownerOf,composerIcon,meaning,draftEditor,collection,
  selection:{lights}}){
  const createWindow=require('./window'),{POINT}=require('./toolbar'),sendBlock=require('./send-block'),{isAt,isSelecting,conversation}=require('./core');
  // into: the target of the comment, such as an answer. Without one it goes with the message.
  let current,original,anchor,into;
  const drafts=()=>inChat().filter(m=>!m.sent);
  const popup=createWindow({parent:document.body,draftEditor,composerIcon,label:'Comment for agent',placeholder:'Comment for agent…',
    buttons:[{id:'remove',label:'Remove'},{id:'save',label:'Save',title:'Save annotation (Enter)'},
      {id:'send',label:'Send',title:'Send only this annotation now (Ctrl+Enter)',main:true}],
    comment:()=>current,canPoint:()=>!into&&conversation.isOn(),place,fill,press,
    submit(ctrl){
      const own=into;
      if(valid()&&commitEdit(ctrl&&(!own||own.documents.sends))&&!own)draftEditor.focus();
    },
    typed(text){current.comment=text;check()},filesChanged:check});
  function check(){
    popup.button('save').disabled=popup.button('send').disabled=!valid()&&!popup.isRecording();
    popup.status.replaceChildren();
  }
  function fill(){
    popup.input.value=current.comment||'';
    popup.button('remove').hidden=!original;
    popup.button('save').textContent=into&&!original?'Add to '+into.documents.name:'Save';
    popup.button('save').title=into?into.documents.hint:'Save annotation (Enter)';
    popup.button('send').hidden=!!into&&!into.documents.sends;
    check();
  }
  function place({box,kept}){
    const lines=[...places.rangeOf(current)?.getClientRects()||[]];
    const first=anchor?.isConnected?anchor.getBoundingClientRect():lines[0];
    if(!first)return;
    // The title bar lies over the window and would take its clicks.
    const top=Math.max(0,chat.getBoundingClientRect().top);
    return createWindow.besideWords(box,{rects:[first,...lines.slice(-1)],frame:new DOMRect(0,top,innerWidth,innerHeight-top),kept});
  }
  function open(large){
    // The popup lies outside the chat, but its main button has the color of the chat.
    popup.box.style.setProperty('--chat-accent',getComputedStyle(chat).getPropertyValue('--chat-accent')||'var(--chosen-ink)');
    popup.show(large);
    lights();
  }
  function findTarget(){
    into=original?ownerOf(original):targetAt(places.rootOf(current));
  }
  function openEditor(mark,origin){
    if(popup.holds())return;
    if(collection.pending()&&!mark.sent)collection.cancelPending();
    original=inChat().includes(mark)?mark:null;
    current={...mark};
    findTarget();
    anchor=origin;
    getSelection().removeAllRanges();
    open(!mark.sent);
    if(mark.sent)popup.showSent({title:'Sent to agent',text:[meaning(mark.reaction),mark.comment].filter(Boolean).join('  '),files:mark.attachments});
    else popup.focus();
  }
  function closePanel(){
    popup.hide();
    current=null;original=null;anchor=null;into=undefined;
    getSelection().removeAllRanges();
    lights();
  }
  function valid(){return current.reaction||current.comment?.trim()||current.attachments?.length}
  /** now: the annotation goes to the agent at once, alone, as each one in a conversation. Returns false if the window stays open. */
  function commitEdit(now=false){
    if(current.sent){closePanel();return true}
    if(!valid())return false;
    now||=!into&&conversation.isOn();
    const block=now&&sendBlock();
    if(block){popup.status.textContent=block;popup.focus();return false}
    const m={...current,comment:current.comment?.trim()||'',sent:now};
    const target=into?.documents,old=original;
    if(old&&!target)marks[marks.indexOf(old)]=m;
    closePanel();
    if(!target)collection.commit(m);
    else{
      if(old)target.remove(old);
      target.commit(places.asData(m));
    }
    return true;
  }
  function removeEdit(){
    const target=into?.documents,old=original;
    if(!target)return collection.remove(old);
    closePanel();
    target.remove(old);
  }
  /** Adds what the user wrote and did not save. */
  function keepTyped(){
    if(current&&!current.sent&&valid())commitEdit();else closePanel();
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
    if(id==='save'||id==='send')return commitEdit(id==='send');
    if(id==='remove')return removeEdit();
    if(id===POINT&&!into&&conversation.isOn()){current.reaction=id;return commitEdit(true)}
    const large=popup.isExpanded();
    if(!large&&current.reaction===id&&!current.comment&&!current.attachments?.length)return removeEdit();
    current.reaction=current.reaction===id?'':id;
    if(large){popup.paintTools();check();popup.focus()}else commitEdit();
  }
  document.addEventListener('pointerdown',e=>{
    if(!current||popup.holds()||popup.box.contains(e.target)||e.target.closest('#imageViewer'))return;
    if((popup.isExpanded()||current.comment?.trim())&&!current.sent&&valid()&&
       (!original||original.reaction!==current.reaction||original.comment!==current.comment||original.attachments!==current.attachments))commitEdit();
    else closePanel();
  },{capture:true,signal});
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
  },{capture:true,signal});
  window.addEventListener('resize',()=>popup.position(),{signal});
  document.addEventListener('scroll',e=>{
    if(!current||popup.box.contains(e.target))return;
    if(!popup.isExpanded()&&places.columns.includes(e.target)){
      const r=places.rangeOf(current)?.getBoundingClientRect();
      if(!r||r.bottom<0||r.top>innerHeight)return closePanel();
    }
    popup.position();
  },{capture:true,signal});

  /** The comment on a whole step. */
  function openStep(step){
    const mark=places.whole(step);
    const old=drafts().find(m=>places.isSame(mark,m));
    if(old)places.moveTo(old,places.columnOf(mark));
    openEditor(old||mark);
  }
  function showSelection(){
    const q=places.selected();
    if(!q||popup.isExpanded())return;
    const old=drafts().find(m=>places.isSame(q,m));
    if(old)places.moveTo(old,places.columnOf(q));
    const selectedText=getSelection().toString().trim()||q.quote;
    current=old?{...old}:{...q,passage:selectedText};
    original=old||null;
    findTarget();
    anchor=null;
    open(false);
  }
  for(const column of places.columns){
    column.addEventListener('pointerup',e=>{
      if(e.button===0&&!e.target.closest('.quote-tag'))requestAnimationFrame(showSelection);
    },{signal});
    column.addEventListener('click',e=>{
      if(e.target.closest('a,button,summary')||!getSelection().isCollapsed)return;
      const m=inChat().find(m=>places.rootOf(m,column)?.contains(e.target)&&isAt(places.rangeOf(m,column),e));
      if(!m)return;
      // The comment opens where the user pressed.
      places.moveTo(m,column);
      openEditor(m);
    },{signal});
  }
  document.addEventListener('keyup',e=>{
    if(isSelecting(e))showSelection();
  },{signal});
  return {openEditor,openStep,closePanel,keepTyped,selected:()=>current};
}
