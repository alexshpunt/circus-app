// The reasoning level on a scale. It stays open, so that the user can try levels. The ring marks the
// default of the model, and the name of a level shows when the pointer is over its stop.
function levelPicker({levels,normal,level,set}){
  const last=Math.max(1,levels.length-1),place=i=>`calc(12px + (100% - 24px) * ${i/last})`;
  let track,knob,now,hint,saved=level;
  // Without a level the scale starts in the middle.
  level??=levels[Math.floor(last/2)];
  function draw(over){
    const i=levels.indexOf(level);
    knob.style.left=place(i);
    now.textContent=level;
    hint.textContent=over&&over!==level?over+(over===normal?' · default':''):level===normal?'default':'';
    track.setAttribute('aria-valuenow',i);
    track.setAttribute('aria-valuetext',level);
  }
  function commit(){if(level!==saved)set(saved=level);draw()}
  return {
    className:'levels',width:244,
    focus:()=>track.focus({preventScroll:true}),
    mount(el){
      el.innerHTML=`<div class="now"><b></b><span></span></div>
        <div class="track" role="slider" tabindex="0" aria-label="Reasoning level" aria-valuemin="0" aria-valuemax="${levels.length-1}">
          ${levels.map((name,i)=>`<i${name===normal?' class="default"':''} style="left:${place(i)}"></i>`).join('')}<span class="knob"></span></div>
        <div class="ends"><span>Faster</span><span>Deeper</span></div>`;
      [track,knob,now,hint]=['.track','.knob','.now b','.now span'].map(name=>el.querySelector(name));
      const under=event=>{
        const box=track.getBoundingClientRect(),inset=box.height/2;
        const i=Math.round((event.clientX-box.left-inset)/(box.width-2*inset)*last);
        return levels[Math.max(0,Math.min(levels.length-1,i))];
      };
      let dragging=false;
      track.onpointerdown=event=>{
        if(event.button)return;
        dragging=true;track.setPointerCapture(event.pointerId);level=under(event);draw();
      };
      track.onpointermove=event=>{if(dragging)level=under(event);draw(under(event))};
      track.onpointerup=track.onpointercancel=()=>{if(dragging){dragging=false;commit()}};
      track.onpointerleave=()=>{if(!dragging)draw()};
      draw();
    },
    key(event){
      const step={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1}[event.key],i=levels.indexOf(level);
      if(event.key==='Enter')Pop.close();
      else if(event.key==='Home'||event.key==='End'||step){
        level=levels[event.key==='Home'?0:event.key==='End'?levels.length-1:Math.max(0,Math.min(levels.length-1,i+step))];
        commit();
      }else return false;
      return true;
    },
  };
}
