// Only serializable chat and document anchors cross the window boundary, never DOM ranges.
module.exports=function createAnnotations(options){
  const upgrade=require('annotations/old-marks');
  const {chat,turns,entries=[],renderComposer,updateJump}=options;
  const styles=document.createElement('style');
  styles.textContent=require('annotations/styles');
  document.head.append(styles);
  const marks=entries.filter(m=>m.artifact||turns[m.turn])
    .map(m=>m.artifact?upgrade({...m}):{...m,turn:turns[m.turn]});
  const drafts=()=>marks.filter(m=>!m.sent);
  const meaning=r=>({'❓':'Explain this','🚫':'Exclude this'}[r]||r);
  const shared={...options,marks,drafts,meaning};
  const openEditor=(...args)=>editor.openEditor(...args);
  const selection=require('annotations/selection')({...shared,openEditor,selected:()=>editor.selected()});
  const collection=require('annotations/collection')({
    ...shared,selection,closePanel:()=>editor.closePanel()
  });
  const editor=require('annotations/editor')({...shared,selection,collection});
  collection.updateShelf();

  function seed(notes){
    const row=chat.firstElementChild;
    const text=selection.replies(row)[0].textContent;
    for(const [quote,reaction,comment=''] of notes){
      const from=text.indexOf(quote);
      if(from<0)throw new Error('Review quote missing: '+quote);
      marks.push({turn:row.turn,index:0,from,to:from+quote.length,quote,reaction,comment});
    }
    selection.refresh(row);
    collection.updateShelf();
    renderComposer();
    chat.follow=false;
    chat.scrollTop=0;
    updateJump();
  }
  function restoreQueued(queue){
    for(const item of queue){
      for(const mark of item.marks||[]){
        // Another part of the message can have marks too.
        if(!marks.includes(mark))continue;
        mark.sent=false;
        selection.refresh(selection.rowFor(mark));
      }
    }
    collection.updateShelf();
  }
  function snapshot(history,queue){
    // Simulation queues do not survive a reload. Recover undelivered marks as drafts.
    const queued=new Set(queue.flatMap(item=>item.marks||[]));
    return marks.map(m=>{
      const entry={...m,sent:!!m.sent&&!queued.has(m)};
      if(!m.artifact)entry.turn=history.indexOf(m.turn);
      return entry;
    });
  }
  function revealFeedback(){
    const row=chat.lastElementChild;
    const bubble=row.querySelector('.u-wrap .bubble');
    if(bubble.getBoundingClientRect().top<chat.getBoundingClientRect().top){
      chat.follow=false;
      (row.querySelector('.u-time')||bubble).scrollIntoView({block:'start'});
    }
  }
  return {
    documents:collection.documents,format:collection.format,
    failNext:collection.failNext,seed,commentStep:editor.openStep,
    /** For message-parts.js. */
    part:{
      has:()=>drafts().length>0,hold:collection.hold,take:collection.take,sent:options.save,
      leaving:collection.documents.sendQuotes,draftChanged:collection.documents.countQuotes,
      returned:restoreQueued,drawn:selection.refresh,shown:revealFeedback,snapshot
    }
  };
};
