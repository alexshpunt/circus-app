// The player directly under the frame of a video or a GIF. A frame that stands still is a picture for drawing (picture.js).
// All that chooses a frame also pauses. The player uses real time, not the clock of the simulation.
const filmRates=[.1,.25,.5,1,2];
const filmTime=(seconds,digits=2)=>Math.floor(seconds/60)+':'+(seconds%60).toFixed(digits).padStart(3+digits,'0');
// What the agent needs to find the frame in the file.
const filmStamp=(film,moment)=>`${filmTime(film.starts[moment],3)}, frame ${moment+1} of ${film.starts.length}`;

function filmPlayer(film,{turn,busy,leave}){
  const {starts}=film,end=starts.length-1;
  const bar=document.createElement('div');
  bar.className='film-bar';
  const button=(run,icon,label,cell='')=>`<button class="${cell}" data-run="${run}" title="${label}" aria-label="${label}">${textIcon(icon)}</button>`;
  bar.innerHTML=`<div class="film-track"><input class="slider" type="range" min="0" max="${end}" step="1" value="0" aria-label="Frame"><div class="film-marks"></div></div>
    <div class="review-bar">
      <span class="button-plate" role="group" aria-label="Playback">
      ${button('back','frame-back','Previous frame (←). Shift: 10 frames')}
      ${button('toggle','play','Play (Space)','main-cell')}
      ${button('next','frame-next','Next frame (→). Shift: 10 frames')}
      ${button('stop','stop','Stop and go to the start (S)')}
      </span>
      <span class="film-time"><b></b> / ${filmTime(film.length)}</span>
      <span class="film-frame" title="Frame"><b></b> / ${end+1}</span>
      <span class="button-plate"><button class="film-rate" aria-haspopup="menu" title="Speed (Shift+, and Shift+.)"><span></span></button></span>
    </div>`;
  const find=s=>bar.querySelector(s);
  const slider=find('input'),marks=find('.film-marks'),toggler=find('[data-run=toggle]'),rateButton=find('.film-rate');
  const [timeText,frameText]=bar.querySelectorAll('b');
  frameText.style.minWidth=String(end+1).length+'ch';
  let moment=0,playing=false,rate=1,time=0,stamp,request,marked=[],drawn;

  const along=at=>`calc(8px + (100% - 16px)*${end?at/end:0})`;
  function show(){
    slider.value=moment;
    slider.style.setProperty('--at',along(moment));
    slider.setAttribute('aria-valuetext',filmStamp(film,moment));
    timeText.textContent=filmTime(starts[moment]);
    frameText.textContent=moment+1;
    if(toggler.dataset.playing!==String(playing)){
      toggler.dataset.playing=playing;
      toggler.innerHTML=textIcon(playing?'pause':'play');
      toggler.title=playing?'Pause (Space)':'Play (Space)';
      toggler.setAttribute('aria-label',toggler.title);
    }
    turn(moment,playing);
  }
  function go(next){
    cancelAnimationFrame(request);
    if(playing)film.clock?.pause();
    playing=false;moment=Math.min(end,Math.max(0,next));
    show();
  }
  function tick(now){
    // A window in the background gets no frames. Then the film waits.
    time=film.clock?film.clock.time():time+Math.min(.25,Math.max(0,now-stamp)/1000)*rate;stamp=now;
    if(time>=film.length){
      if(!film.loops)return go(end);
      time%=film.length;
    }
    const next=starts.findLastIndex(start=>start<=time+1e-6);
    if(next!==moment&&next>=0){moment=next;show()}
    request=requestAnimationFrame(tick);
  }
  function play(){
    if(moment===end)moment=0;
    playing=true;time=starts[moment];stamp=performance.now();
    // A film without its start, such as one that the browser refuses, stands still again.
    film.clock?.play(time,rate).catch(()=>{if(playing)go(moment)});
    show();
    request=requestAnimationFrame(tick);
  }
  const pause=()=>{if(playing)go(moment)};
  const toggle=()=>playing?pause():play();
  function setRate(next){rate=next;if(playing&&film.clock)film.clock.rate(next);rateButton.firstElementChild.textContent=next+'×'}
  // The next frame with a comment or a drawing on this side.
  function jump(side){
    const next=side<0?marked.findLast(mark=>mark.moment<moment):marked.find(mark=>mark.moment>moment);
    if(next)go(next.moment);
  }
  const faster=side=>setRate(filmRates[Math.min(filmRates.length-1,Math.max(0,filmRates.indexOf(rate)+side))]);
  const run={
    back:e=>go(moment-(e.shiftKey?10:1)),next:e=>go(moment+(e.shiftKey?10:1)),
    toggle,stop:()=>go(0)
  };
  bar.onclick=e=>{
    const target=e.target.closest('button');
    if(!target)return;
    if(target===rateButton){
      if(Pop.anchor===rateButton)return Pop.close();
      return Pop.open({anchor:rateButton,width:112,align:'right',items:filmRates.map(value=>({name:value+'×',current:value===rate,check:value===rate,value})),onPick:({value})=>setRate(value)});
    }
    if(target.dataset.moment)go(+target.dataset.moment);
    else run[target.dataset.run](e);
    // The mouse leaves the keys to the film. The keyboard keeps its place.
    if(e.detail)leave();
  };
  // A drag on the slider shows each frame on its way. After it a playing film goes on.
  let resume=false;
  slider.onpointerdown=()=>{resume=playing};
  slider.oninput=()=>go(+slider.value);
  slider.onchange=()=>{if(resume)play();resume=false;leave()};

  // Codes, not letters: the keys work in any keyboard layout.
  const keys={
    KeyK:toggle,KeyS:run.stop,ArrowLeft:run.back,ArrowRight:run.next,
    Comma:e=>e.shiftKey?faster(-1):go(moment-1),Period:e=>e.shiftKey?faster(1):go(moment+1),
    BracketLeft:()=>jump(-1),BracketRight:()=>jump(1),Home:()=>go(0),End:()=>go(end)
  };
  setRate(1);
  return {
    bar,go,pause,
    get playing(){return playing},
    keydown(e){
      if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||busy())return;
      if(e.target.closest('.review-thread,.line-menu,.review-list,textarea,[contenteditable]'))return;
      const action=e.code==='Space'?!e.target.closest('button')&&toggle:keys[e.code];
      if(!action)return;
      e.preventDefault();action(e);
    },
    // The frames with comments or drawings: [{moment, count, sent}] in the order of time.
    mark(next){
      marked=next;
      const key=JSON.stringify(next);
      if(key===drawn)return;
      drawn=key;
      marks.innerHTML=next.map(({moment:at,count,sent})=>{
        const label=`${filmTime(starts[at])}, frame ${at+1}: ${count} annotation${count>1?'s':''} ([ and ])`;
        return `<button data-moment="${at}" class="${sent?'sent':''}" style="left:${along(at)}" title="${label}" aria-label="${label}"></button>`;
      }).join('');
    }
  };
}
