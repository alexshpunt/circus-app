// A window has one active operation. Only settled entries belong to its history.
let compaction;
function startCompaction(reason,result){
  const turn=turns.at(-1);
  if(compaction||!turn)return;
  turn.working=false;st.running=true;
  const op=compaction={turn,reason,started:clock.now(),time:stampFor(clock.date())};
  render();
  later(4800,()=>settleCompaction(op,result));
}
function settleCompaction(op,result){
  if(op!==compaction)return;
  compaction=undefined;
  const {turn,reason}=op;
  if(result)(turn.compactions??=[]).push({...result,reason,time:stampFor(clock.date())});
  if(result?.error||result?.cancelled){
    cancelRun();replayIndex=-1;st.running=false;
    // The messages that wait go on only with the user.
    st.paused=true;
    render();
  }else finish(turn);
  // The user chose a model that needed a smaller chat.
  if(op.next&&result&&!result.error&&!result.cancelled){
    remember();
    chooseModel(op.next,false);
  }
}

function compact(reason='manual',outcome){
  if(!sessionIdle())return;
  if(real)return real.send('/compact');
  const last=turns.at(-1);
  if(outcome==='skip')return startCompaction(reason,null);
  if(outcome==='fail')return startCompaction(reason,{error:'400 prompt is too long'});
  if(outcome==='empty'||last.compactions?.some(entry=>entry.summary)){
    return startCompaction(reason,{empty:true});
  }
  // Simulate a handoff from this conversation, without inventing token usage.
  const recent=turns.slice(-3).map(t=>'- '+t.user.split('\n')[0]).join('\n');
  startCompaction(reason,{summary:'## Recent requests\n\n'+recent,firstKept:turns.length-1});
}
