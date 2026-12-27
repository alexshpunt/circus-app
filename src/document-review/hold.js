// One press on a mark: a click if it stays in place, else a drag. Escape or a lost pointer cancels it.
module.exports=function hold(e,el,{move,drop,click,cancel,busy}){
  let dragging=false;
  busy?.(true);el.setPointerCapture(e.pointerId);
  const stop=()=>{busy?.(false);el.onpointermove=el.onpointerup=el.onlostpointercapture=null;document.removeEventListener('keydown',escape,true)};
  const escape=event=>{if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();stop();cancel()}};
  document.addEventListener('keydown',escape,true);
  el.onpointermove=event=>{
    dragging||=Math.hypot(event.clientX-e.clientX,event.clientY-e.clientY)>4;
    if(dragging)move(event);
  };
  el.onpointerup=event=>{stop();dragging?drop(event):click(event)};
  el.onlostpointercapture=()=>{stop();cancel()};
};
