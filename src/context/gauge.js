// The ring in the plate below the composer. It opens the tab Usage. Hover or focus shows the exact reading.
// A long chat counts millions of tokens. The limit is where 999.95k would round to 1000k.
const tokenCount=n=>{
  if(n<1000)return String(n);
  const [size,unit]=n<999950?[1000,'k']:[1e6,'M'];
  return (n/size).toFixed(1).replace('.0','')+unit;
};
const contextGauge=(()=>{
  const group=$('contextUsage');
  group.innerHTML=`<button class="chip" id="contextChip" aria-label="Usage" aria-describedby="contextReading usedLimit" aria-expanded="false">
      <svg class="ring" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
        <circle cx="8" cy="8" r="6.5" opacity=".3"/><circle id="usedArc" cx="8" cy="8" r="6.5" pathLength="100"/>
      </svg><span id="usedValue"></span><span id="usedLimit" hidden></span></button>
    <span class="compact-action"><span class="context-details">
      <button type="button" id="compactNow" aria-describedby="contextReading">${compactIcon}Compact</button>
      <span id="contextReading"></span></span></span>`;
  // Compact stands right above the ring: on a diagonal way the pointer would leave over the next segment.
  const chip=$('contextChip'),button=$('compactNow');
  const dismiss=()=>group.classList.add('dismissed');
  chip.onclick=()=>{
    if(!panels)return;
    panels.toggleUsage();
    dismiss();
  };
  button.onclick=()=>{
    dismiss();
    draftEditor.focus();
    compact();
  };
  group.onmouseenter=chip.onfocus=button.onfocus=()=>group.classList.remove('dismissed');
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||group.hidden||home)return;
    if(group.classList.contains('dismissed')||!group.matches(':hover,:focus-within'))return;
    dismiss();
    // During a run, Escape must still reach the cancellation handler.
    if(button.disabled)return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if(document.activeElement===button)draftEditor.focus();
  },true);

  return function render(){
    // Some agents tell the size of the context only after the first reply.
    group.hidden=!!launch||disconnected||!!real&&!real.usage();
    if(group.hidden)return;
    const report=contextReport(),{percent,limit}=report;
    $('usedArc').setAttribute('stroke-dasharray',percent+' 100');
    $('usedValue').textContent=Math.round(percent)+'%';
    $('contextReading').textContent=percent.toFixed(1)+'%'+(limit?' of '+tokenCount(limit):' used');
    const near=nearLimit(),place=$('usedLimit');
    place.hidden=!near;
    place.className=near?limitClass(near):'';
    place.textContent=near?`· ${near.short} ${Math.round(near.percent)}%`:'';
    button.disabled=!sessionIdle();
    usagePanel.update();
  };
})();
