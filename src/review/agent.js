// The agent of the prototype: it plays a recorded session and answers without a model.
function recordedTurn(index,first){
  replayIndex=index;
  const {thoughts=[],compact,...source}=examples[index];
  const opening=first&&turns.at(-1)===first;
  const user=first?.user??source.user;
  const turn=Object.assign(opening?first:{},source,{user,tools:[],thoughts:[],responses:[],started:clock.now(),working:true});
  if(first)turn.shots=[];
  if(!opening)turns.push(turn);
  home=false;st.running=true;
  if(!index)context();
  render();

  // Keep the relative order of concurrent launches and results, but compress idle gaps.
  const events=thoughts.map(thought=>({time:thought.at,thought}));
  for(const entry of source.tools){
    const {durationMs,end,result,out,nested,actions,exit,fail,snippet,...call}=entry;
    events.push({time:entry.at,apply(){
      call.live=true;call.began=clock.now();turn.tools.push(call);
    }});
    // The reader sees each action of a script when it is done, not only the finished script.
    const kind=actions?'actions':'nested',parts=entry[kind]||[];
    for(const n of parts.slice(0,-1).keys()){
      events.push({time:entry.at+(end-entry.at)*(n+1)/parts.length,apply(){call[kind]=parts.slice(0,n+1)}});
    }
    events.push({time:Math.max(entry.at+1,end),apply(){
      Object.assign(call,{live:false,durationMs,end,result,out,nested,...(actions&&{actions}),exit,fail,snippet});
    }});
  }
  for(const response of source.responses){
    // Reply stamps have second precision. A tool that completed in that
    // same second must leave its pending state before the reply streams.
    const stamp=Date.parse(source.date+'T'+response.rt+'Z');
    const time=source.tools.reduce((time,tool)=>tool.at<=stamp&&tool.end<stamp+1000?Math.max(time,tool.end):time,stamp);
    events.push({time,response});
  }
  events.sort((a,b)=>a.time-b.time);
  let previous=Date.parse(source.date+'T'+source.t+'Z');
  function advance(){
    const event=events.shift();
    if(atSteerBoundary(turn))return finish(turn);
    if(!event){
      if(!compact)return finish(turn);
      return startCompaction('threshold',{summary:compact});
    }
    const wait=Math.max(130,Math.min(850,(event.time-previous)*0.45));
    previous=event.time;
    later(wait,()=>{
      if(event.thought){
        const thought={at:event.time,text:''};
        turn.thoughts.push(thought);
        turn.working=true;turn.thinking=true;
        streamWords(event.thought.text,3,part=>{
          thought.text+=part;
          renderProgress(turn);
        },()=>{turn.thinking=false;advance()});
      }else if(event.response){
        const response={...event.response,text:''};
        turn.responses.push(response);
        streamText(turn,response,event.response.text,advance);
      }else{
        turn.working=true;
        event.apply();renderProgress(turn);advance();
      }
    });
  }
  advance();
}
function reply(turn,text,marks,plan){
  const time=()=>clock.date().toTimeString().slice(0,8);
  if(plan)return playSteps(turn,plan);
  if(cfg.synthetic||cfg.review?.scene==='annotations'){
    return later(540,()=>{
      const response={rt:time(),text:''};
      turn.responses=[response];
      const answer=marks?.some(m=>m.anchor?.rows)
        ? 'I received your comments on the changes. I’ll go through them line by line.'
        : marks?.some(m=>m.artifact)
        ? 'I received your pricing feedback. I’ll check the page against the brief.'
        : cfg.synthetic&&!cfg.photo
        ? `I saved this message in **${cfg.title}**. This is a simulated session.`
        : 'I received your feedback. I’ll revise the photo walk.';
      streamText(turn,response,answer,()=>finish(turn));
    });
  }
  later(260,()=>{
    turn.tools.push({t:time(),name:'read',args:'docs/bridge.md',live:true,began:clock.now()});
    renderProgress(turn);
    later(780,()=>{
      Object.assign(turn.tools[0],{live:false,durationMs:780,result:'One session per window. The bridge delivers messages, tool events and status changes.'});
      if(atSteerBoundary(turn))return finish(turn);
      const call={t:time(),name:'bash',cmd:'cargo check -p bridge',args:'cargo check -p bridge',live:true,began:clock.now()};
      turn.tools.push(call);renderProgress(turn);
      later(520,()=>{
        call.result='Checking bridge…';renderProgress(turn);
        later(520,()=>{
          Object.assign(call,{live:false,durationMs:1040,exit:0,result:'Checking bridge…\nFinished dev profile in 1.0s'});
          if(atSteerBoundary(turn))return finish(turn);
          const response={rt:time(),text:''};
          turn.responses=[response];
          const answer=/activity/i.test(text)?'Activity keeps a timestamp and the tool name on each row. Expand a call to inspect the arguments and the result. Go to links a call to its message.':
            /chat/i.test(text)?'Chat keeps the time above each reply. The work duration and answer sit directly on the page. Use Go to below the reply to inspect the corresponding activity.':
            /bridge/i.test(text)?'The bridge exposes one session model: items, controls, capabilities and actions. Each action carries a request ID so a reconnect never sends a prompt twice.':
            'I reviewed the sample workspace. The example contains a session model and a bridge. The simulated check completed without errors. Expand the command in Activity to inspect its output.';
          streamText(turn,response,answer,()=>finish(turn));
        });
      });
    });
  });
}
