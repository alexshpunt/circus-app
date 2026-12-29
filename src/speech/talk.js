// A spoken conversation with the agent. The microphone stays open, a complete thought goes as a voice message, and the agent
// answers aloud. Nobody interrupts the other: the agent speaks on while the user does. The draft stays as it is.
const openEar=require('speech/ear');
const createThought=require('speech/thought');
const {toWav,RATE}=require('speech/recorder');
const SILENCE_MS=5*60_000;
// {isTalking, parts, usedAt, ear, wave, thought} during a conversation. parts: how many recordings are on their way to the
// agent. thought: only with a judge, see thought.js. Without it a pause sends.
let call=null;

// It needs both directions: the recordings reach the agent, and the agent can speak.
function canCall(){return canRecord()&&!!messageTools.speaker()?.isOn()}
// The judge reads words, so somebody must make them.
function hasJudge(){const {used,hasJudge}=transcription?.forChat.state()??{};return !!used&&!!hasJudge}
function openThought(own){
  return createThought({clock,isFinished:transcription.isFinished,transcribe:samples=>transcription.forChat.transcribe(toWav(samples,RATE)),
    send:(samples,words)=>deliverPart(own,samples,words)});
}
function startCall(){
  if(connecting||disconnected||speechMode)return;
  openSoundRow(callRow,'voice');
  const own=call={isTalking:false,parts:0,usedAt:clock.now()},change=run=>value=>{if(call===own)run(value)};
  own.thought=hasJudge()?openThought(own):undefined;
  own.wave=drawCall(()=>soundOfCall(own));
  messageTools.speaker()?.talk(true);
  openEar({
    began:change(()=>{own.isTalking=true;own.thought?.began()}),
    ended:change(samples=>{own.isTalking=false;if(own.thought)own.thought.ended(samples);else deliverPart(own,samples)}),
    inPieces:!!own.thought,
    lost:change(()=>failCall('The microphone is gone.',{again:startCall})),
  }).then(ear=>{
    // The user ended it before the microphone was there.
    if(call!==own)return ear.close();
    own.ear=ear;
  },change(error=>failCall(reasonOf(error),{again:startCall})));
  callRow.focus();
}
function soundOfCall(own){
  const answer=messageTools.speaker()?.level(),isBusy=st.running||connecting||!!own.parts;
  if(own.isTalking||own.thought?.isOpen()||isBusy||answer!==undefined)own.usedAt=clock.now();
  else if(clock.now()-own.usedAt>SILENCE_MS)clock.after(()=>{if(call===own){endCall();toast('Nobody spoke for five minutes.')}},0);
  const [label,speaker,level]=!own.ear?['Starting…','user',0]:own.isTalking?['Listening','user',own.ear.level()]:
    answer!==undefined?['Speaking','agent',answer]:isBusy?['Working…','agent',0]:['Listening','user',own.ear.level()];
  showCall(label,speaker);
  return [level,speaker];
}
// What the user said goes to the agent also when the conversation ends in the meantime.
// known: a promise of the words, if somebody read them already.
async function deliverPart(own,samples,known){
  own.parts++;
  const before=own.last,key=saveRecording(toWav(samples,RATE),{isInConversation:true});
  own.last=(async()=>{
    try{
      const words=(async()=>{
        const text=await known;
        if(text==='')throw Object.assign(new Error('No words in this recording.'),{isEmpty:true});
        if(text)host.images.get(key).words=text;
        return real.takesAudio()||real.prepareRecording(key);
      })();
      // The parts arrive in their order. The first one can still start the agent.
      await Promise.allSettled([before,words]);
      while(connecting)await new Promise(resolve=>clock.after(resolve,100));
      await words;
      sendRecording(key);
    }catch(error){
      // A sound without words was no message.
      if(!error.isEmpty)failPart(reasonOf(error),key);
    }finally{
      own.parts--;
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
  clock.cancel(own.wave);
  const rest=own.ear?.close();
  if(own.thought)own.thought.finish(rest);else if(rest)deliverPart(own,rest);
  // The end is for the voices only. The agent works on.
  messageTools.speaker()?.drop();
  messageTools.speaker()?.talk(false);
  closeSoundRow(callRow);
}
$('endCall').onclick=endCall;
