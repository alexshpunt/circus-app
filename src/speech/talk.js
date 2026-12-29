// A spoken conversation with the agent. The microphone stays open, a complete thought goes as a voice message, and the agent
// answers aloud. Nobody interrupts the other: the agent speaks on while the user does, and begins only while the user is quiet.
// The draft stays as it is.
const openEar=require('speech/ear');
const createThought=require('speech/thought');
const chime=require('speech/chime');
const {toWav,RATE}=require('speech/recorder');
const SILENCE_MS=5*60_000;
// After the end of a piece, which is a pause of 0.5 s already. In real talks 9 of 10 pauses inside a thought were shorter than 1.1 s.
const QUIET_MS=800;
// {isTalking, endedAt, isYielding, parts, usedAt, ear, wave, thought} during a conversation. parts: how many recordings are on their way to the
// agent. inPieces: each short pause ends a piece. thought: collects the pieces for a judge, see thought.js. Without it each
// piece goes at once, and the agent itself finds the end of the thought.
let call=null;

// It needs both directions: the recordings reach the agent, and the agent can speak.
function canCall(){return canRecord()&&!!messageTools.speaker()?.isOn()}
const AGENT='agent';
// Nothing for a pause. A service reads words, so somebody must make them.
function findJudge(){
  const {used,judge}=transcription?.forChat.state()??{};
  return judge===AGENT||used&&judge!=='nobody'?judge:undefined;
}
function openThought(own){
  return createThought({clock,isFinished:transcription.isFinished,transcribe:samples=>transcription.forChat.transcribe(toWav(samples,RATE)),
    send:(samples,words)=>deliverPart(own,samples,words)});
}
function startCall(){
  if(connecting||disconnected||speechMode)return;
  openSoundRow(callRow,'voice');
  const own=call={isTalking:false,parts:0,usedAt:clock.now()},change=run=>value=>{if(call===own)run(value)};
  const judge=findJudge();
  own.inPieces=!!judge;
  if(judge&&judge!==AGENT)own.thought=openThought(own);
  own.wave=drawCall(()=>soundOfCall(own));
  messageTools.speaker()?.talk(true);
  openEar({
    began:change(()=>{own.isTalking=true;yieldToUser(own);own.thought?.began()}),
    ended:change(samples=>{own.isTalking=false;own.endedAt=clock.now();if(own.thought)own.thought.ended(samples);else deliverPart(own,samples)}),
    inPieces:own.inPieces,
    lost:change(()=>failCall('The microphone is gone.',{again:startCall})),
  }).then(ear=>{
    // The user ended it before the microphone was there.
    if(call!==own)return ear.close();
    own.ear=ear;
  },change(error=>failCall(reasonOf(error),{again:startCall})));
  callRow.focus();
}
// An answer that begins while the user speaks on interrupts the thought.
function yieldToUser(own){
  const isYielding=own.isTalking||own.parts>0||!!own.thought?.isOpen()||clock.now()-own.endedAt<QUIET_MS;
  if(isYielding===!!own.isYielding)return;
  own.isYielding=isYielding;
  messageTools.speaker()?.yield(isYielding);
}
function soundOfCall(own){
  yieldToUser(own);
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
  const before=own.last,key=saveRecording(toWav(samples,RATE),{mark:own.inPieces&&!own.thought?voiceText.PIECE_OF_CONVERSATION:voiceText.IN_CONVERSATION});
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
      sendRecording(key,transcription?.forChat.state().hasChime===false?undefined:chime);
      if(call===own)messageTools.speaker()?.overtake();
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
