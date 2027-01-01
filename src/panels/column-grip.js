// The width is that of the column to the right of the separator, in CSS pixels.
module.exports = function columnGrip(grip,{resize,reset,zoom}) {
  grip.ondblclick=reset;
  grip.onkeydown=e=>{
    const width=Number(grip.getAttribute('aria-valuenow'));
    const max=Number(grip.getAttribute('aria-valuemax'));
    const next={ArrowRight:width-16,ArrowLeft:width+16,Home:max,End:Number(grip.getAttribute('aria-valuemin')),Enter:undefined};
    if(!Object.hasOwn(next,e.key))return;
    e.preventDefault();
    e.key==='Enter'?reset():resize(next[e.key]);
  };
  grip.onpointerdown=e=>{
    if(e.button!==0)return;
    const start=e.clientX;
    const width=Number(grip.getAttribute('aria-valuenow'));
    let moved=false;
    grip.setPointerCapture(e.pointerId);
    grip.classList.add('drag');
    grip.onpointermove=ev=>{
      // A press alone sets no width.
      moved||=ev.clientX!==start;
      if(moved)resize(width+(start-ev.clientX)/zoom());
    };
    grip.onlostpointercapture=()=>{grip.classList.remove('drag');grip.onpointermove=null};
  };
};
