// A spoken conversation with the agent. It runs by itself: both sides appear in the chat, and the user can only end it.
// The prototype plays three samples and then listens in silence.
const sampleTalk=[
  ['How does the chat work?', 'Your message starts a turn. You can steer it while the answer arrives, or queue the next message.'],
  ['Where do I see the tools?', 'Open Activity to see each tool call. Select a row to inspect the result.'],
  ['How do I stop a reply?', 'Press Escape or click Stop in the composer. The partial answer stays in your chat.']
];
const callRow=$('call');
let call=null;
$('endCall').innerHTML=textIcon('stop');

// The color of the wave tells whose turn it is: the agent has the color of the chat. Its dots mean that it works.
function callState(label,speaker,silent=false){
  callRow.querySelector('.note').textContent=label;
  callRow.dataset.speaker=speaker;
  Object.assign(call,{speaker,silent});
}
function startCall(){
  if(connecting||disconnected||speechMode)return;
  openSoundRow(callRow,'voice');
  call={round:0,swell:0};
  call.wave=drawSound(callRow,n=>{
    const level=call.silent?0:sampleLevel(n);
    // Out at once and back slowly, so that the glow follows the voice without a flicker.
    call.swell=Math.max(level,call.swell*.82);
    callRow.style.setProperty('--voice',call.swell.toFixed(2));
    return [level||.06,call.speaker];
  });
  listen();
  callRow.focus();
}
function listen(){
  callState('Listening','user',true);
  const talk=sampleTalk[call.round++];
  if(!talk)return;
  const [question,answer]=talk;
  call.timer=clock.after(()=>{
    callState('Listening','user');
    call.timer=clock.after(()=>answerCall(question,answer),question.split(' ').length*300);
  },900);
}
function answerCall(question,answer){
  const time=()=>clock.date().toTimeString().slice(0,8);
  if(home){home=false;cfg.title=unnamedSession();context();callRow.focus();reportLaunch()}
  const turn={t:time(),user:question,tools:[],working:true,started:clock.now()};
  turns.push(turn);render();
  callState('Working…','agent',true);
  call.timer=clock.after(()=>{
    const response={rt:time(),text:''},words=answer.split(' ');
    turn.responses=[response];turn.working=false;turn.streaming=true;
    callState('Speaking','agent');
    const say=count=>{
      response.text=words.slice(0,count).join(' ');renderProgress(turn);
      call.timer=clock.after(()=>{
        if(count<words.length)return say(count+1);
        turn.streaming=false;render();listen();
      },240);
    };
    say(1);
  },850);
}
function endCall(){
  clock.cancel(call.timer);clock.cancel(call.wave);call=null;
  const turn=turns.at(-1);
  if(turn?.working||turn?.streaming){turn.working=turn.streaming=false;turn.notice='Interrupted.';render()}
  closeSoundRow(callRow);
}
$('endCall').onclick=endCall;
