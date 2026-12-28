// A voice message: the agent gets the recording itself. The draft stays as it is. The prototype has a dictation here.
const {startRecorder}=require('speech/recorder'),voiceText=require('speech/voice-text');
const recorder=$('dictation'),sendTake=$('sendTake'),retryTake=$('retryTake');
// {opening, recorder, timer} during a recording, {key} of the attachment for one that did not arrive.
let take=null;
$('dropTake').innerHTML=textIcon('close');
sendTake.innerHTML=textIcon('send');
// No service turns speech into text yet.
$('keepTake').remove();
for(const [button,label] of [[$('dictate'),'Record a voice message'],[sendTake,'Send the recording (Enter)']]){
  button.title=label;button.setAttribute('aria-label',label);
}
recorder.setAttribute('aria-label','Voice message');

// The agent tells it, and it can change with the model.
function canRecord(){return !!real&&real.takesAudio()}
function showTake(phase,note=''){
  recorder.dataset.phase=phase;
  recorder.querySelector('.note').textContent=note;
  sendTake.disabled=phase!=='recording';
}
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
async function finishTake(){
  const own=take;
  clock.cancel(own.timer);
  showTake('working');$('dropTake').focus();
  try{
    const file=await (await own.opening).stop();
    if(take!==own)return;
    const key='attachment:'+crypto.randomUUID();
    host.saveAsset(key,{file,name:voiceText.NAME,type:file.type,size:file.size});
    closeDictation();
    sendRecording(key);
  }catch(error){if(take===own)failTake(reasonOf(error))}
}
async function sendRecording(key){
  const text=voiceText.write(key);
  if(home){
    // After a cancelled start the recording lies with the draft.
    const draft=draftEditor.snapshot();
    return launchWith(text,{...draft,attached:[...draft.attached,key]});
  }
  restoreChat();
  agentTurn.wake();followLatest($('chat'));
  try{await real.send(text,{later:!!compaction,returns:false})}
  catch(error){
    // Another recording has the row now.
    if(speechMode||connecting||disconnected)return addToMessage(text);
    openSoundRow(recorder,'dictate');
    take={key};failTake(error.message);
  }
}
function closeDictation(){
  clock.cancel(take.timer);take.recorder?.cancel();take=null;
  closeSoundRow(recorder);
}
$('dictate').onclick=startTake;
$('dropTake').onclick=closeDictation;
sendTake.onclick=finishTake;
retryTake.onclick=()=>{
  const {key}=take;
  closeDictation();
  if(key)sendRecording(key);
  else startTake();
};
