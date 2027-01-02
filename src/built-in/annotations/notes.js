// The comments of one review: the popup, the list, the count and the highlights in the text.
// All views of the side panel use the same ones, so a comment looks and works the same in each.
const {uses,composerIcon,phone}=require('./core'),sendBlock=require('./send-block');

// The page has one set of highlights for all reviews in it.
const painted=new Map();
function paint(){
  for(const name of ['saved','draft','current']){
    CSS.highlights.set('review-'+name,new Highlight(...[...painted.values()].flatMap(set=>set[name])));
  }
}

/** annotations: the array that keeps the comments. stays(event, active): a press here keeps the open comment. */
module.exports=function createNotes({root,stage,counter,list,annotations,feedback,reviewThread,Pop,isShown,shows,repaint,prepare,bring,stays}){
  let active,dismissed=false;
  const {documents}=feedback;
  const thread=reviewThread({stage,refresh,close,annotations,documents});

  function highlight(){
    const ranges={saved:[],draft:[],current:[]};
    root.querySelectorAll('.review-target,.review-current').forEach(el=>el.classList.remove('review-target','review-current'));
    for(const a of new Set([...annotations,active])){
      if(!a||!shows(a))continue;
      if(a.range)ranges[a===active?'current':a.mark&&!a.mark.sent?'draft':'saved'].push(a.range);
      else for(const el of a.rows||[a.target])el.classList.add(a===active?'review-current':'review-target');
    }
    painted.set(root,ranges);paint();
  }
  function statusOf(a){
    if(a.job)return 'Asking…';
    if(a.error)return 'Retry';
    if(a.mark)return a.mark.sent?'Sent':a.text&&a.text!==a.mark.comment?'Unsent':'In '+(documents.homeOf?.(a.mark)??documents).name;
    if(a.quoted&&!a.text)return 'Quoted';
    return a.messages.length?'Question':'Unsent';
  }
  function refresh(){
    repaint();
    highlight();
    counter.lastElementChild.textContent=annotations.length;
    counter.setAttribute('aria-label','Annotations: '+annotations.length);
    const top=list.scrollTop;
    for(const a of annotations){
      if(a.mark)a.known??=a.mark.comment;
      if(!a.row){
        a.row=document.createElement('div');
        a.row.className='review-note';
        a.row.innerHTML=`<button class="jump-note"><span></span><bdi></bdi><small></small></button>
          <button class="remove-note" title="Remove annotation (Delete)" aria-label="Remove annotation">${composerIcon('close')}</button>`;
        const [go,away]=a.row.children;
        go.onclick=()=>show(a,true);
        away.onclick=()=>removeRow(a);
        list.append(a.row);
      }
      const go=a.row.firstElementChild;
      const label=a.pin?a.mark?.comment||a.text||a.messages[0]?.question||a.quote:a.quote;
      go.firstChild.textContent=a.pin?a.passage:a.source||a.doc.name;
      go.children[1].textContent=label;
      go.title=label;
      go.lastChild.textContent=statusOf(a);
      go.setAttribute('aria-current',String(a===active));
    }
    list.scrollTop=top;
  }
  function close({keepSelection=false}={}){
    if(!active)return;
    // A recording ends with the window and stays in its comment.
    if((active.text?.trim()||active.attachments?.length||thread.holds()&&!active.erased)&&!annotations.includes(active))annotations.push(active);
    if(!keepSelection&&active.range&&active.doc.page.contains(getSelection().anchorNode))getSelection().removeAllRanges();
    active=null;
    thread.hide();
    refresh();
  }
  // `prepare` brings the document of the note into the panel. It returns false for a note without a popup.
  function show(a,jump=false){
    // The handles of a phone can still change the selection.
    if(active!==a)close({keepSelection:isFollowing});
    // Selected words are not a mark yet: the user can select them to copy or to read. The user can point at one thing again.
    const isMark=a.pin||!a.range&&(!a.place||a.place.element);
    if(!jump&&isMark&&(!uses(a)||a.mark?.sent)&&documents.isLive?.()&&!sendBlock())return thread.point(a);
    if(prepare(a)===false)return;
    active=a;
    if(jump)bring(a);
    refresh();
    thread.show(a,jump);
  }

  // The focus stays in the list, so the user can remove several.
  function removeRow(a){
    const {row}=a,near=row.nextElementSibling||row.previousElementSibling;
    thread.erase(a);
    if(near)near.firstElementChild.focus();
    else{if(!list.hidden)counter.click();counter.focus()}
  }

  // On a phone the handles of the selection change the words, and the buttons leave when nothing is selected any more.
  let followed,isFollowing=false;
  const isFollowed=()=>!!active&&active===followed&&!thread.isLarge();
  function follow(){
    if(!isShown()||thread.isLarge())return;
    isFollowing=true;
    const isOurs=phone.selection.select(getSelection())&&!!active;
    isFollowing=false;
    if(isOurs)followed=active;
    else if(isFollowed())close({keepSelection:true});
  }

  counter.onclick=()=>{
    list.hidden=!list.hidden;
    counter.setAttribute('aria-expanded',String(!list.hidden));
    if(!list.hidden)active?.row?.scrollIntoView({block:'nearest'});
  };
  list.onkeydown=e=>{
    if(e.key==='Escape'){counter.click();counter.focus();e.preventDefault();return}
    const row=e.target.closest('.review-note');
    if(e.key==='Delete'){e.preventDefault();removeRow(annotations.find(a=>a.row===row));return}
    const next={ArrowDown:row.nextElementSibling,ArrowUp:row.previousElementSibling,Home:list.firstChild,End:list.lastChild}[e.key];
    if(next){e.preventDefault();next.firstElementChild.focus()}
  };
  // The large preview of a picture covers all reviews but its own.
  const isCovered=()=>{const preview=document.querySelector('#imageViewer[open]');return !!preview&&!preview.contains(root)};
  const listening=new AbortController(),{signal}=listening;
  document.addEventListener('pointerdown',e=>{
    dismissed=thread.isOpen();
    if(e.target.closest('.review-thread')||thread.holds()||isCovered()||stays(e,active)||isFollowed())return;
    close();
  },{capture:true,signal});
  document.addEventListener('keydown',e=>{
    if(!isShown()||Pop.isOpen()||e.isComposing||isCovered())return;
    if(thread.keydown(e)){e.preventDefault();e.stopImmediatePropagation();return}
    if(!active)return;
    if(e.key==='Escape'){
      e.preventDefault();e.stopImmediatePropagation();
      const {page}=active.doc;
      close();getSelection().removeAllRanges();page.focus({preventScroll:true});
    }else if(e.key==='Enter'&&e.target.closest('.review-page')){
      // A picture would add one more comment on Enter.
      e.preventDefault();e.stopImmediatePropagation();thread.focus();
    }
  },{capture:true,signal});
  if(phone.isPhone)phone.selection.watch(document,{signal,changed:follow});
  const hidden=new MutationObserver(()=>{if(root.hidden)close()});
  hidden.observe(root,{attributes:true,attributeFilter:['hidden']});

  function sync(){
    for(const a of annotations){
      if(a.mark?.sent&&a.text===a.mark.comment)a.text='';
      if(!a.mark||a.mark.sent)continue;
      // The user changed this comment in another view.
      if(a.text===a.known)a.text=a.mark.comment;
      a.known=a.mark.comment;
    }
    const retained=new Set(documents.entries());
    for(const a of [...annotations])if(a.mark&&!retained.has(a.mark)){
      if(active===a)close();
      // Closing can already take the note away.
      if(!annotations.includes(a))continue;
      a.mark=null;a.text='';a.attachments=[];
      // A view that did not show the comment yet has no row for it.
      if(!uses(a)){a.row?.remove();annotations.splice(annotations.indexOf(a),1)}
    }
    refresh();
  }
  const noteOf=mark=>annotations.find(a=>a.mark===mark);
  // Another place for comments than the message tells its views itself when it changes.
  documents.follow?.(sync);
  return {
    /** Takes the comments and their marks off the view. */
    stop(){
      listening.abort();hidden.disconnect();documents.unfollow?.(sync);
      thread.remove();
      painted.delete(root);paint();
      root.querySelectorAll('.review-target,.review-current').forEach(el=>el.classList.remove('review-target','review-current'));
    },
    isOn:()=>true,
    annotations,documents,thread,show,close,refresh,sync,
    active:()=>active,dismissed:()=>dismissed,
    // What a view with marks of its own needs, such as a picture or a sound.
    review:{annotations,isOn:()=>true,show,close,refresh,place:thread.place,documents,isActive:element=>active?.target===element,dismissed:()=>dismissed},
    has:mark=>!!noteOf(mark),
    reveal(mark){const a=noteOf(mark);if(a)show(a,true)}
  };
};
