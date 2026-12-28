// The player of a sound. It looks and works as the player of a film (player.js), but its place is a time, not a frame.
// The audio element of the browser plays the file, so a slower speed keeps the pitch.
const rates=[.25,.5,.75,1,1.5,2];

module.exports=({textIcon,composerIcon,Pop,time})=>function soundPlayer(sound,{turn,busy,leave,mark,canMark,part}){
  const audio=new Audio(),end=sound.length;
  const bar=document.createElement('div');
  bar.className='film-bar sound-bar';
  const button=(run,icon,label,cell='')=>`<button class="${cell}" data-run="${run}" title="${label}" aria-label="${label}">${textIcon(icon)}</button>`;
  bar.innerHTML=`<div class="film-track"><input class="slider" type="range" min="0" max="${end}" step="0.01" value="0" aria-label="Time"></div>
    <div class="review-bar">
      <span class="button-plate" role="group" aria-label="Playback">
      ${button('back','frame-back','Back 1 second (←). Shift: 5 seconds')}
      ${button('toggle','play','Play (Space)','main-cell')}
      ${button('next','frame-next','Forward 1 second (→). Shift: 5 seconds')}
      ${button('stop','stop','Stop and go to the start (S)')}
      </span>
      <span class="film-time"><b></b> / ${time(end)}</span>
      <span class="button-plate sound-now"><button data-run="mark" title="Mark this moment (M)" aria-label="Mark this moment">${composerIcon('comment')}</button></span>
      <span class="button-plate sound-level">${button('mute','volume','Mute')}</span>
      <input class="slider sound-volume" type="range" min="0" max="1" step="0.05" value="1" aria-label="Volume" title="Volume">
      <span class="button-plate"><button class="film-rate" aria-haspopup="menu" title="Speed (Shift+, and Shift+.)"><span></span></button></span>
    </div>`;
  const find=s=>bar.querySelector(s);
  const slider=find('.film-track input'),volume=find('.sound-volume'),toggler=find('[data-run=toggle]'),mute=find('[data-run=mute]'),rateButton=find('.film-rate');
  const timeText=find('b');
  let at=0,playing=false,until=null,request,rate=1,start=0;

  function label(el,icon,text){
    if(el.title===text)return;
    el.title=text;el.setAttribute('aria-label',text);el.innerHTML=textIcon(icon);
  }
  function show(){
    slider.value=at;slider.parentElement.style.setProperty('--done',at/end*100+'%');
    slider.setAttribute('aria-valuetext',time(at));
    timeText.textContent=time(at);
    label(toggler,playing?'pause':'play',playing?'Pause (Space)':'Play (Space)');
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
  const toggle=()=>playing?pause():play();
  function setRate(next){rate=audio.playbackRate=next;rateButton.firstElementChild.textContent=next+'×'}
  const faster=side=>setRate(rates[Math.min(rates.length-1,Math.max(0,rates.indexOf(rate)+side))]);
  // A step does not stop the sound.
  function step(by){
    if(!playing)return go(at+by);
    until=null;audio.currentTime=at=Math.min(end,Math.max(0,at+by));show();
  }
  function level(){
    const silent=audio.muted||!audio.volume;
    volume.value=silent?0:audio.volume;volume.style.setProperty('--at',`calc(8px + (100% - 16px)*${volume.value})`);
    label(mute,silent?'muted':'volume',silent?'Unmute':'Mute');
  }
  const run={
    back:e=>step(e.shiftKey?-5:-1),next:e=>step(e.shiftKey?5:1),toggle,stop:()=>go(0),
    mark(){
      if(!canMark())return;
      pause();mark(at);
    },
    mute(){audio.muted=!audio.muted;if(!audio.muted&&!audio.volume)audio.volume=1;level()}
  };
  // The field of an open comment keeps the caret.
  bar.onmousedown=e=>{if(e.target.closest('button'))e.preventDefault()};
  bar.onclick=e=>{
    const target=e.target.closest('button');
    if(!target)return;
    if(target!==rateButton)return run[target.dataset.run](e);
    if(Pop.anchor===rateButton)return Pop.close();
    Pop.open({anchor:rateButton,width:112,align:'right',items:rates.map(value=>({name:value+'×',current:value===rate,check:value===rate,value})),onPick:({value})=>setRate(value)});
  };
  let resume=false;
  slider.onpointerdown=()=>{resume=playing};
  slider.oninput=()=>go(+slider.value);
  slider.onchange=()=>{if(resume)play();resume=false;leave()};
  volume.oninput=()=>{audio.muted=false;audio.volume=+volume.value;level()};
  volume.onchange=leave;

  const keys={
    KeyK:toggle,KeyS:run.stop,KeyM:run.mark,ArrowLeft:run.back,ArrowRight:run.next,Home:()=>go(0),End:()=>go(end),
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
