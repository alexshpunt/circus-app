module.exports=function createCollection({revealDocument,syncDocument,drafts,marks,composerIcon,chevron,meaning,closePanel,
  selection:{refresh,rowFor,quoteRange,owner,reveal},attachPicture,quotePicture,draftEditor,clock,canSend,submit,save,renderComposer,toast}){
  const {formatBatch,quoteRuns}=require('annotations/context')({quoteRange,owner,quoteMarkdown:draftEditor.quoteMarkdown,feedbackText,attachPicture});
  const shelf=document.createElement('section');
  shelf.className='annotations';
  shelf.setAttribute('aria-label','Annotations for agent');
  document.querySelector('.draft-shell').prepend(shelf);
  const quotes=require('annotations/draft-quotes')(draftEditor);
  let expanded=false,failed=false,pending,failNext=false,previousAlt;
  function updateShelf(){
    syncDocument();
    const list=drafts();
    shelf.hidden=!list.length;
    if(!list.length){expanded=false;shelf.replaceChildren();return}
    const label=list.length+(list.length===1?' annotation':' annotations');
    const status=pending?'Sending… <button data-click="cancel">Cancel</button>':
      failed?'<span>Not sent</span> <button data-click="retry">Retry</button>':'';
    const scroll=shelf.querySelector('.feedback-list')?.scrollTop||0;
    shelf.innerHTML='<header><button aria-expanded="'+expanded+'" data-click="toggle">'+composerIcon('comment')+
      label+chevron()+'</button><div role="status">'+status+'</div></header>'+
      (expanded?'<div class="feedback-list"></div>':'');
    if(!expanded)return;
    list.forEach(m=>{
      const row=document.createElement('div');
      row.className='feedback-item';
      row.innerHTML='<button class="jump-note" title="Go to annotation"><span></span><bdi></bdi><bdi></bdi></button>'+
        '<button class="remove-note" title="Remove annotation" aria-label="Remove annotation">'+composerIcon('close')+'</button>';
      const jump=row.firstChild;
      jump.firstChild.textContent=m.reaction||'';
      if(!m.reaction)jump.firstChild.innerHTML=composerIcon('comment');
      jump.children[1].textContent='“'+(m.passage||m.quote)+'”';
      const count=m.attachments?.length;
      jump.lastChild.textContent=[m.comment,count&&(count===1?'1 attachment':count+' attachments')].filter(Boolean).join(' · ');
      jump.onclick=()=>m.artifact?revealDocument(m):reveal(m);
      row.lastChild.onclick=()=>remove(m);
      shelf.lastChild.append(row);
    });
    shelf.lastChild.scrollTop=scroll;
  }
  shelf.addEventListener('click',e=>{
    switch(e.target.closest('button')?.dataset.click){
      case 'toggle':expanded=!expanded;updateShelf();shelf.querySelector('button').focus({preventScroll:true});break;
      case 'cancel':cancelPending();draftEditor.focus();break;
      case 'retry':sendBatch(previousAlt);break;
    }
  });
  function cancelPending(){
    if(pending)clock.cancel(pending);
    pending=null;failed=false;
    updateShelf();
  }
  function changed(m){
    cancelPending();
    refresh(rowFor(m));
    renderComposer();
    save();
  }
  function remove(m){
    closePanel();
    marks.splice(marks.indexOf(m),1);
    changed(m);
  }
  function commitDocument(mark){
    if(!marks.includes(mark))marks.push(mark);
    changed(mark);
    if(mark.sent)submit(false,{value:formatBatch([mark]),marks:[mark],keepDraft:true});
  }
  // With `use`, the mark follows its quotes in the message (draft-quotes.js).
  function quoteDocument(mark,use){
    cancelPending();
    const runs=quoteRuns(mark);
    if(use)quotes.add(runs,use);
    draftEditor.insertQuote(runs);
    // The agent has not seen the snapshot or the drawing yet, so the picture goes with the quote.
    if(mark.anchor)quotePicture(mark,use.owner);
  }
  // A mark that the agent already has.
  function keep(mark){marks.push(mark);updateShelf();save()}
  function feedbackText(m){
    return [m.reaction,meaning(m.reaction)!==m.reaction?meaning(m.reaction)+(m.comment?':':''):'',m.comment].filter(Boolean).join(' ');
  }
  function sendBatch(alt){
    if(pending||!canSend())return;
    const message=draftEditor.markdown();
    const batch=drafts();
    const simulateError=failNext;
    failNext=false;
    previousAlt=alt;
    failed=false;
    const job=clock.after(()=>{
      if(job!==pending)return;
      pending=null;
      if(message!==draftEditor.markdown())return cancelPending();
      if(simulateError||!canSend()){failed=true;updateShelf();return}
      const value=[message.trim(),formatBatch(batch)].filter(Boolean).join('\n\n');
      batch.forEach(m=>m.sent=true);
      updateShelf();
      for(const row of new Set(batch.map(rowFor)))refresh(row);
      submit(alt,{value,marks:batch});
      save();
    },850);
    pending=job;
    updateShelf();
  }
  document.addEventListener('input',e=>{
    if((pending||failed)&&e.target.closest('#input,#rich'))cancelPending();
  },true);
  return {
    documents:{
      name:'draft',hint:'Include with your next message (Enter)',sends:true,
      entries:()=>marks.filter(m=>m.artifact),
      commit:commitDocument,quote:quoteDocument,unquote:quotes.remove,countQuotes:quotes.count,sendQuotes:quotes.send,keep,remove
    },
    format:formatBatch,shelf,changed,remove,updateShelf,quoteRuns,send:sendBatch,cancelPending,pending:()=>!!pending,
    failNext(){failNext=true;toast('Next feedback send will fail')}
  };
}
