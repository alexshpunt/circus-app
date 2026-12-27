// Turns a drawing made by hand into a clean line, arrow, box or oval as soon as the pointer is up.
// Only a clear match counts: a small or doubtful drawing stays as it is.
// A line and an arrow have two ends, a box and an oval have two opposite corners.
const shapeNames={line:['line','lines'],arrow:['arrow','arrows'],box:['box','boxes'],oval:['oval','ovals']};

const span=([x,y],[u,v])=>Math.hypot(u-x,v-y);
const pathLength=points=>points.slice(1).reduce((sum,p,i)=>sum+span(points[i],p),0);
// How far a point is from the line a–b: along it, and to its side.
function alongLine(a,b,[x,y]){
  const d=span(a,b)||1,ux=(b[0]-a[0])/d,uy=(b[1]-a[1])/d;
  return [(x-a[0])*ux+(y-a[1])*uy,(y-a[1])*ux-(x-a[0])*uy];
}
function isStraight(points,slack=.05){
  const a=points[0],b=points.at(-1),d=span(a,b);
  return pathLength(points)<d*1.12&&points.every(p=>Math.abs(alongLine(a,b,p)[1])<=Math.max(3,d*slack));
}
// The pointer reports more points where it is slow. Even steps give every part the same weight.
function evenSteps(points,count=160){
  const step=pathLength(points)/count,result=[points[0]];
  let left=step;
  for(let i=1;i<points.length;i++){
    let from=points[i-1],d=span(from,points[i]);
    while(d>=left&&result.length<count){
      from=from.map((n,k)=>n+(points[i][k]-n)*left/d);
      result.push(from);d=span(from,points[i]);left=step;
    }
    left-=d;
  }
  return result;
}

// An almost level or upright line becomes exact.
function straightLine(a,b){
  const [dx,dy]=[Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1])],x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;
  if(dy<dx*.07)return [[a[0],y],[b[0],y]];
  if(dx<dy*.07)return [[x,a[1]],[x,b[1]]];
  return [a,b];
}

// The head of an arrow has an arm on each side of the shaft, and both go back from the tip.
function isHead(tail,tip,points){
  const shaft=span(tail,tip),places=points.map(p=>alongLine(tail,tip,p)),sides=places.map(p=>p[1]);
  const arm=Math.max(4,shaft*.03);
  return Math.max(...sides)>arm&&Math.min(...sides)<-arm&&
    points.every(p=>span(p,tip)<=Math.max(30,shaft*.5))&&places.every(p=>p[0]<shaft+Math.max(6,shaft*.06));
}
function arrowInOneStroke(points){
  // The hand can come back to the tip and go a little too far, so the first visit counts.
  const far=points.map(p=>span(points[0],p)),most=Math.max(...far);
  let at=far.findIndex(d=>d>=most-Math.max(8,most*.06));
  while(far[at+1]>far[at])at++;
  const shaft=points.slice(0,at+1),head=points.slice(at);
  if(head.length<4||far[at]<24||!isStraight(shaft,.08)||!isHead(points[0],points[at],head))return;
  return straightLine(points[0],points[at]);
}
// A line that is already there, and a tick drawn on one of its ends.
function arrowFromTick(points,ends){
  const a=points[0],b=points.at(-1),sides=points.map(p=>Math.abs(alongLine(a,b,p)[1])),at=sides.indexOf(Math.max(...sides));
  const arms=[points.slice(0,at+1),points.slice(at)];
  if(sides[at]<4||arms.some(arm=>arm.length<2||!isStraight(arm,.15)))return;
  for(const [tail,tip] of [ends,[...ends].reverse()]){
    const reach=Math.max(14,span(tail,tip)*.12);
    if(span(points[at],tip)<=reach&&isHead(tail,tip,points))return [tail,tip];
  }
}

function closedShape(points){
  const length=pathLength(points);
  if(span(points[0],points.at(-1))>Math.max(12,length*.12))return;
  const even=evenSteps(points),[xs,ys]=[0,1].map(k=>even.map(p=>p[k]));
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
  const w=right-left,h=bottom-top,small=Math.min(w,h);
  if(small<12)return;
  // Near a corner or not, as a share of the width and height: a flat oval around a word is still an oval.
  const gaps=[[left,top],[right,top],[right,bottom],[left,bottom]].map(([x,y])=>
    Math.min(...even.map(p=>Math.hypot((p[0]-x)/w,(p[1]-y)/h)))*Math.SQRT2);
  const box=gaps.reduce((sum,gap)=>sum+gap,0)/4<.24&&Math.max(...gaps)<.42;
  const outline=box?2*(w+h):Math.PI*Math.hypot(w,h)/Math.SQRT2;
  const miss=box?([x,y])=>Math.min(x-left,right-x,y-top,bottom-y)
    :([x,y])=>Math.abs(Math.hypot((x-left-w/2)/(w/2),(y-top-h/2)/(h/2))-1)*small/2;
  if(length<outline*.8||length>outline*1.35||even.reduce((sum,p)=>sum+miss(p),0)/even.length>small*(box?.16:.07)+1.5)return;
  if(!box)return {shape:'oval',points:[[left,top],[right,bottom]]};
  // The corners by hand are uneven, so each side goes through the middle of its two corners.
  const [a,b,c,d]=[[left,top],[right,top],[right,bottom],[left,bottom]].map(corner=>even.reduce((best,p)=>span(p,corner)<span(best,corner)?p:best));
  return {shape:'box',points:[[(a[0]+d[0])/2,(a[1]+b[1])/2],[(b[0]+c[0])/2,(c[1]+d[1])/2]]};
}

// `size` is the size on the screen, because the hand works there. `lines` are the drawings that an arrow head can join.
// The result has the clean stroke and, for a head, the line that it replaces.
function recognizeShape(stroke,lines,{width,height}){
  if(stroke.points.length<3)return;
  const toScreen=([x,y])=>[x*width,y*height],points=stroke.points.map(toScreen);
  const clean=(shape,places,replaces)=>({replaces,stroke:{...stroke,shape,points:places.map(([x,y])=>[x/width,y/height])}});
  for(const line of [...lines].reverse()){
    if(line.shape!=='line'||line.ink!==stroke.ink)continue;
    const ends=arrowFromTick(points,line.points.map(toScreen));
    if(ends)return clean('arrow',ends,line);
  }
  const [xs,ys]=[0,1].map(k=>points.map(p=>p[k]));
  if(Math.hypot(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))<24)return;
  if(isStraight(points)){
    const ends=straightLine(points[0],points.at(-1));
    // Nothing visible changes, so Undo needs no step of its own.
    return {...clean('line',ends),same:points.every(p=>Math.abs(alongLine(...ends,p)[1])<1.5)};
  }
  const arrow=arrowInOneStroke(points);
  if(arrow)return clean('arrow',arrow);
  const closed=closedShape(points);
  if(closed)return clean(closed.shape,closed.points);
}

function shapePath({shape,points},{width,height},unit){
  const [[ax,ay],[bx,by]]=points.map(([x,y])=>[x*width,y*height]),at=(...n)=>n.map(v=>v.toFixed(1)).join(' ');
  if(shape==='box')return `M${at(ax,ay)}L${at(bx,ay)}L${at(bx,by)}L${at(ax,by)}Z`;
  if(shape==='oval'){
    const arc=`A${at((bx-ax)/2,(by-ay)/2)} 0 1 1 `,y=(ay+by)/2;
    return `M${at(ax,y)}${arc}${at(bx,y)}${arc}${at(ax,y)}Z`;
  }
  const line=`M${at(ax,ay)}L${at(bx,by)}`;
  if(shape!=='arrow')return line;
  const angle=Math.atan2(by-ay,bx-ax),arm=Math.min(unit*5.5,Math.hypot(bx-ax,by-ay)*.45);
  const [one,two]=[-.55,.55].map(turn=>at(bx-arm*Math.cos(angle+turn),by-arm*Math.sin(angle+turn)));
  return `${line}M${one}L${at(bx,by)}L${two}`;
}

// Shift: a square, a circle, or an arrow at a step of 45 degrees. The size is the size on the screen.
function evenShape(shape,[x,y],[u,v],{width,height}){
  const dx=(u-x)*width,dy=(v-y)*height;
  if(shape!=='arrow'){
    const side=Math.min(Math.abs(dx),Math.abs(dy));
    return [x+Math.sign(dx)*side/width,y+Math.sign(dy)*side/height];
  }
  const angle=Math.round(Math.atan2(dy,dx)/(Math.PI/4))*Math.PI/4,length=dx*Math.cos(angle)+dy*Math.sin(angle);
  return [x+length*Math.cos(angle)/width,y+length*Math.sin(angle)/height];
}
function strokeBounds({points}){
  const [xs,ys]=[0,1].map(k=>points.map(p=>p[k]));
  return [[Math.min(...xs),Math.min(...ys)],[Math.max(...xs),Math.max(...ys)]];
}
// The number of a comment is on the drawing: at the tail of an arrow, else on the right.
function strokePin({shape,points}){
  const [[left,top],[right,bottom]]=strokeBounds({points}),far=Math.SQRT1_2/2;
  if(shape==='arrow')return points[0];
  if(shape==='box')return [right,top];
  if(shape==='oval')return [(left+right)/2+(right-left)*far,(top+bottom)/2-(bottom-top)*far];
  return points.reduce((best,p)=>p[0]>best[0]?p:best);
}
// "Oval, x 10–210, y 158–222" or "Arrow, x 84, y 722 → x 231, y 661", in pixels of the picture.
function describePlace(stroke,{width,height}){
  const pixels=([x,y])=>[Math.round(x*width),Math.round(y*height)],name=stroke.shape||'drawing',title=name[0].toUpperCase()+name.slice(1);
  if(['line','arrow'].includes(stroke.shape))return title+', '+stroke.points.map(pixels).map(([x,y])=>`x ${x}, y ${y}`).join(' → ');
  const [[left,top],[right,bottom]]=strokeBounds(stroke).map(pixels);
  return `${title}, x ${left}–${right}, y ${top}–${bottom}`;
}

// What the draft and the message say about the drawings without a comment: "2 lines, 1 arrow".
function describeStrokes(strokes){
  return Object.entries(shapeNames).map(([shape,[one,many]])=>{
    const count=strokes.filter(stroke=>(stroke.shape||'line')===shape).length;
    return count&&count+' '+(count===1?one:many);
  }).filter(Boolean).join(', ');
}
