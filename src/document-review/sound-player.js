// The player of a sound. It works as the player of a film (player.js), but its place is a time, not a frame.
// The audio element of the browser plays the file, so a slower speed keeps the pitch.
const rates=[.25,.5,.75,1,1.5,2];

module.exports=({composerIcon,time,soundControls})=>function soundPlayer(sound,{turn,busy,leave,mark,canMark,part}){
  const audio=new Audio(),end=sound.length;
  let at=0,playing=false,until=null,request,rate=1,start=0,resume=false;
  const controls=soundControls({time,rates,jump:1,farJump:5,keys:true,run:{
    toggle,stop:()=>go(0),step,seek:go,setRate,
    dragStart(){resume=playing},
    dragEnd(){if(resume)play();resume=false;leave()},
    setVolume(next){audio.muted=false;audio.volume=next;level()},
    mute(){audio.muted=!audio.muted;if(!audio.muted&&!audio.volume)audio.volume=1;level()}
  }}),{bar,acts}=controls;
  bar.querySelector('.sound-level').insertAdjacentHTML('beforebegin',`<span class="button-plate sound-now"><button data-run="mark" title="Mark this moment (M)" aria-label="Mark this moment">${composerIcon('comment')}</button></span>`);
  acts.mark=()=>{
    if(!canMark())return;
    pause();mark(at);
  };
  controls.volume.onchange=leave;

  function show(){
    controls.show({at,end,isPlaying:playing});
    turn(at,playing);
  }
  function go(next){
    cancelAnimationFrame(request);
    if(playing)audio.pause();
    playing=false;until=null;at=Math.min(end,Math.max(0,next));
    show();
  }
  function tick(){
    at=Math.min(end,audio.currentTime);
    if(until!=null&&at>=until)return go(until);
    if(audio.ended)return go(end);
    show();request=requestAnimationFrame(tick);
  }
  // With an open part, only this part plays.
  function play(){
    audio.src||=URL.createObjectURL(sound.file(sound.data));
    const range=part();
    if(range&&(at<range.from||at>=range.to-.01))at=range.from;
    else if(at>=end-.01)at=0;
    until=range?range.to:null;
    playing=true;audio.currentTime=at;audio.playbackRate=rate;
    show();
    // A quick pause cancels a start. Its late answer must not stop the next one.
    const mine=++start;
    audio.play().then(()=>{if(playing&&mine===start)request=requestAnimationFrame(tick)},()=>{if(playing&&mine===start)go(at)});
  }
  const pause=()=>{if(playing)go(audio.currentTime)};
  function toggle(){if(playing)pause();else play()}
  function setRate(next){rate=audio.playbackRate=next;controls.showRate(next)}
  const faster=side=>setRate(rates[Math.min(rates.length-1,Math.max(0,rates.indexOf(rate)+side))]);
  // A step does not stop the sound.
  function step(by){
    if(!playing)return go(at+by);
    until=null;audio.currentTime=at=Math.min(end,Math.max(0,at+by));show();
  }
  const level=()=>controls.showVolume(audio.muted?0:audio.volume);

  const keys={
    KeyK:toggle,KeyS:acts.stop,KeyM:acts.mark,ArrowLeft:acts.back,ArrowRight:acts.next,Home:()=>go(0),End:()=>go(end),
    Comma:e=>e.shiftKey?faster(-1):step(-.1),Period:e=>e.shiftKey?faster(1):step(.1)
  };
  setRate(1);level();
  return {
    bar,go,pause,show,
    get playing(){return playing},
    get at(){return at},
    keydown(e){
      if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||busy())return;
      if(e.target.closest('.review-thread,.review-list,textarea,[contenteditable],.sound-volume'))return;
      const action=e.code==='Space'?!e.target.closest('button')&&toggle:keys[e.code];
      if(!action)return;
      e.preventDefault();action(e);
    }
  };
};
