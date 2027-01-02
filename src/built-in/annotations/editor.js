module.exports=function createEditor({signal,chat,chatPlaces:places,marks,inChat,chosen,ownerOf,composerIcon,meaning,draftEditor,collection,
  selection:{lights}}){
  const createWindow=require('./window'),{POINT}=require('./toolbar'),sendBlock=require('./send-block'),{isAt,isSelecting,conversation,phone}=require('./core');
  // home: the target that has the comment already, such as an answer. Without one it goes with the message.
  let current,original,anchor,home;
  /** The target that gets the comment: its own, or for a new one that of the chosen field. */
  const into=()=>original?home:chosen();
  const drafts=()=>inChat().filter(m=>!m.sent);
  const popup=createWindow({parent:document.body,draftEditor,composerIcon,label:'Comment for agent',placeholder:'Comment for agent…',
    buttons:[{id:'remove',label:'Remove'},{id:'save'},
      {id:'send',label:'Send now',title:'Send only this annotation now (Ctrl+Enter)',main:true}],
    comment:()=>current,canPoint:()=>!into()&&conversation.isOn(),words:()=>current?.passage||current?.quote||'',place,fill,press,
    submit(ctrl){
      const inMessage=!into();
      if(valid()&&commitEdit(ctrl?'send':'save')&&inMessage)draftEditor.focus();
    },
    typed(text){current.comment=text;check()},filesChanged:check,leave});
  function check(){
    for(const id of ['save','send'])popup.button(id).disabled=!valid()&&!popup.isRecording();
    popup.status.replaceChildren();
  }
  function fill(){
    popup.input.value=current.comment||'';
    popup.button('remove').hidden=!original;
    popup.button('save').textContent=(original?'Update':'Add')+' annotation';
    popup.button('save').title=(into()?.documents??collection.documents).hint;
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
    popup.box.style.setProperty('--chat-accent',getComputedStyle(chat).getPropertyValue('--chat-accent')||'var(--main-tone)');
    popup.show(large);
    lights();
  }
  function findTarget(){
    home=original?ownerOf(original):undefined;
  }
  function openEditor(mark,origin,mode){
    if(popup.holds())return;
    if(collection.pending()&&!mark.sent)collection.cancelPending();
    original=inChat().includes(mark)?mark:null;
    current={...mark};
    findTarget();
    anchor=origin;
    getSelection().removeAllRanges();
    open(!mark.sent);
    if(mark.sent)popup.showSent({title:'Sent to agent',reaction:mark.reaction,meaning:meaning(mark.reaction),text:mark.comment,files:mark.attachments});
    else if(mode)popup.start(mode);
    else popup.focus();
  }
  function closePanel({keepSelection=false}={}){
    popup.hide();
    current=null;original=null;anchor=null;home=undefined;
    if(!keepSelection)getSelection().removeAllRanges();
    lights();
  }
  function valid(){return current.reaction||current.comment?.trim()||current.attachments?.length}
  /**
   * way: "save" keeps the annotation in its place, and "send" gives it to the agent at once, alone, as each one in a
   * conversation. Returns false if the window stays open.
   */
  function commitEdit(way='save'){
    if(current.sent){closePanel();return true}
    if(!valid())return false;
    const now=way==='send'||way==='save'&&!into()&&conversation.isOn();
    const block=now&&sendBlock();
    if(block){popup.status.textContent=block;popup.focus();return false}
    const m={...current,comment:current.comment?.trim()||'',sent:now};
    const old=original,from=home?.documents,to=now?undefined:into()?.documents;
    if(old&&!from&&!to)marks[marks.indexOf(old)]=m;
    closePanel();
    if(from)from.remove(old);
    if(to)to.commit(places.asData(m));
    else collection.commit(from?places.withTurn(m):m);
    return true;
  }
  function removeEdit(){
    const target=home?.documents,old=original;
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
    if(['save','send'].includes(id))return commitEdit(id);
    if(id==='remove')return removeEdit();
    if(id===POINT&&!into()&&conversation.isOn()){current.reaction=id;return commitEdit('send')}
    const large=popup.isExpanded();
    if(!large&&current.reaction===id&&!current.comment&&!current.attachments?.length)return removeEdit();
    current.reaction=current.reaction===id?'':id;
    if(large){popup.paintTools();check();popup.focus()}else commitEdit();
  }
  /** A press elsewhere keeps what the user wrote. */
  function leave(keepSelection){
    if((popup.isExpanded()||current.comment?.trim())&&!current.sent&&valid()&&
       (!original||original.reaction!==current.reaction||original.comment!==current.comment||original.attachments!==current.attachments))commitEdit();
    else closePanel({keepSelection});
  }
  let quick;
  document.addEventListener('pointerdown',e=>{
    // Let the browser extend an existing selection and track drags. A lone caret is not a selection.
    const selection=getSelection(),extend=e.shiftKey&&!selection.isCollapsed;
    quick=!extend&&!popup.holds()&&places.quickComment(e);
    if(quick&&e.shiftKey)selection.removeAllRanges();
    if(!current||popup.holds()||popup.box.contains(e.target)||e.target.closest('#imageViewer'))return;
    // The buttons for a selection leave with it, see below.
    if(phone.isPhone&&!popup.isExpanded())return;
    leave(extend||e.button===2&&!popup.isExpanded());
  },{capture:true,signal});
  window.addEventListener('keydown',e=>{
    if(e.isComposing||document.querySelector('#imageViewer[open]'))return;
    if(!current&&collection.pending()&&e.key==='Escape'){
      e.stopImmediatePropagation();e.preventDefault();collection.cancelPending();return;
    }
    if(!current)return;
    if(!popup.isExpanded()&&(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10'))return closePanel({keepSelection:true});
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
    if(!current||phone.isPhone||popup.box.contains(e.target))return;
    if(!popup.isExpanded()&&places.columns.includes(e.target)){
      const r=places.rangeOf(current)?.getBoundingClientRect();
      if(!r||r.bottom<0||r.top>innerHeight)return closePanel();
    }
    popup.position();
  },{capture:true,signal});

  /** The comment on a whole step. */
  function openStep(step){openPlace(places.whole(step))}
  function openPlace(mark,mode){
    const old=drafts().find(m=>places.isSame(mark,m));
    if(old)places.moveTo(old,places.columnOf(mark));
    openEditor(old||mark,undefined,mode);
  }
  function showSelection(mode){
    const q=places.selected();
    if(!q||popup.isExpanded())return;
    q.passage=getSelection().toString().trim()||q.quote;
    if(mode)return openPlace(q,mode);
    const old=drafts().find(m=>places.isSame(q,m));
    if(old)places.moveTo(old,places.columnOf(q));
    current=old?{...old}:q;
    original=old||null;
    findTarget();
    anchor=null;
    open(false);
  }
  for(const column of places.columns){
    column.addEventListener('pointerup',e=>{
      if(e.button!==0||e.target.closest('.quote-tag')||getSelection().isCollapsed)return;
      const mode=quick?.mode;
      quick=null;
      requestAnimationFrame(()=>showSelection(mode));
    },{signal});
    column.addEventListener('click',e=>{
      if(e.target.closest('a,button,summary')||!getSelection().isCollapsed)return;
      const press=quick;
      quick=null;
      if(press?.mark&&e.detail===1){
        const hit=places.quickComment(e);
        if(hit?.mark&&hit.mode===press.mode&&places.isSame(press.mark,hit.mark)){
          e.preventDefault();
          return openPlace(hit.mark,hit.mode);
        }
      }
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
  if(phone.isPhone)phone.selection.watch(document,{signal,changed(){
    if(places.selected())showSelection();
    else if(current&&!popup.isExpanded())closePanel({keepSelection:true});
  }});
  return {openEditor,openStep,closePanel,keepTyped,selected:()=>current};
}
