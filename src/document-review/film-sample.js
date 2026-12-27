// A synthetic screen recording and a GIF. Each frame is drawn from its number, so a step is always exact.
// `starts` has the time of each frame in seconds: the frames of a GIF can have different lengths.
// Both have mistakes that last only a few frames.
const filmInk={green:'#a9d8bb',ink:'#24352c',soft:'#66756c',line:'#d9e2db',ground:'#f6faf7'};
// From 0 to 1 between two moments, slow at both ends.
function eased(time,from,to){
  const t=Math.min(1,Math.max(0,(time-from)/(to-from)));
  return t*t*(3-2*t);
}
function filmText(c,value,x,y,size,{weight=400,color=filmInk.ink,align='left'}={}){
  c.font=`${weight} ${size}px 'Segoe UI',system-ui,sans-serif`;
  c.fillStyle=color;c.textAlign=align;c.textBaseline='alphabetic';c.fillText(value,x,y);
}
function filmBox(c,x,y,width,height,radius,fill,stroke){
  c.beginPath();c.roundRect(x,y,width,height,radius);
  c.fillStyle=fill;c.fill();
  if(stroke){c.lineWidth=2;c.strokeStyle=stroke;c.stroke()}
}

// The billing switch: for three frames the prices are not numbers, then the Studio card jumps for five frames.
// The message at the end is cut.
function sampleVideo(){
  const fps=30,count=120,width=960,height=600;
  function plan(c,x,y,name,price,lines,button,dark){
    filmBox(c,x,y,340,300,20,'#fff',filmInk.line);
    filmText(c,name,x+28,y+48,26,{weight:600});
    filmText(c,price,x+28,y+104,46,{weight:700});
    filmText(c,'per month',x+44+c.measureText(price).width,y+104,18,{color:filmInk.soft});
    lines.forEach((line,i)=>filmText(c,line,x+28,y+146+i*30,19,{color:filmInk.soft}));
    filmBox(c,x+28,y+226,284,50,25,dark?filmInk.ink:filmInk.green);
    filmText(c,button,x+170,y+258,20,{weight:600,color:dark?'#fff':filmInk.ink,align:'center'});
  }
  function paint(c,frame){
    const time=frame/fps,slide=eased(time,1,1.35),yearly=time>=1.15,broken=frame>=35&&frame<38;
    const price=(monthly,annual)=>broken?'$NaN':yearly?annual:monthly;
    filmBox(c,0,0,width,height,0,filmInk.ground);
    filmText(c,'Fieldwork',40,52,22,{weight:600});
    filmText(c,'Find your plan',480,92,42,{weight:700,align:'center'});
    filmBox(c,330,122,300,52,26,'#e6efe9');
    filmBox(c,334+slide*146,126,146,44,22,filmInk.green);
    filmText(c,'Monthly',407,155,19,{weight:600,align:'center'});
    filmText(c,'Yearly',553,155,19,{weight:600,align:'center'});
    plan(c,120,210,'Solo',price('$10','$8'),['1 photographer','20 GB of storage'],'Try Solo',true);
    plan(c,500,frame>=42&&frame<47?232:210,'Studio',price('$25','$20'),['Up to 5 members','200 GB of storage'],time>=2.9?'Starting…':'Try Studio',false);
    const note=eased(time,3.1,3.4);
    if(note){
      c.save();c.beginPath();c.rect(330,520,300,70);c.clip();
      filmBox(c,330,600-note*72,300,56,12,filmInk.ink);
      filmText(c,'14 days free. No card required.',350,635-note*72,20,{color:'#fff'});
      c.restore();
    }
    const [toSwitch,toButton]=[eased(time,.2,.9),eased(time,1.9,2.6)];
    const x=780-toSwitch*220+toButton*130,y=540-toSwitch*386+toButton*312;
    for(const press of [1,2.8]){
      const spread=(time-press)/.35;
      if(spread<0||spread>1)continue;
      c.beginPath();c.arc(x,y,10+spread*26,0,7);c.lineWidth=4;c.strokeStyle=`rgba(43,111,214,${1-spread})`;c.stroke();
    }
    c.beginPath();c.moveTo(x,y);c.lineTo(x,y+30);c.lineTo(x+8,y+23);c.lineTo(x+20,y+22);c.closePath();
    c.fillStyle='#111';c.fill();c.lineWidth=2.5;c.strokeStyle='#fff';c.stroke();
  }
  return {width,height,paint,starts:Array.from({length:count},(_,i)=>i/fps),length:count/fps,loops:false};
}

// A Save button: the ring goes back for one frame, and the tick starts too low.
function sampleGif(){
  const width=480,height=270,delays=[.4,...Array(16).fill(.08),.1,.1,.9];
  const starts=delays.map((_,i)=>delays.slice(0,i).reduce((sum,delay)=>sum+delay,0));
  function paint(c,frame){
    const saving=frame>0&&frame<17,saved=frame>=17;
    filmBox(c,0,0,width,height,0,filmInk.ground);
    filmText(c,'Gallery name',90,74,17,{color:filmInk.soft});
    filmBox(c,90,88,300,46,10,'#fff',filmInk.line);
    filmText(c,'Spring wedding',106,118,19);
    filmBox(c,90,158,300,52,26,saved?filmInk.green:filmInk.ink);
    c.lineWidth=4;c.lineCap='round';
    if(saving){
      const turn=(frame===9?frame-4:frame)*.55;
      c.beginPath();c.arc(196,184,10,turn,turn+4.4);c.strokeStyle='#fff';c.stroke();
    }
    if(saved){
      const y=frame===17?194:184;
      c.beginPath();c.moveTo(187,y);c.lineTo(194,y+7);c.lineTo(206,y-7);c.strokeStyle=filmInk.ink;c.stroke();
    }
    c.lineCap='butt';
    filmText(c,saved?'Saved':saving?'Saving…':'Save',saved||saving?220:240,191,20,{weight:600,color:saved?filmInk.ink:'#fff',align:saved||saving?'left':'center'});
  }
  return {width,height,paint,starts,length:delays.reduce((sum,delay)=>sum+delay),loops:true};
}
