module.exports=function createCollection({revealDocument,syncDocument,drafts,marks,composerIcon,chevron,meaning,closePanel,
  chatPlaces,selection:{refresh,reveal},attachPicture,quotePicture,draftEditor,clock,isOffline,isCalling,signal,submit,sendMessage,save,renderComposer,toast}){
  const canSend=()=>!isOffline()&&!isCalling();
  const {formatBatch,quoteRuns}=require('./context')({chatPlaces,quoteMarkdown:draftEditor.quoteMarkdown,feedbackText,attachPicture});
  let failed=false,pending,failNext=false,previousAlt;
  const {element:shelf,update:drawShelf}=require('./shelf')({composerIcon,chevron,marks:drafts,remove,
    jump:m=>m.artifact?revealDocument(m):reveal(m),
    status:()=>pending?'Sending… <button data-click="cancel">Cancel</button>':failed?'<span>Not sent</span> <button data-click="retry">Retry</button>':''});
  document.querySelector('.draft-shell').prepend(shelf);
  const quotes=require('./draft-quotes')(draftEditor);
  function updateShelf(){
    syncDocument();
    drawShelf();
  }
  shelf.addEventListener('click',e=>{
    switch(e.target.closest('button')?.dataset.click){
      case 'cancel':cancelPending();draftEditor.focus();break;
      case 'retry':sendMessage(previousAlt);break;
    }
  });
  function cancelPending(){
    if(pending)clock.cancel(pending);
    pending=null;failed=false;
    updateShelf();
  }
  function changed(m){
    cancelPending();
    refresh(chatPlaces.rowOf(m));
    renderComposer();
    save();
  }
  function remove(m){
    closePanel();
    marks.splice(marks.indexOf(m),1);
    changed(m);
  }
  /** Keeps a comment for the next message. One with `sent` goes at once, and the draft stays. */
  function commit(mark){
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
  // The user can still cancel or change the message. Then it does not go.
  function hold(go,alt){
    if(pending||!canSend())return;
    const message=draftEditor.markdown();
    const simulateError=failNext;
    failNext=false;
    previousAlt=alt;
    failed=false;
    const job=clock.after(()=>{
      if(job!==pending)return;
      pending=null;
      if(message!==draftEditor.markdown())return cancelPending();
      if(simulateError||!canSend()){failed=true;updateShelf();return}
      go();
    },850);
    pending=job;
    updateShelf();
  }
  /** Gives the comments to the message. */
  function take(){
    const batch=drafts(),text=formatBatch(batch);
    batch.forEach(m=>m.sent=true);
    updateShelf();
    for(const row of new Set(batch.map(chatPlaces.rowOf)))refresh(row);
    return {text,marks:batch};
  }
  document.addEventListener('input',e=>{
    if((pending||failed)&&e.target.closest('#input,#rich'))cancelPending();
  },{capture:true,signal});
  return {
    documents:{
      name:'draft',hint:'Include with your next message (Enter)',sends:true,
      entries:()=>marks.filter(m=>m.artifact),
      commit,quote:quoteDocument,unquote:quotes.remove,countQuotes:quotes.count,sendQuotes:quotes.send,keep,remove
    },
    format:formatBatch,shelf,commit,remove,updateShelf,quoteRuns,hold,take,cancelPending,pending:()=>!!pending,
    failNext(){failNext=true;toast('Next feedback send will fail')}
  };
}
