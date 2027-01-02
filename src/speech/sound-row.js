// The row of a dictation and of a call. It stands in for the controls of the draft, which stays visible but locked.
let speechMode='',selection;
const lockedInCall=['input','rich','shelf'];

function openSoundRow(row,mode){
  speechMode=mode;
  beginMessage();
  selection=[$('input').selectionStart,$('input').selectionEnd];
  const composer=$('composer');
  composer.classList.add('recording');
  composer.classList.toggle('blank',!$('input').value&&!draftEditor.active());
  for(const id of lockedInCall)$(id).inert=true;
  row.hidden=false;reserveDraftSpace();extensions.emit('recording');
  if(mode==='voice')extensions.emit('conversation');
}
function closeSoundRow(row){
  const wasCall=speechMode==='voice';
  speechMode='';
  row.hidden=true;$('composer').classList.remove('recording','blank');
  for(const id of lockedInCall)$(id).inert=false;
  draftEditor.focus();renderComposer();reserveDraftSpace();extensions.emit('recording');
  if(wasCall)extensions.emit('conversation');
}
// Why there is no recording, in words for the user.
function reasonOf(error){
  if(error.name==='NotAllowedError')return 'Windows does not let Circus use the microphone. Look in its privacy settings.';
  if(error.name==='NotFoundError')return 'There is no microphone.';
  return error.message;
}
function saveRecording(file,more){
  const key=draftEditor.attachmentId();
  host.saveAsset(key,{file,name:require('speech/voice-text').NAME,type:file.type,size:file.size,isNew:true,...more});
  return key;
}
// The user does not want it, so its file goes at once and not after a day.
function discardRecording(key){
  const {recordedAs:name,isKept}=host.images.get(key)??{};
  if(name&&!isKept)host.recordings.ask('drop',{name});
}
// Draws the sound until clock.cancel(), and the time if the row shows it. The timer is slow in a hidden window, so it does not measure the time. sound(n) returns a level and, for the agent, its class, or nothing before the recording begins.
function drawSound(row,sound){
  const wave=row.querySelector('.take-wave'),time=row.querySelector('.time');
  let count=0,began;
  wave.replaceChildren();if(time)time.textContent='0:00';
  return clock.every(()=>{
    const now=sound(count+1);
    if(!now)return;
    count++;began??=clock.now();
    const bar=document.createElement('i'),seconds=Math.floor((clock.now()-began)/1000),[level,by='']=now;
    bar.style.setProperty('--level',level.toFixed(2));bar.className=by;
    wave.append(bar);
    if(wave.childElementCount>500)wave.firstChild.remove();
    if(time)time.textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  },80);
}
