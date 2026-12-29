// A voice message: the agent gets the recording itself, or its text if it does not hear. The draft stays as it is. The prototype has a dictation here.
const {startRecorder}=require('speech/recorder'),voiceText=require('speech/voice-text');
const recorder=$('dictation'),sendTake=$('sendTake'),retryTake=$('retryTake');
// {opening, recorder, timer} during a recording, {key} of the attachment for one that did not arrive.
let take=null;
$('dropTake').innerHTML=textIcon('close');
sendTake.innerHTML=textIcon('send');
// The text does not go into the draft.
$('keepTake').remove();
for(const [button,label] of [[$('dictate'),'Record a voice message'],[sendTake,'Send the recording (Enter)']]){
  button.title=label;button.setAttribute('aria-label',label);
}
recorder.setAttribute('aria-label','Voice message');

// The agent tells that it hears, and it can change with the model. Another agent gets the text, if somebody makes it.
function canRecord(){return !!real&&(real.takesAudio()||!!transcription?.forChat.state().used)}
transcription?.forChat.watch(()=>renderComposer());
function showTake(phase,note=''){
  recorder.dataset.phase=phase;
  recorder.querySelector('.note').textContent=note;
  sendTake.disabled=phase!=='recording';
  extensions.emit('recording');
}
// After Send the recording is a message on its way, so it stays when its chat leaves the screen. One that did not arrive
// waits there for another try.
function keepsTake(){return recorder.dataset.phase==='working'||!!take?.key}
function failTake(reason){
  clock.cancel(take.timer);
  showTake('failed',reason);retryTake.focus();
}
function reasonOf(error){
  if(error.name==='NotAllowedError')return 'Windows does not let Circus use the microphone. Look in its privacy settings.';
  if(error.name==='NotFoundError')return 'There is no microphone.';
  return error.message;
}
function startTake(){
  if(connecting||disconnected||speechMode)return;
  openSoundRow(recorder,'dictate');showTake('recording');
  const own=take={opening:startRecorder()};
  own.timer=drawSound(recorder,()=>[own.recorder?.level()??0]);
  own.opening.then(started=>{
    // The user discarded it before the microphone was there.
    if(take!==own)return started.cancel();
    own.recorder=started;
  },error=>{if(take===own)failTake(reasonOf(error))});
  sendTake.focus();
}
function saveRecording(file,more){
  const key='attachment:'+crypto.randomUUID();
  host.saveAsset(key,{file,name:voiceText.NAME,type:file.type,size:file.size,isNew:true,...more});
  return key;
}
async function finishTake(){
  const own=take;
  clock.cancel(own.timer);
  showTake('working');$('dropTake').focus();
  try{
    const file=await (await own.opening).stop();
    if(take!==own)return;
    own.key=saveRecording(file);
    await prepareTake(own);
  }catch(error){if(take===own)failTake(reasonOf(error))}
}
// An agent that does not hear gets only the text, so the text comes first. A failure leaves the recording in the row.
async function prepareTake(own){
  if(!real.takesAudio()){
    showTake('working','Transcribing…');$('dropTake').focus();
    await real.prepareRecording(own.key);
  }
  if(take!==own)return;
  closeDictation();
  sendRecording(own.key);
}
// sent(): see send() in real/chat.js.
async function sendRecording(key,sent){
  const text=voiceText.write(key);
  if(home){
    // After a cancelled start the recording lies with the draft.
    const draft=draftEditor.snapshot();
    sent?.();
    return launchWith(text,{...draft,attached:[...draft.attached,key]});
  }
  restoreChat();
  agentTurn.wake();followLatest($('chat'));
  try{await real.send(text,{later:!!compaction,returns:false,sent})}
  catch(error){
    if(speechMode==='voice')endCall();
    // Another recording has the row now.
    if(speechMode||connecting||disconnected)return addToMessage(text);
    keepFailed(error.message,{key});
  }
}
// A recording that did not reach the agent waits in the row. key: absent if there is none yet. again(): what Try again
// does then.
function keepFailed(reason,{key,again}){
  openSoundRow(recorder,'dictate');
  take={key,again};failTake(reason);
}
function closeDictation(){
  clock.cancel(take.timer);take.recorder?.cancel();take=null;recorder.dataset.phase='';
  closeSoundRow(recorder);
}
$('dictate').onclick=startTake;
$('dropTake').onclick=closeDictation;
sendTake.onclick=finishTake;
retryTake.onclick=()=>{
  const own=take;
  if(own.key)return prepareTake(own).catch(error=>{if(take===own)failTake(reasonOf(error))});
  closeDictation();
  (own.again??startTake)();
};
