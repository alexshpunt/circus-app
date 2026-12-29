// A spoken conversation with the agent. The microphone stays open, a pause sends what the user said as a voice message,
// and the agent answers aloud. The user can speak against it. The draft stays as it is.
const openEar=require('speech/ear');
const SILENCE_MS=5*60_000;
// {isTalking, parts, isHeld, usedAt, ear, wave} during a conversation. parts: how many recordings are on their way to the
// agent. isHeld: the agents are quiet, because the user talks or because their old words can be out of date soon.
let call=null;

// It needs both directions: the recordings reach the agent, and the agent can speak.
function canCall(){return canRecord()&&!!messageTools.speaker()?.isOn()}
function startCall(){
  if(connecting||disconnected||speechMode)return;
  openSoundRow(callRow,'voice');
  const own=call={isTalking:false,parts:0,usedAt:clock.now()},change=run=>value=>{if(call===own)run(value)};
  own.wave=drawCall(()=>soundOfCall(own));
  messageTools.speaker()?.talk(true);
  openEar({
    began:change(()=>{own.isTalking=true;holdAgents(own)}),
    ended:change(file=>{own.isTalking=false;deliverPart(own,file)}),
    lost:change(()=>failCall('The microphone is gone.',{again:startCall})),
  }).then(ear=>{
    // The user ended it before the microphone was there.
    if(call!==own)return ear.close();
    own.ear=ear;
  },change(error=>failCall(reasonOf(error),{again:startCall})));
  callRow.focus();
}
function soundOfCall(own){
  const answer=own.isHeld?undefined:messageTools.speaker()?.level(),isBusy=st.running||connecting||!!own.parts;
  if(own.isTalking||isBusy||answer!==undefined)own.usedAt=clock.now();
  else if(clock.now()-own.usedAt>SILENCE_MS)clock.after(()=>{if(call===own){endCall();toast('Nobody spoke for five minutes.')}},0);
  const [label,speaker,level]=!own.ear?['Starting…','user',0]:own.isTalking?['Listening','user',own.ear.level()]:
    answer!==undefined?['Speaking','agent',answer]:isBusy?['Working…','agent',0]:['Listening','user',own.ear.level()];
  showCall(label,speaker);
  return [level,speaker];
}
function holdAgents(own){
  const isHeld=own.isTalking||!!own.parts;
  if(own.isHeld===isHeld)return;
  own.isHeld=isHeld;
  extensions.emit('recording');
}
// What the user said goes to the agent also when the conversation ends in the meantime.
async function deliverPart(own,file){
  own.parts++;
  const before=own.last,key=saveRecording(file,{isInConversation:true});
  own.last=(async()=>{
    try{
      const words=real.takesAudio()||real.prepareRecording(key);
      // The parts arrive in their order. The first one can still start the agent.
      await Promise.allSettled([before,words]);
      while(connecting)await new Promise(resolve=>clock.after(resolve,100));
      await words;
      messageTools.speaker()?.drop();
      sendRecording(key);
    }catch(error){
      // A sound without words was no message.
      if(!error.isEmpty)failPart(reasonOf(error),key);
    }finally{
      own.parts--;
      if(call===own)holdAgents(own);
    }
  })();
}
function failPart(reason,key){
  if(call)return failCall(reason,{key});
  if(speechMode||connecting||disconnected)return addToMessage(voiceText.write(key));
  keepFailed(reason,{key});
}
function failCall(reason,more){
  endCall();
  keepFailed(reason,more);
}
function endCall(){
  const own=call;
  call=null;
  clock.cancel(own.wave);own.ear?.close();
  // The end is for the voices only. The agent works on.
  messageTools.speaker()?.drop();
  messageTools.speaker()?.talk(false);
  closeSoundRow(callRow);
}
$('endCall').onclick=endCall;
