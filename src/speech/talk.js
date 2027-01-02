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
// {isTalking, endedAt, isYielding, parts, usedAt, ear, wave, thought, marks} during a conversation. parts: how many
// recordings and marks are on their way to the agent. marks: promises of what the user points at, which wait for the end of a
// word. hasSent: the agent got something. inPieces: each short pause ends a piece. thought: collects the pieces for a judge,
// see thought.js. Without it each piece goes at once, and the agent itself finds the end of the thought.
let call=null;
// What the next message tells the agent besides its words: how to talk, or that the talk is over.
let wantsRules=false,isOver=false;
// The texts of marks on their way. A message can wait for its agent.
const markTexts=new Set();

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
    send:(samples,words,goesOn,files)=>deliverPart(own,samples,words,goesOn,files),keep:keepPiece,forget:keptRecordings.forget});
}
// What the user said is a file at once, because a crash or an agent that does not answer must not lose it.
const keepPiece=samples=>keptRecordings.keep(toWav(samples,RATE));
function startCall(){
  if(connecting||disconnected||speechMode||voiceNotes.isRecording())return;
  openSoundRow(callRow,'voice');
  const own=call={isTalking:false,parts:0,marks:[],usedAt:clock.now()},change=run=>(...given)=>{if(call===own)run(...given)};
  wantsRules=true;isOver=false;
  const judge=findJudge();
  own.inPieces=!!judge;
  if(judge&&judge!==AGENT)own.thought=openThought(own);
  own.wave=drawCall(()=>soundOfCall(own));
  messageTools.speaker()?.talk(true);
  openEar({
    began:change(()=>{own.isTalking=true;yieldToUser(own);own.thought?.began()}),
    ended:change((samples,isCut)=>{
      own.isTalking=false;own.endedAt=clock.now();
      if(!own.thought)deliverPart(own,samples,undefined,isCut||undefined);
      else if(isCut)own.thought.part(samples);
      else own.thought.ended(samples);
    }),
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
// known: a promise of the words, if somebody read them already. goesOn: the rest of the thought comes after a mark.
// files: those of keepPiece() with these samples.
async function deliverPart(own,samples,known,goesOn=own.inPieces&&!own.thought,files=[keepPiece(samples)]){
  own.parts++;
  const before=own.last,key=saveRecording(toWav(samples,RATE),{mark:goesOn?voiceText.PIECE_OF_CONVERSATION:voiceText.IN_CONVERSATION});
  keptRecordings.join(host.images.get(key),files);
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
      own.hasSent=true;
      sendRecording(key,transcription?.forChat.state().hasChime===false?undefined:chime);
      if(call===own)messageTools.speaker()?.overtake();
    }catch(error){
      // A sound without words was no message.
      if(error.isEmpty)discardRecording(key);else failPart(reasonOf(error),key);
    }finally{
      own.parts--;
    }
  })();
}
/**
 * The user points at something. It goes to the agent between the words before and the words after this moment. Returns
 * give(text), which must come once: the text can come later, such as after the next line of a drawing. Without a text
 * nothing goes.
 */
function pointInCall(){
  const own=call;
  let give;
  own.marks.push(new Promise(resolve=>{give=resolve}));
  own.usedAt=clock.now();
  if(own.ear)own.ear.cut(()=>deliverMarks(own));else deliverMarks(own);
  return give;
}
function deliverMarks(own){
  if(own.marks.length)own.thought?.part();
  for(const mark of own.marks.splice(0)){
    const before=own.last;
    own.parts++;
    own.last=(async()=>{
      await before;
      const text=await mark;
      while(connecting)await new Promise(resolve=>clock.after(resolve,100));
      if(text){own.hasSent=true;sendMark(text)}
      own.parts--;
    })();
  }
}
function sendMark(text){
  // A new chat shows nothing to mark, but its start can fail while the mark waits.
  if(disconnected||home)return addToMessage(text);
  markTexts.add(text);
  submit(false,{value:text,keepDraft:true});
}
/** What the message is in the conversation, see talkOf() in voice-text.js. */
function talkOf(text){
  return markTexts.has(text)?'piece':voiceText.talkOf(host.images.get(voiceText.addresses(text)[0])?.mark??'');
}
/** The lines for the agent around a message: {before, after}. The user does not see them. */
function linesOfTalk(text){
  const isMark=markTexts.delete(text),isPart=isMark||voiceText.addresses(text).some(key=>host.images.get(key)?.mark);
  const lines={before:isMark?voiceText.PIECE_OF_CONVERSATION:undefined};
  if(isPart&&wantsRules){lines.after=voiceText.RULES;wantsRules=false}
  else if(!isPart&&isOver&&!wantsRules){lines.after=voiceText.ENDED;isOver=false}
  return lines;
}
// An agent that works must know at once that the user reads again. Another one hears it with the next message.
async function tellEnd(own){
  await own.last;
  if(call)return;
  isOver=true;
  if(!own.hasSent||!st.running||disconnected)return;
  isOver=false;
  real.tell('Voice conversation',require('speech/talk-rules').ENDED).catch(error=>{isOver=!call;console.warn('The agent does not know that the conversation is over:',error)});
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
  deliverMarks(own);
  tellEnd(own);
  // The end is for the voices only. The agent works on.
  messageTools.speaker()?.drop();
  messageTools.speaker()?.talk(false);
  closeSoundRow(callRow);
}
$('endCall').onclick=endCall;
