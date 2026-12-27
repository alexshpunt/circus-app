module.exports=function createSelection({chat,history,openStep,marks,composerIcon,meaning,keepSelection,selected,openEditor,prepareJump,updateJump}){
  const replies=row=>[...row.querySelectorAll('.reply .response')];
  const rowFor=m=>[...chat.children].find(row=>row.turn===m.turn);
  const steps=require('annotations/steps')({columns:{chat,history},rowFor,openStep});
  const messageOf=row=>row.querySelector(':scope>.u-wrap .bubble');
  // A comment is on an answer, on the message of the user (own) or on a step. A step stands in two columns.
  function owner(m,side){
    if(m.step!==undefined)return steps.contentOf(m,side);
    const row=rowFor(m);
    return row&&(m.own?messageOf(row):replies(row)[m.index]);
  }
  // An extension draws its block again at any time. That moves all words after it.
  function follow(m,root){
    const text=root.textContent,at=text.indexOf(m.quote);
    if(text.slice(m.from,m.to)===m.quote||!root.querySelector('.reply-block')||at<0||text.includes(m.quote,at+1))return;
    Object.assign(m,{from:at,to:at+m.quote.length});
  }
  function quoteRange(m,side){
    if(m.whole)return steps.rowRanges(m,side)[0];
    const root=owner(m,side);
    if(!root)return;
    follow(m,root);
    if(root.textContent.slice(m.from,m.to)!==m.quote)return;
    const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    const range=new Range();
    let base=0;
    while(walk.nextNode()){
      const n=walk.currentNode;
      const end=base+n.length;
      if(base<=m.from&&m.from<end)range.setStart(n,m.from-base);
      if(base<m.to&&m.to<=end){
        range.setEnd(n,m.to-base);
        return range;
      }
      base=end;
    }
  }
  function selectedQuote(){
    const s=getSelection();
    if(!s.rangeCount||s.isCollapsed)return;
    const r=s.getRangeAt(0).cloneRange();
    const el=r.startContainer;
    const node=el.nodeType===1?el:el.parentElement,step=node&&steps.at(node);
    const root=step?.root||node?.closest('#chat .reply .response,#chat .turn>.u-wrap .bubble');
    if(!root)return;
    if(!root.contains(r.endContainer)){
      // Three clicks on the last line select up to the start of the next text, with nothing of it.
      if(r.endOffset)return;
      r.setEnd(root,root.childNodes.length);
    }
    // Three clicks on a line of code end after the number of the next line, which is not part of the words.
    const next=!r.endOffset&&(r.endContainer.parentElement?.closest('.code-row'));
    if(next&&!next.contains(el))r.setEndBefore(next);
    const raw=r.toString(),quote=raw.trim();
    if(!quote)return;
    const prefix=new Range();
    prefix.selectNodeContents(root);
    prefix.setEnd(el,r.startOffset);
    const from=prefix.toString().length+raw.indexOf(quote);
    const row=root.closest('.turn');
    const place=step?.place||{turn:row.turn,...(root.matches('.bubble')?{own:true}:{index:replies(row).indexOf(root)})};
    return {...place,from,to:from+quote.length,quote};
  }
  const tags=new WeakMap();
  const isTag=node=>node.classList?.contains('quote-tag');
  const blocks=new MutationObserver(changes=>{
    const own=changes.filter(({type,addedNodes,removedNodes})=>type==='characterData'||![...addedNodes,...removedNodes].every(isTag));
    for(const row of new Set(own.map(({target})=>(target.closest?target:target.parentElement)?.closest('.turn'))))refresh(row);
  });
  let flashTimer;
  function clearFlash(){
    window.clearTimeout(flashTimer);
    CSS.highlights.delete('feedback-jump');
  }
  function reveal(mark){
    const range=quoteRange(mark),tag=tags.get(mark);
    if(!range||mark.step===undefined&&!tag?.isConnected)return;
    const column=mark.side?history:chat;
    column.follow=false;
    prepareJump();
    if(mark.step===undefined)tag.focus({preventScroll:true});
    else{
      steps.open(mark,range);
      // Long content of a step scrolls by itself.
      range.startContainer.parentElement.closest('.call-content>*,summary')?.scrollIntoView({block:'nearest'});
    }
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
  const rangesOf=m=>m.step===undefined?[quoteRange(m)]:
    [true,false].flatMap(side=>m.whole?steps.rowRanges(m,side):quoteRange(m,side));
  function lights(){
    clearFlash();
    for(const sent of [true,false]){
      const ranges=marks.filter(m=>!!m.sent===sent).flatMap(rangesOf).filter(Boolean);
      CSS.highlights.set(sent?'feedback-sent':'feedback-draft',new Highlight(...ranges));
    }
    const active=selected()&&quoteRange(selected());
    CSS.highlights.set('feedback-active',new Highlight(...(active?[active]:[])));
  }
  function refresh(row){
    if(!row)return;
    const bubble=row.querySelector(':scope > .u-wrap .bubble');
    if(bubble&&row.turn.feedback){
      for(const quote of bubble.querySelectorAll(':scope > blockquote:has(strong,pre)')){
        quote.classList.add('annotation-quote');
      }
    }
    const local=marks.filter(m=>m.turn===row.turn);
    if(!local.length&&selected()?.turn!==row.turn&&!row.querySelector('.quote-tag'))return;
    const restore=keepSelection(row);
    row.querySelectorAll('.quote-tag').forEach(el=>el.remove());
    for(const m of local.filter(m=>m.step===undefined)){
      const range=quoteRange(m);
      if(!range)continue;
      const tag=document.createElement('button');
      tags.set(m,tag);
      tag.className='quote-tag';
      tag.dataset.emoji=m.reaction||'';
      tag.classList.toggle('sent',!!m.sent);
      if(m.comment)tag.innerHTML=composerIcon('comment');
      tag.title=[m.sent?'Sent':'Edit annotation',meaning(m.reaction),m.comment].filter(Boolean).join(' · ');
      tag.setAttribute('aria-label',tag.title+' — '+m.quote);
      tag.onclick=e=>{e.preventDefault();e.stopPropagation();openEditor(m,tag)};
      range.collapse(false);
      // The content of a block can be a form, so the tag stands at its end.
      const block=range.endContainer.parentElement.closest('.reply-block');
      if(block)block.append(tag);
      else range.insertNode(tag);
    }
    // An answer with comments follows its blocks, also after the words of a comment are gone.
    for(const block of row.querySelectorAll('.reply .reply-block'))blocks.observe(block,{childList:true,characterData:true,subtree:true});
    restore?.();
    lights();
  }
  return {replies,rowFor,owner,quoteRange,selectedQuote,wholeStep:steps.whole,lights,refresh,reveal};
}
