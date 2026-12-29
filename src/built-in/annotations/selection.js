// Shows the comments of the chat: the colored words, the tags after them and the jump to one.
module.exports=function createSelection({chat,chatPlaces:places,inChat,composerIcon,meaning,keepSelection,selected,openEditor,prepareJump,updateJump,voice}){
  const tags=new WeakMap();
  const isTag=node=>node.classList?.contains('quote-tag');
  const blocks=new MutationObserver(changes=>{
    const own=changes.filter(({type,addedNodes,removedNodes})=>type==='characterData'||![...addedNodes,...removedNodes].every(isTag));
    for(const row of new Set(own.map(({target})=>places.rowAt(target))))refresh(row);
  });
  let flashTimer;
  function clearFlash(){
    window.clearTimeout(flashTimer);
    CSS.highlights.delete('feedback-jump');
  }
  function reveal(mark){
    const range=places.rangeOf(mark),tag=tags.get(mark),hasTag=places.takesTag(mark);
    if(!range||hasTag&&!tag?.isConnected)return;
    const column=places.columnOf(mark);
    column.follow=false;
    prepareJump();
    if(hasTag)tag.focus({preventScroll:true});
    else places.reach(mark,range);
    const rect=range.getBoundingClientRect();
    const visible=column.clientHeight-parseFloat(getComputedStyle(column).paddingBottom);
    const offset=rect.top-column.getBoundingClientRect().top;
    column.scrollTop+=offset-Math.max(0,(visible-rect.height)/2);
    updateJump();
    clearFlash();
    const flash=new Highlight(range);
    flash.priority=1;
    CSS.highlights.set('feedback-jump',flash);
    flashTimer=window.setTimeout(clearFlash,700);
  }
  function lights(){
    clearFlash();
    for(const sent of [true,false]){
      const ranges=inChat().filter(m=>!!m.sent===sent).flatMap(places.rangesOf);
      CSS.highlights.set(sent?'feedback-sent':'feedback-draft',new Highlight(...ranges));
    }
    const active=selected()&&places.rangeOf(selected());
    CSS.highlights.set('feedback-active',new Highlight(...(active?[active]:[])));
  }
  function refresh(row){
    if(!row)return;
    for(const quote of places.sentQuotes(row))quote.classList.add('annotation-quote');
    const local=inChat().filter(m=>places.isIn(m,row));
    if(!local.length&&!(selected()&&places.isIn(selected(),row))&&!row.querySelector('.quote-tag'))return;
    const restore=keepSelection(row);
    row.querySelectorAll('.quote-tag').forEach(el=>el.remove());
    for(const m of local.filter(places.takesTag)){
      const range=places.rangeOf(m);
      if(!range)continue;
      const tag=document.createElement('button');
      tags.set(m,tag);
      tag.className='quote-tag';
      tag.dataset.emoji=m.reaction||'';
      tag.classList.toggle('sent',!!m.sent);
      // A recording or a file alone is a comment too.
      if(m.comment||m.attachments?.length)tag.innerHTML=composerIcon('comment');
      tag.title=[m.sent?'Sent':'Edit annotation',meaning(m.reaction),m.comment,m.attachments?.some(voice.isVoice)&&'Voice message'].filter(Boolean).join(' · ');
      tag.setAttribute('aria-label',tag.title+' — '+m.quote);
      tag.onclick=e=>{e.preventDefault();e.stopPropagation();openEditor(m,tag)};
      places.putTag(tag,range);
    }
    // An answer with comments follows its blocks, also after the words of a comment are gone.
    for(const block of places.changingIn(row))blocks.observe(block,{childList:true,characterData:true,subtree:true});
    restore?.();
    lights();
  }
  /** Takes the comments off the chat. */
  function stop(){
    blocks.disconnect();
    clearFlash();
    for(const name of ['sent','draft','active'])CSS.highlights.delete('feedback-'+name);
    for(const tag of chat.querySelectorAll('.quote-tag'))tag.remove();
  }
  return {stop,lights,refresh,reveal};
}
