// Dictation: record first, then turn the recording into text. Which service does that is a setting, so the row shows
// no text during the recording. The prototype never requests microphone access: the levels and the text are samples.
const sampleDictation='Review the latest changes and summarize the open questions.';
const recorder=$('dictation'),keepTake=$('keepTake'),sendTake=$('sendTake'),retryTake=$('retryTake');
let take=null,failDictation=false;
$('dropTake').innerHTML=textIcon('close');
keepTake.innerHTML=textIcon('tick');
sendTake.innerHTML=textIcon('send');

const {sampleLevel}=require('speech/sample-recorder');
function canRecord(){return true}
function showTake(phase){
  recorder.dataset.phase=phase;
  recorder.querySelector('.note').textContent=
    {recording:'',working:'Transcribing…',failed:'No text came back. The recording is kept.'}[phase];
  keepTake.disabled=sendTake.disabled=phase!=='recording';
  extensions.emit('recording');
}
// The text goes into the draft that the user sees, so nothing comes later.
function keepsTake(){return false}
function startDictation(){
  if(connecting||disconnected||speechMode||voiceNotes.isRecording())return;
  openSoundRow(recorder,'dictate');showTake('recording');
  take={send:false,timer:drawSound(recorder,n=>[sampleLevel(n)])};
  keepTake.focus();
}
function transcribe(send){
  take.send=send;
  clock.cancel(take.timer);
  showTake('working');$('dropTake').focus();
  take.timer=clock.after(()=>{
    if(failDictation){
      failDictation=false;showTake('failed');retryTake.focus();
      return;
    }
    closeDictation();insertDictation(sampleDictation);
    if(send)submit(false);
  },1100);
}
const keptActions={
  send(one){draftEditor.append(one.about?.text??sampleDictation);submit(false)},
  insert:one=>draftEditor.append(one.about?.text??sampleDictation),
  canUse:()=>!connecting&&!disconnected&&!speechMode,canWrite:()=>true
};
function insertDictation(text){
  if(draftEditor.active()){draftEditor.pasteText(text);return}
  const input=$('input'),[a,b]=selection;
  const before=input.value.slice(0,a),after=input.value.slice(b);
  input.setRangeText((/\S$/.test(before)?' ':'')+text+(/^\S/.test(after)?' ':''),a,b,'end');
  draftEditor.changed();draftEditor.reconcile();
}
function closeDictation(){
  clock.cancel(take.timer);take=null;recorder.dataset.phase='';
  closeSoundRow(recorder);
}
$('dictate').onclick=startDictation;
$('dropTake').onclick=closeDictation;
keepTake.onclick=()=>transcribe(false);
sendTake.onclick=()=>transcribe(true);
retryTake.onclick=()=>transcribe(take.send);
