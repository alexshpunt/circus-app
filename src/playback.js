// Replay visible messages, call metadata and synthetic review events. Recorded commands are never executed.
let run, nextRun, heldRun, replayIndex = -1;
function cancelRun(){
  clock.cancel(run);run=nextRun=undefined;
}
function later(ms,fn){
  cancelRun();
  nextRun=fn;
  run=clock.after(()=>{run=nextRun=undefined;fn()},ms);
}
// A few steps with their tool calls, then the reply. Commands are never executed.
function playSteps(turn,{steps,reply},at=0){
  const time=()=>clock.date().toTimeString().slice(0,8);
  if(at>=steps.length){
    const response={rt:time(),text:''};
    (turn.responses??=[]).push(response);
    return streamText(turn,response,reply,()=>finish(turn));
  }
  const [name,args,result]=steps[at],bash=name==='bash';
  const call={t:time(),name,args,...(bash&&{cmd:args}),live:true,began:clock.now()};
  turn.tools.push(call);turn.working=true;renderProgress(turn);
  later(2600,()=>{
    Object.assign(call,{live:false,durationMs:2600,result,...(bash&&{exit:0})});
    if(atSteerBoundary(turn))return finish(turn);
    playSteps(turn,{steps,reply},at+1);
  });
}
// A script shows the call that it makes now, and between two calls the last one. Before its first call it has none.
function currentCall({actions}){
  return actions?.findLast(action=>action.ms===undefined&&!action.error)??actions?.at(-1);
}
// What the agent does while no tool runs.
function currentPhase(turn){
  if(turn.sending)return turn.sending;
  if(turn.launch||turn.starting)return 'Starting '+HH().name;
  if(agentTurn.connecting())return 'Connecting to '+HH().name;
  if(connecting)return 'Restarting '+HH().name;
  if(compaction)return 'Compacting the context';
  if(turn.streaming)return 'Writing the reply';
  if(!turn.tools.some(call=>call.live))return retryStep(turn.notices,clock.now())??(turn.step||!turn.thinking&&turn===turns.at(-1)&&subagentView.waiting()||'Thinking');
}
function currentStep(turn){
  const phase=currentPhase(turn);
  if(phase)return phase;
  const running=turn.tools.filter(call=>call.live);
  const call=running.at(-1),now=currentCall(call),count=call.actions?.length??0;
  const {verb,target}=describeStep(now?{live:true,actions:[now]}:call);
  const step=(count>1?count+' calls · ':'')+verb+' '+target.trim().split('\n')[0];
  // Only this line shows running steps, so it tells about the others too.
  return running.length>1?running.length+' steps · '+step:step;
}
// The current step without its command, for the tooltip of the chat.
function currentTask(turn){
  return currentPhase(turn)??briefAction(currentCall({actions:stepActions(turn.tools.findLast(call=>call.live))}));
}
// More lines than the block below the line can show.
const CURRENT_TEXT=2000;
// The line above has no room for a longer command, so the block shows it.
const CURRENT_LINE=100;
// What the current step writes. The line above already has a short command.
function currentText(turn){
  const call=turn.tools.findLast(call=>call.live);
  if(!call)return {text:turn.thinking?turn.thoughts.at(-1).text.replaceAll('**','').trim().slice(-CURRENT_TEXT):''};
  // The calls of a script tell more than its source.
  const now=call.source===undefined?undefined:currentCall(call);
  const input=(now?now.command:call.input??call.cmd)??'',line=turn.quiet?.what??currentStep(turn),known=input.length<=CURRENT_LINE&&line.includes(input);
  const text=[known?'':input,now?now.output:call.result].filter(Boolean).join('\n').trimEnd();
  return {text:text.slice(-CURRENT_TEXT),code:true};
}
function currentAgent(){
  const turn=turns.at(-1);
  if(launch?.phase==='failed')return {state:'failed',fault:'Could not connect to '+MACHINES.find(m=>m.id===st.machine).name};
  if(!turn)return agentTurn.agentOf();
  return agentTurn.agentOf(turn,{running:st.running||replayIndex>=0||!!launch||connecting,step:currentStep(turn),task:currentTask(turn),wait:real?.waitsFor()});
}
function streamWords(value,batch,append,done){
  const words=value.match(/\s*\S+|\s+$/gu)||[];
  let i=0;
  function chunk(){
    const part=words.slice(i,i+batch).join('');
    append(part,i===0);
    i+=batch;
    if(i>=words.length)return done();
    later(Math.min(135,36+part.length*5),chunk);
  }
  chunk();
}
function streamText(turn,response,value,done){
  const started=clock.now();
  turn.working=false;turn.streaming=true;turn.notice='';
  turn.tta??=((started-turn.started)/1000).toFixed(1);
  streamWords(value,1,(part,first)=>{
    response.text+=part;
    if(first){
      renderProgress(turn);renderSessionInfo();
    }else{
      const node=$('chat').lastElementChild.querySelectorAll('.response');
      const body=node[node.length-1];
      patchContent(body,draftEditor.render(response.text));
      messageParts.drawn(body.closest(".turn"));
      followColumns();
    }
  },()=>{turn.streaming=false;done()});
}
function atSteerBoundary(turn){
  return demoQueue.free()[0]?.mode==='steer'&&!turn.tools.some(c=>c.live);
}
// Interrupts the work for a message that the user wants to send now.
const demoQueue=require('queue/demo')({queue:()=>st.queue,clock,changed:()=>renderComposer(),left:entries=>messageParts.returned(entries),
  run:{isWorking:()=>st.running,stop:()=>finish(turns.at(-1),true),next:deliverQueued}});
function deliverQueued(){
  const entry=st.queue.shift();
  send(entry.value,undefined,entry,entry.marks);
}
function send(text,existing,queued,marks,plan){
  const receipt=queued?.mode;
  // The reader can close the second view before the comment leaves the queue.
  const revealComment=marks&&!queued?.keepPlace&&!reading.active();
  replayIndex=-1;st.paused=false;
  const starts=agentTurn.wake(turns.at(existing?-2:-1));
  const time=()=>clock.date().toTimeString().slice(0,8);
  const turn=existing||{t:time(),user:text,tools:[],receipt};
  if(marks)turn.feedback=true;
  if(!existing)turns.push(turn);
  turn.started=clock.now();st.running=true;
  if(!receipt)followLatest($('chat'));
  if(ask){
    ask=false;status('');
    turn.waits={text:'Which part should I review?',answers:['Chat','Activity']};render();
    if(revealComment)messageParts.shown();
    return;
  }
  turn.working=true;turn.starting=starts;render();
  if(revealComment)messageParts.shown();
  if(!starts)return reply(turn,text,marks,plan);
  later(900,()=>{delete turn.starting;reply(turn,text,marks,plan)});
}
function finish(turn,stopped=false){
  cancelRun();heldRun=undefined;st.running=false;turn.streaming=turn.working=turn.thinking=false;
  agentTurn.settle(turn);
  for(const call of turn.tools)if(call.live){
    call.live=false;call.durationMs=Math.max(0,Math.round(clock.now()-(call.began??turn.started)));
    if(stopped)call.cancelled=true;
  }
  if(stopped){status('');turn.notice='Stopped.';st.paused=true;replayIndex=-1}
  if(replayIndex+1>=examples.length)replayIndex=-1;
  render();
  if(!st.paused&&demoQueue.free().length)return deliverQueued();
  if(replayIndex>=0&&replayIndex+1<examples.length){
    later(950,()=>recordedTurn(replayIndex+1));
  }else replayIndex=-1;
}
function stop(){
  if(real&&!launch)return real.stop();
  if(compaction)return settleCompaction(compaction,{cancelled:true});
  if(launch)return cancel();
  if(st.running)return finish(turns.at(-1),true);
  if(replayIndex>=0){cancelRun();replayIndex=-1;renderComposer()}
}
function submit(alt,batch){
  if(disconnected||connecting)return;
  if(!batch&&messageParts.has(!!draftEditor.markdown().trim()))return messageParts.send(alt);
  const value=batch?.value??draftEditor.markdown().trim();
  if(!value){stop();return}
  if(draftEditor.expanded())setDraftLayout('bottom');
  if(batch?.marks)reading.start(batch.marks,chatPlaces);
  if(!batch?.keepDraft){messageParts.leaving(value);draftEditor.clear()}
  restoreChat();
  if(agentTurn.waiting()?.answers)return agentTurn.answer(value,batch?.marks);
  if(real){agentTurn.wake();followLatest($('chat'));return real.send(value,{later:alt||!!compaction})}
  cancelReplay();
  if(!st.running)takeNext();
  if(!st.running)return send(value,undefined,undefined,batch?.marks);
  const mode=compaction||alt||!steers()?'follow-up':'steer';
  const next=st.queue.findIndex(item=>item.mode==='follow-up');
  st.queue.splice(mode==='steer'&&next!==-1?next:st.queue.length,0,{id:crypto.randomUUID(),mode,value,marks:batch?.marks,keepPlace:reading.active()});
  renderComposer();
  if(compaction)followColumns();else followLatest($('chat'));
}
function cancelReplay(){
  if(!st.running)cancelRun();
  replayIndex=-1;
}
