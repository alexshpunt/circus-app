// The controls of everything that sounds: the sounds in Files and the voice at the top of a chat. The time line stands over one row
// of buttons, as in the player of a film (document-review/player.js). Who owns the sound plays it and calls show().
const styles=`
/* The middle of the thumb is under the same time of the wave. So the slider is wider than its rail by a thumb. */
.sound-bar .film-track::before{content:'';position:absolute;inset:11px 0;border-radius:3px;box-shadow:var(--sunken-edge);
  background:linear-gradient(90deg,color-mix(in srgb,var(--chat-accent,var(--main-tone)) 70%,transparent) var(--done),transparent 0),var(--sunken-fill)}
.sound-bar .film-track .slider{width:calc(100% + 16px);margin-inline:-8px}
.sound-bar .film-track .slider::-webkit-slider-runnable-track{background:none;box-shadow:none}
.sound-bar .film-track .slider:disabled{cursor:default}
.sound-bar .film-track .slider:disabled::-webkit-slider-thumb{visibility:hidden}
.sound-level{margin-left:auto}
.film-bar.sound-bar .button-plate:last-child{margin-left:4px}
.sound-bar .sound-volume{width:70px;margin-left:6px}
.sound-bar .sound-level button{min-width:28px;padding:0}
@container (max-width:460px){
  :is(.sound-level,.sound-volume){order:2}
  .sound-bar .sound-volume{flex:1 1 40px;min-width:0;max-width:70px}
  .film-bar.sound-bar .button-plate:last-child{margin-left:auto}
}
`;

module.exports=({textIcon,Pop})=>{
  const style=document.createElement('style');
  style.textContent=styles;document.head.append(style);

  /**
   * time(seconds): how a time looks. rates: the speeds in the menu. jump, farJump: the seconds of Back and Forward, and with Shift.
   * keys: whether the owner listens to the keys that the titles name. run: {toggle(), stop(), step(seconds), seek(seconds),
   * setRate(rate), setVolume(volume), mute()}, and for a drag on the time line dragStart() and dragEnd().
   */
  return function createSoundControls({time,rates,jump,farJump,keys,run}){
    const bar=document.createElement('div');
    bar.className='film-bar sound-bar';
    const named=(text,key)=>keys?`${text} (${key})`:text;
    const button=(act,icon,label,cell='')=>`<button type="button" class="${cell}" data-run="${act}" title="${label}" aria-label="${label}">${textIcon(icon)}</button>`;
    const far=`Shift: ${farJump} seconds`,seconds=`${jump} second${jump===1?'':'s'}`;
    bar.innerHTML=`<div class="film-track"><input class="slider" type="range" min="0" step="0.01" value="0" aria-label="Time"></div>
    <div class="review-bar">
      <span class="button-plate" role="group" aria-label="Playback">
      ${button('back','frame-back',`${named(`Back ${seconds}`,'←')}. ${far}`)}
      ${button('toggle','play',named('Play','Space'),'main-cell')}
      ${button('next','frame-next',`${named(`Forward ${seconds}`,'→')}. ${far}`)}
      ${button('stop','stop',named('Stop and go to the start','S'))}
      </span>
      <span class="film-time"><b></b> / <span></span></span>
      <span class="button-plate sound-level">${button('mute','volume','Mute')}</span>
      <input class="slider sound-volume" type="range" min="0" max="1" step="0.05" value="1" aria-label="Volume" title="Volume">
      <span class="button-plate"><button type="button" class="film-rate" aria-haspopup="menu" title="${named('Speed','Shift+, and Shift+.')}"><span></span></button></span>
    </div>`;
    const find=s=>bar.querySelector(s);
    const slider=find('.film-track input'),volume=find('.sound-volume'),toggler=find('[data-run=toggle]'),mute=find('[data-run=mute]'),rateButton=find('.film-rate');
    const timeText=find('b'),endText=find('.film-time>span'),moves=['back','next','stop'].map(act=>find(`[data-run=${act}]`));
    let rate;

    function label(el,icon,text){
      if(el.title===text)return;
      el.title=text;el.setAttribute('aria-label',text);el.innerHTML=textIcon(icon);
    }
    /** end: missing while nobody knows the length. Then the sound only plays and pauses. */
    function show({at,end,isPlaying}){
      const isKnown=end!==undefined;
      slider.disabled=!isKnown;
      for(const one of moves)one.disabled=!isKnown;
      slider.max=isKnown?end:1;slider.value=isKnown?at:0;
      slider.parentElement.style.setProperty('--done',(isKnown?at/end*100:0)+'%');
      slider.setAttribute('aria-valuetext',time(at));
      timeText.textContent=time(at);
      endText.textContent=isKnown?time(end):'…';
      endText.title=isKnown?'':'The rest of the sound is not there yet';
      label(toggler,isPlaying?'pause':'play',named(isPlaying?'Pause':'Play','Space'));
    }
    function showRate(next){rate=next;rateButton.firstElementChild.textContent=next+'×'}
    /** level: 0 for a muted sound. */
    function showVolume(level){
      volume.value=level;volume.style.setProperty('--at',`calc(8px + (100% - 16px)*${level})`);
      label(mute,level?'volume':'muted',level?'Mute':'Unmute');
    }
    const acts={
      back:e=>run.step(e.shiftKey?-farJump:-jump),next:e=>run.step(e.shiftKey?farJump:jump),
      toggle:()=>run.toggle(),stop:()=>run.stop(),mute:()=>run.mute()
    };
    // The field of an open comment keeps the caret.
    bar.onmousedown=e=>{if(e.target.closest('button'))e.preventDefault()};
    bar.onclick=e=>{
      const target=e.target.closest('button');
      if(!target)return;
      if(target!==rateButton)return acts[target.dataset.run]?.(e);
      if(Pop.anchor===rateButton)return Pop.close();
      Pop.open({anchor:rateButton,width:112,align:'right',items:rates.map(value=>({name:value+'×',current:value===rate,check:value===rate,value})),onPick:({value})=>run.setRate(value)});
    };
    slider.onpointerdown=()=>run.dragStart?.();
    slider.oninput=()=>run.seek(+slider.value);
    slider.onchange=()=>run.dragEnd?.();
    volume.oninput=()=>run.setVolume(+volume.value);
    return {bar,slider,volume,acts,show,showRate,showVolume};
  };
};
