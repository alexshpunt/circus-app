function classicActivity(){
  // Activity toggle and divider.
  function toggle() {
    if(document.body.matches('.side-edit'))setDraftLayout('bottom');
    $("main").classList.toggle("noact"); const hidden = $("main").classList.contains("noact");
    drawHistory();
    // No state: only the standalone preview without projects uses the Activity column.
    $("actToggle").innerHTML = ico(hidden ? "history" : "actHide"); $("actToggle").title = require('shortcuts').title('panel',(hidden ? "Show" : "Hide") + " Activity");
    if(compaction)renderProgress(compaction.turn);else followColumns();
  }
  $("actToggle").onclick = toggle;
  $("divider").onpointerdown = e => {
    const side=document.body.matches('.side-edit');
    if(e.target.closest('button')||(!side&&$('main').classList.contains('noact')))return;
    const d=$('divider'),main=$('main');
    const scale=Number(document.body.style.zoom)||1;
    const start=e.clientX;
    const width=document.querySelector('.dockwrap').getBoundingClientRect().width;
    d.classList.add('drag');d.setPointerCapture(e.pointerId);
    d.onpointermove=ev=>{
      if(side){
        const next=Math.max(320,Math.min((width+start-ev.clientX)/scale,main.clientWidth-360));
        main.style.setProperty('--editor-width',next+'px');
      }else{
        const next=(innerWidth-ev.clientX)/scale-20;
        $('activity').style.width=Math.max(280,Math.min(next,main.clientWidth-360-24))+'px';
      }
    };
    d.onlostpointercapture=()=>{d.classList.remove('drag');d.onpointermove=null};
  };
  return toggle;
}
