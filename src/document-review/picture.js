// A picture in the side panel. A click adds a comment, a drag draws by hand or with the shape chosen in the bar.
// Comments use the same menu, popup, list and draft as the notes in documents.
// A drawing can have its own comment. The drawings without one are one annotation.
// Points are fractions of the width and height, so they stay in place at any size.
// In a video or a GIF each annotation belongs to one frame, its `moment`. A picture has only the moment 0.
// A clear shape becomes clean when the pointer is up (shapes.js). Undo returns the drawing made by hand.
const inks={red:'#e03131',yellow:'#f2b705',green:'#2b9a48',blue:'#2b6fd6'};
// Another color is its own value, such as #8a3ffc.
const inkColor=ink=>inks[ink]||ink;
const lineWidths={thin:.55,medium:1,thick:1.9};
// Dash and gap as multiples of the thickness. The ends are round, so they take one thickness of the gap.
const lineDashes={solid:[],dashed:[3,3],dotted:[.01,2.2]};
const pictureMoves={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};

function pictureLine(points,{width,height}){
  const at=([x,y])=>(x*width).toFixed(1)+' '+(y*height).toFixed(1);
  const middle=([x,y],[u,v])=>[(x+u)/2,(y+v)/2];
  if(points.length<3)return 'M'+points.map(at).join('L');
  return 'M'+at(points[0])+points.slice(1,-1).map((point,i)=>'Q'+at(point)+' '+at(middle(point,points[i+2]))).join('')+'L'+at(points.at(-1));
}
// At the right edge the comment is on the left of its point.
const pinFlips=x=>x>.93;
const pictureLineWidth=({width,height})=>Math.max(width,height)/210;
const strokeWidth=({width},size)=>pictureLineWidth(size)*(lineWidths[width]||1);
// A film shows its frames on a canvas.
const pictureSize=photo=>({width:(photo.naturalWidth??photo.width)||1,height:(photo.naturalHeight??photo.height)||1});
const strokePath=(stroke,size)=>stroke.shape?shapePath(stroke,size,strokeWidth(stroke,size)):pictureLine(stroke.points,size);
// The head of an arrow is always solid. Else it falls apart.
function strokeParts(stroke,size){
  const d=strokePath(stroke,size),dash=(lineDashes[stroke.dash]||[]).map(n=>n*strokeWidth(stroke,size)),head=stroke.shape==='arrow'?d.indexOf('M',1):-1;
  return head<0||!dash.length?[{d,dash}]:[{d:d.slice(0,head),dash},{d:d.slice(head),dash:[]}];
}

// The picture grows to the sides where a drawing goes over its edge. In pixels: [[left,top],[right,bottom]].
function grownPicture(size,strokes){
  const full=[size.width,size.height],[from,to]=[[0,0],[...full]];
  for(const stroke of strokes){
    const [low,high]=strokeBounds(stroke),room=strokeWidth(stroke,size)*(stroke.shape==='arrow'?3.5:1.5);
    for(const i of [0,1]){
      if(low[i]<0)from[i]=Math.min(from[i],Math.floor(low[i]*full[i]-room));
      if(high[i]>1)to[i]=Math.max(to[i],Math.ceil(high[i]*full[i]+room));
    }
  }
  return [from,to];
}

// The agent gets the picture with the lines and the numbers on it.
function markedPicture(photo,marks){
  const size=pictureSize(photo),canvas=document.createElement('canvas');
  const [[edgeX,edgeY],[right,bottom]]=grownPicture(size,marks.flatMap(({anchor})=>anchor.strokes||[]));
  Object.assign(canvas,{width:right-edgeX,height:bottom-edgeY});
  const c=canvas.getContext('2d'),unit=Math.max(3.4,pictureLineWidth(size)); // The number stays readable on a small GIF.
  if(canvas.width>size.width||canvas.height>size.height){c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height)}
  c.translate(-edgeX,-edgeY);
  c.drawImage(photo,0,0,size.width,size.height);
  c.lineCap=c.lineJoin='round';
  for(const {anchor:{strokes=[]}} of marks)for(const stroke of strokes){
    c.lineWidth=strokeWidth(stroke,size);c.strokeStyle=inkColor(stroke.ink);
    for(const {d,dash} of strokeParts(stroke,size)){c.setLineDash(dash);c.stroke(new Path2D(d))}
  }
  c.setLineDash([]);c.textAlign='center';c.textBaseline='middle';c.font=`600 ${unit*3.6}px 'Segoe UI',sans-serif`;
  for(const {anchor:{number,x,y}} of marks){
    if(!number)continue;
    const side=unit*6.6,left=x*size.width-(pinFlips(x)?side:0),top=Math.max(edgeY,y*size.height-side);
    c.beginPath();c.roundRect(left,top,side,side,[side/2,side/2,...(pinFlips(x)?[0,side/2]:[side/2,0])]);
    c.fillStyle=inks.blue;c.fill();c.lineWidth=unit*.6;c.strokeStyle='#fff';c.stroke();
    c.fillStyle='#fff';c.fillText(number,left+side/2,top+side/2);
  }
  return canvas.toDataURL('image/png');
}

function reviewPicture(doc,{annotations,show,close,refresh,place,isActive,dismissed,tools,documents,isOn}){
  const {page,film}=doc,{isPhone}=require('phone/index'),{uses,fixed,onlyQuoted}=require('document-review/mark-uses');
  page.classList.add('picture-page');
  const hint=isPhone?'Tap a place to comment. Choose a tool to draw.':
    // No state: the states of a picture in the files have it, and not those of a phone.
    'Click a place or a drawing to comment. Drag to draw.';
  page.innerHTML=`<div class="picture-frame"><div class="grown" hidden></div>${film?'<canvas role="img"></canvas>':'<img alt="" draggable="false">'}<svg aria-hidden="true"></svg>
    <button class="remove-line cross-button" title="Delete line (Delete)" aria-label="Delete line" hidden>${composerIcon('close')}</button></div>
    <p class="picture-hint comment-hint">${hint}</p>`;
  const frame=page.firstChild,photo=frame.querySelector('img,canvas'),svg=frame.querySelector('svg'),remove=frame.querySelector('.remove-line'),grown=frame.querySelector('.grown');
  if(film){Object.assign(photo,{width:film.width,height:film.height});photo.setAttribute('aria-label',doc.name)}
  else{photo.src=doc.picture;photo.alt=doc.name}
  let moment=0,pressing=false,letGo;
  const player=film&&filmPlayer(film,{turn,busy:()=>pressing,leave:()=>page.focus({preventScroll:true})});
  if(film)frame.after(player.bar);
  // The pictures of one view share the tool and the look of the line (built-in Annotations, drawing.js).
  // On a phone one finger moves the picture, and it draws only with a chosen tool.
  const canRest=isPhone&&!doc.pen;
  const pen=doc.pen||{look:{ink:'red',width:'medium',dash:'solid'},tool:canRest?'':'pen'};
  let chosen=null,preview=null;
  const toolKeys=Object.fromEntries(Object.entries(pictureShapes).map(([name,[,key]])=>['Key'+key,name]));
  // One history for the file. Each entry is the state of one frame, and `last` has the present state of each frame.
  const back=[],forward=[],last=new Map();
  let sent=0,quiet=false,joined=false,lastPick;
  // Comments in the draft or sent that took their drawing out of the common annotation.
  const owners=new Set();
  const size=()=>doc.size||pictureSize(photo);
  const own=()=>annotations.filter(a=>a.doc===doc);
  const notes=()=>own().filter(a=>a.moment===moment);
  const label=text=>film?filmStamp(film,moment)+' · '+text:text;
  const source=()=>(doc.label||doc.name)+(film?' · '+filmTime(film.starts[moment]):'');
  const numbered=()=>annotations.filter(a=>a.doc===doc||doc.host&&a.doc.host===doc.host);
  const pins=()=>notes().filter(a=>a.pin);
  // Drawings that the user already sent stay on the picture and cannot change.
  const drawing=()=>notes().find(a=>a.strokes&&!a.mark.sent);
  const plain=()=>drawing()?.strokes||[];
  const lines=()=>[...new Set([...plain(),...pins().filter(a=>a.stroke&&(a.mark||a.quoted)&&!a.mark?.sent).map(a=>a.stroke)])];
  // A drawing that is only quoted does not change: the message has its place and its picture.
  const free=stroke=>!pins().some(a=>a.stroke===stroke&&fixed(a));

  // Shows how the picture grows. All of it stays in view when the panel changes its width.
  function grow(){
    if(doc.shot)return;
    const {width,height}=size(),drawn=list=>list.flatMap(a=>a.strokes||a.stroke||[]),strokes=[...drawn(notes()),...(preview?[preview]:[])];
    const [[left,top],[right,bottom]]=grownPicture({width,height},strokes);
    grown.hidden=right-left===width&&bottom-top===height;
    Object.assign(grown.style,{left:left/width*100+'%',top:top/height*100+'%',width:(right-left)/width*100+'%',height:(bottom-top)/height*100+'%'});
    // The room is for the drawings of all frames. So a film does not move from frame to frame.
    const [low,high]=strokeBounds({points:[[0,0],[1,1],...[...strokes,...drawn(own())].flatMap(stroke=>stroke.points)]});
    frame.style.setProperty('--over',Math.max(-low[0],high[0]-1));
    page.style.paddingTop=Math.max(28,8-low[1]*photo.clientHeight)+'px';
    // The player is as wide as the frame, but has room for its times. It is below all that is drawn.
    if(player)Object.assign(player.bar.style,{width:Math.max(360,photo.clientWidth)+'px',marginTop:Math.max(6,(high[1]-1)*photo.clientHeight+8)+'px'});
  }
  function paint(){
    grow();
    const {width,height}=size(),live=lines(),shown=pins();
    svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
    if(!live.includes(chosen))chosen=null;
    const line=(stroke,i=-1)=>{
      const d=strokePath(stroke,{width,height});
      return (stroke===chosen||shown.some(a=>a.stroke===stroke&&isActive(a.target))?`<path class="halo" d="${d}"/>`:'')+strokeParts(stroke,{width,height}).map(part=>`<path d="${part.d}" stroke="${inkColor(stroke.ink)}" stroke-width="${strokeWidth(stroke,{width,height})}" stroke-dasharray="${part.dash.join(' ')||'none'}"/>`).join('')+
        (i<0?'':`<path class="hit${stroke===chosen?' chosen':''}" data-line="${i}" d="${d}"/>`);
    };
    svg.innerHTML=notes().filter(a=>a.mark?.sent).flatMap(a=>a.strokes||a.stroke||[]).map(stroke=>`<g class="sent">${line(stroke)}</g>`).join('')+
      live.map(line).join('')+(preview?line(preview):'');
    page.classList.toggle('draws',!!pen.tool);
    remove.hidden=!chosen;
    if(chosen){
      // The number is on one side of the drawing, Delete is on the other one. A narrow drawing has it below.
      const [[left,top],[right,bottom]]=strokeBounds(chosen),low=(right-left)*photo.clientWidth<60;
      const before=!low&&strokePin(chosen)[0]>(left+right)/2;
      remove.style.left=inside(before?left:right)*100+'%';remove.style.top=inside(low?bottom:top)*100+'%';
      remove.classList.toggle('before',before);remove.classList.toggle('low',low);
    }
    for(const el of frame.querySelectorAll('.picture-pin'))if(!shown.some(a=>a.target===el)&&!isActive(el))el.remove();
    for(const a of shown){
      if(!a.target.isConnected)frame.append(a.target);
      put(a);
      a.target.dataset.emoji=a.mark?.reaction||'';
      a.target.classList.toggle('sent',!!a.mark?.sent);
      a.target.setAttribute('aria-label','Comment '+a.number+(a.mark?.reaction?' '+a.mark.reaction:'')+(a.mark?.comment?': '+a.mark.comment:''));
      a.target.title=a.mark?.comment||a.text||'';
    }
    const {ink,width:thickness,dash}=chosen||pen.look;
    if(!page.hidden)tools.update({tool:pen.tool,ink,width:thickness,dash},{undo:back.length,redo:forward.length});
    player?.mark([...Map.groupBy(own(),a=>a.moment)].sort(([a],[b])=>a-b).map(([moment,list])=>
      ({moment,count:list.reduce((sum,a)=>sum+(a.strokes?.length||1),0),sent:list.every(a=>a.mark?.sent)})));
  }
  // Another frame of the film. In motion it only shows the frames.
  function turn(next,playing){
    if(next!==moment||playing){close();chosen=null}
    moment=next;
    film.paint(photo.getContext('2d'),moment,()=>film.paint(photo.getContext('2d'),moment));
    page.classList.toggle('playing',playing);
    if(playing)return;
    if(isOn()&&!last.has(moment))last.set(moment,state());
    paint();
  }
  // Annotations can also change from outside, such as from the draft, on a frame that is not in view.
  function everywhere(fn){
    const here=moment;
    for(const each of new Set([...last.keys(),...own().map(a=>a.moment),here])){moment=each;fn()}
    moment=here;
  }
  const hasNote=a=>uses(a)>0;
  function put(a){
    const {width,height}=size();
    if(a.stroke)[a.x,a.y]=strokePin(a.stroke).map(inside);
    a.target.style.left=a.x*100+'%';a.target.style.top=a.y*100+'%';
    a.target.classList.toggle('flip',pinFlips(a.x));
    a.target.classList.toggle('empty',!!a.stroke&&!hasNote(a));
    a.quote=a.stroke?describePlace(a.stroke,{width,height}):`x ${Math.round(a.x*width)}, y ${Math.round(a.y*height)}`;
  }

  // Undo works on whole states: lines, places and texts. What was sent stays sent, so the history starts again.
  function state(){
    const open=pins().filter(a=>!a.mark?.sent&&!onlyQuoted(a)),taken=open.filter(a=>a.mark).map(a=>a.stroke);
    // A quote is a step of the message, not of the picture.
    const quoted=pins().filter(a=>a.stroke&&a.quoted&&!a.mark).map(a=>a.stroke);
    return {moment,strokes:[...new Set([...plain(),...quoted])].filter(stroke=>!taken.includes(stroke)),
      pins:open.map(a=>({a,x:a.x,y:a.y,stroke:a.stroke,draft:!!a.mark,reaction:a.mark?.reaction,text:a.mark?a.mark.comment:a.text}))};
  }
  const key=({strokes,pins})=>JSON.stringify([strokes.map(stroke=>JSON.stringify(stroke)).sort(),pins.map(({a,...rest})=>({...rest,number:a.number}))]);
  function record(){
    const done=own().filter(a=>a.mark?.sent).length;
    if(done!==sent){back.length=forward.length=0;last.clear();sent=done}
    const next=state(),old=last.get(moment);
    if(old&&key(next)!==key(old)){if(!joined)back.push(old);forward.length=0}
    last.set(moment,next);
  }
  function step(from,to){
    close();
    if(!from.length)return;
    const next=from.pop();
    // The change can be on another frame. Show it.
    if(next.moment!==moment||player?.playing)player.go(next.moment);
    to.push(last.get(moment));
    quiet=true;chosen=null;
    for(const a of pins())if(!a.mark?.sent&&!next.pins.some(p=>p.a===a)){
      if(!a.quoted||a.stroke&&!next.strokes.includes(a.stroke)){drop(a);continue}
      if(a.mark)documents.remove(a.mark);
      a.text='';
    }
    for(const {a,x,y,stroke,draft,reaction,text} of next.pins){
      if(!annotations.includes(a)){a.row=null;annotations.push(a)}
      Object.assign(a,{x,y,stroke,text,erased:false});put(a);
      if(draft)save(a,{reaction,comment:text});
      else if(a.mark){
        documents.remove(a.mark);a.text=text;
        if(!annotations.includes(a)){a.row=null;annotations.push(a)}
      }
    }
    setLines(next.strokes.filter(stroke=>!pins().some(a=>a.quoted&&a.stroke===stroke)));
    owners.clear();
    quiet=false;last.set(moment,state());
    refresh();
  }
  // Several changes that are one step for Undo.
  function together(fn){quiet=true;fn();quiet=false;refresh()}
  // A drawing with a comment or a quote goes to the agent with it, all others go together.
  // Without them, the drawing stays on the picture and joins the others again. One that the user removed with its comment does not.
  function settle(){
    const kept=documents.entries(),has=a=>a.quoted||a.mark&&kept.includes(a.mark),old=plain();
    const freed=[...owners].filter(a=>a.moment===moment&&!has(a));
    for(const a of freed)owners.delete(a);
    for(const a of pins())if(a.stroke&&has(a))owners.add(a);
    const taken=[...owners].map(a=>a.stroke);
    const next=[...new Set([...old,...freed.filter(a=>!a.erased).map(a=>a.stroke)])].filter(stroke=>!taken.includes(stroke));
    if(next.length!==old.length||next.some((stroke,i)=>stroke!==old[i]))setLines(next);
  }
  const undo=()=>step(back,forward),redo=()=>step(forward,back);

  function save(a,values={}){
    a.mark??={};
    Object.assign(a.mark,require('contents/places').markOf(a),{sent:false},values);
    documents.commit(a.mark);
  }
  function drop(a){
    if(a.mark)documents.remove(a.mark);
    if(a.quoted)documents.unquote(a);
    const at=annotations.indexOf(a);
    if(at>=0){a.row?.remove();annotations.splice(at,1)}
  }
  function setLines(strokes){
    let a=drawing();
    if(!strokes.length){if(a)drop(a);return refresh()}
    if(!a){a={doc,moment,target:frame,strokes,scope:label('Drawing'),source:source(),messages:[],text:'',mark:{}};annotations.push(a)}
    a.strokes=strokes;
    a.quote=describeStrokes(strokes);
    a.passage=source()+' · '+a.quote;
    save(a,{comment:''});
  }
  function pin(x,y,{number=Math.max(0,(doc.host||doc).quotedNumber||0,...numbered().map(a=>a.number||0))+1,stroke}={}){
    const target=document.createElement('button');
    target.className='picture-pin';target.textContent=number;
    const a={doc,pin:true,when:film?filmStamp(film,moment):'',around:()=>around(a),moment,target,x,y,number,stroke,scope:label('Comment '+number),passage:source()+' · '+number,messages:[],text:''};
    target.onpointerdown=e=>movePin(e,a);
    target.onclick=e=>{if(!e.detail)open(a)};
    target.onkeydown=e=>{
      const by=pictureMoves[e.key];
      if(a.mark?.sent||!by&&!['Delete','Backspace'].includes(e.key))return;
      e.preventDefault();e.stopPropagation();
      if(!by){page.focus({preventScroll:true});if(a.stroke){chosen=a.stroke;removeLine()}else{drop(a);refresh()}return}
      if(fixed(a))return;
      const far=e.shiftKey?.05:.01;
      if(a.stroke)return change(a.stroke,shifted(a.stroke,by.map(n=>n*far)));
      a.x=inside(a.x+by[0]*far);a.y=inside(a.y+by[1]*far);moved(a);
    };
    put(a);
    return a;
  }
  // The anchor of the menu, the side where it starts, and what it must not cover.
  function around(a){
    const area=photo.getBoundingClientRect(),shape=a.stroke?.shape,visible=el=>el.getClientRects().length&&!el.matches('.empty');
    const place=([x,y])=>[area.left+x*area.width,area.top+y*area.height];
    const rect=([left,top],[right,bottom]=[left,top],edge=0)=>({left:left-edge,top:top-edge,right:right+edge,bottom:bottom+edge});
    const spots=stroke=>{
      if(['box','oval'].includes(stroke.shape))return [rect(...strokeBounds(stroke).map(place),4)];
      const points=stroke.points.map(place);
      return points.flatMap(([x,y],i)=>{
        const [u,v]=points[i+1]||[x,y],count=Math.ceil(Math.hypot(u-x,v-y)/12)||1;
        return Array.from({length:count},(_,k)=>rect([x+(u-x)*k/count,y+(v-y)*k/count],undefined,9));
      });
    };
    const own=[a.target,remove].filter(visible).map(el=>el.getBoundingClientRect());
    const others=[...pins().filter(each=>each!==a&&visible(each.target)).map(each=>each.target.getBoundingClientRect()),
      ...lines().filter(stroke=>stroke!==a.stroke).flatMap(spots),...(player?[player.bar.getBoundingClientRect()]:[])];
    if(!a.stroke)return {anchor:a.target.getBoundingClientRect(),side:'above',own,others};
    const bounds=strokeBounds(a.stroke).map(place),closed=['box','oval'].includes(shape);
    // The free end is where the pointer went up: the tail of an arrow. The menu continues the line there.
    const end=place(shape==='arrow'?a.stroke.points[0]:a.stroke.points.at(-1));
    return {anchor:closed?rect(...bounds,4):rect(end,undefined,9),whole:rect(...bounds,9),own:[...own,...spots(a.stroke)],others,
      side:closed||end[1]>=(bounds[0][1]+bounds[1][1])/2?'below':'above'};
  }
  function add(x,y){
    const a=pin(x,y);
    frame.append(a.target);show(a);
  }
  // A point and a drawing open the same menu as selected text. A comment opens for editing.
  function open(a){
    if(a.stroke&&!fixed(a))chosen=a.stroke;
    show(a,hasNote(a));
  }
  const noteOf=stroke=>pins().find(a=>a.stroke===stroke&&!a.mark?.sent);
  function newNote(stroke){
    const a=pin(0,0,{stroke});
    frame.append(a.target);
    return a;
  }
  const comment=stroke=>open(noteOf(stroke)||newNote(stroke));
  function moved(a){put(a);place();if(a.mark)save(a,{comment:a.mark.comment});else refresh()}

  const inside=n=>Math.min(1,Math.max(0,n));
  // A drawing can start and end around the picture, as far as the panel shows.
  function area(){
    const outer=doc.scroller||page,box=photo.getBoundingClientRect(),view=outer.getBoundingClientRect(),edge=doc.shot?0:8;
    return [[Math.min(0,(view.left+edge-box.left)/box.width),Math.min(0,(view.top+edge-box.top)/box.height)],
      [Math.max(1,(view.left+outer.clientWidth-edge-box.left)/box.width),Math.max(1,(view.top+outer.clientHeight-edge-box.top)/box.height)]];
  }
  function point(e){
    const box=photo.getBoundingClientRect(),[low,high]=area();
    return [(e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height].map((n,i)=>Math.min(high[i],Math.max(low[i],n)));
  }
  // One press: a click if it stays in place, else a drag. Escape or a lost pointer cancels it.
  function press(e,el,{move,drop,click,cancel}){
    let dragging=false;
    pressing=true;
    const start=[e.clientX,e.clientY];
    el.setPointerCapture(e.pointerId);
    const end=()=>{pressing=false;letGo=null;el.onpointermove=el.onpointerup=el.onlostpointercapture=null;document.removeEventListener('keydown',escape,true)};
    const stop=()=>{end();cancel()};
    letGo=stop;
    const escape=event=>{if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();stop()}};
    document.addEventListener('keydown',escape,true);
    el.onpointermove=event=>{
      dragging||=Math.hypot(event.clientX-start[0],event.clientY-start[1])>4;
      if(dragging)move(event);
    };
    el.onpointerup=event=>{
      end();
      if(el===page)page.focus({preventScroll:true});
      dragging?drop(event):click(event);
    };
    el.onlostpointercapture=stop;
  }
  function movePin(e,a){
    if(e.button)return;
    e.stopPropagation();
    const from=[a.x,a.y],start=point(e),click=()=>open(a);
    if(a.stroke&&!fixed(a))return moveLine(e,a.stroke,start,a.target);
    const go=([x,y])=>{a.x=x;a.y=y;put(a);place()};
    if(fixed(a))return press(e,a.target,{move(){},drop:click,click,cancel(){}});
    press(e,a.target,{
      move(event){const [x,y]=point(event);go([inside(from[0]+x-start[0]),inside(from[1]+y-start[1])])},
      drop:()=>moved(a),click,cancel:()=>go(from)
    });
  }
  page.onpointerdown=e=>{
    const scrollbar=e.target===page&&e.clientX>page.getBoundingClientRect().left+page.clientWidth;
    if(e.button||scrollbar||e.target.closest('.remove-line,.film-bar'))return;
    // A press stops the film. A drag draws on this frame at once, a click only stops.
    const stopped=player?.playing;
    if(stopped)player.pause();
    if(!isOn())return;
    const start=point(e),hit=lines()[e.target.dataset.line];
    if(hit&&hit===chosen)return moveLine(e,hit,start);
    const skip=stopped||dismissed()||!!chosen,stroke={...pen.look,points:[start],...(pen.tool!=='pen'&&{shape:pen.tool})};
    press(e,page,{
      move(event){
        if(!pen.tool)return;
        const next=point(event),box=photo.getBoundingClientRect(),[x,y]=stroke.points.at(-1);
        chosen=null;
        if(stroke.shape){
          stroke.points=[start,event.shiftKey?evenShape(stroke.shape,start,next,box):next];
          // The press is on what the arrow shows, so its head is there.
          if(stroke.shape==='arrow')stroke.points.reverse();
        }
        else if(event.shiftKey)stroke.points=[start,next];
        else if(Math.hypot((next[0]-x)*box.width,(next[1]-y)*box.height)>=2)stroke.points.push(next);
        preview=stroke;paint();
      },
      drop(){if(!pen.tool)return;preview=null;if(!doc.handOver?.(stroke))draw(stroke);else paint()},
      click(){
        if(hit)comment(hit);
        // A comment needs a place on the picture.
        else if(skip||start.some(n=>n<0||n>1)){chosen=null;paint()}
        else add(...start);
      },
      cancel(){preview=null;paint()}
    });
  };
  // First as it was drawn, then clean: Undo goes back one step at a time.
  function draw(stroke){
    if(stroke.shape){
      if(stroke.shape!=='arrow')stroke.points=strokeBounds(stroke);
      setLines([...plain(),stroke]);
      // Selected, so its outline can change at once.
      return comment(stroke);
    }
    if(stroke.points.length===2)stroke.shape='line';
    const found=recognizeShape(stroke,lines().filter(free),photo.getBoundingClientRect());
    if(!found?.same)setLines([...plain(),stroke]);
    if(found)together(()=>{
      setLines([...plain().filter(line=>line!==stroke),...(found.replaces?[]:[found.stroke])]);
      if(found.replaces)swap(found.replaces,found.stroke);
    });
    // Not selected: the next stroke can start on it, such as the head of an arrow.
    const drawn=found?.stroke||stroke;
    if(!noteOf(drawn))show(newNote(drawn));
  }
  // The same drawing at another place that the panel shows.
  function shifted(line,by){
    const [low,high]=strokeBounds(line),[from,to]=doc.shot?[[0,0],[1,1]]:area();
    const move=by.map((n,i)=>Math.min(Math.max(0,to[i]-high[i]),Math.max(Math.min(0,from[i]-low[i]),n)));
    return {...line,points:line.points.map(p=>p.map((n,i)=>n+move[i]))};
  }
  function moveLine(e,line,start,el=page){
    const from=line.points,to=event=>shifted({...line,points:from},point(event).map((n,i)=>n-start[i]));
    press(e,el,{
      move(event){line.points=to(event).points;paint();place()},
      drop(event){line.points=from;change(line,to(event))},
      click(){comment(line)},cancel(){line.points=from;paint();place()}
    });
  }
  // Its comment, if there is one, follows the drawing.
  function swap(line,next){
    if(plain().includes(line))setLines(plain().map(item=>item===line?next:item));
    for(const a of pins())if(a.stroke===line&&!a.mark?.sent){
      a.stroke=next;put(a);
      if(a.mark)save(a,{comment:a.mark.comment});
    }
  }
  function change(line,next){chosen=next;together(()=>swap(line,next));place()}
  function removeLine(){
    const line=chosen;chosen=null;close();
    together(()=>{
      for(const a of pins())if(a.stroke===line&&!a.mark?.sent){owners.delete(a);drop(a)}
      setLines(plain().filter(item=>item!==line));
    });
    page.focus({preventScroll:true});
  }
  remove.onclick=removeLine;
  page.addEventListener('keydown',e=>{
    if(!isOn())return;
    const command=(e.ctrlKey||e.metaKey)&&!e.altKey;
    if(command&&['KeyZ','KeyY'].includes(e.code))(e.shiftKey||e.code==='KeyY'?redo:undo)();
    else if(!command&&!e.altKey&&toolKeys[e.code]){pen.tool=toolKeys[e.code];chosen=null;close();paint()}
    else if(chosen&&['Delete','Backspace'].includes(e.key))removeLine();
    else if(chosen&&e.key==='Escape'){chosen=null;paint()}
    else if(e.key==='Enter'&&e.target===page&&!command)chosen?comment(chosen):add(.5,.5);
    else return;
    e.preventDefault();e.stopPropagation();
  });
  if(isPhone)require('phone/pinch')({box:page,part:()=>frame,canMove:()=>!pen.tool,two:()=>letGo?.()});
  if(film)player.go(0);
  else photo.onload=()=>{paint();place()};
  new ResizeObserver(grow).observe(photo);
  doc.places={
    // All marks of one picture have the same object, so the picture is there only once.
    of({strokes,stroke,x,y,number,moment}){
      const still={...(film&&{moment}),...(doc.shot&&{shot:doc.shot})};
      return strokes?{strokes,...still}:{x,y,number,...still,...(stroke&&{strokes:[stroke]})};
    },
    facts:a=>film&&{order:a.moment,still:String(a.moment)},
    isUnseen:a=>!!(doc.shot||a.stroke),
    words:a=>(a.pin&&!a.stroke?'Point, ':'')+a.quote,
    find(mark){
      const {number,x,y,strokes}=mark.anchor;
      if(!number&&!strokes)return null;
      moment=mark.anchor.moment||0;
      const a=strokes&&!number?{doc,moment,target:frame,strokes,scope:mark.scope,source:source(),passage:mark.passage,quote:mark.quote,messages:[]}:pin(x,y,{number,stroke:strokes?.[0]});
      moment=0;
      return Object.assign(a,{mark,text:mark.sent?'':mark.comment});
    },
    // Go to the frame of this annotation.
    reach(a){if(a.moment!==moment||player?.playing)player.go(a.moment)},
    // One frame of a film, with the marks of this frame.
    picture(marks){
      if(!film)return {name:doc.name,url:markedPicture(photo,marks)};
      const still=document.createElement('canvas'),{moment}=marks[0].anchor;
      Object.assign(still,{width:film.width,height:film.height});
      film.paint(still.getContext('2d'),moment);
      return {name:doc.name+' '+filmTime(film.starts[moment],3)+'.png',url:markedPicture(still,marks)};
    }
  };
  return {
    player,
    refresh(){
      // Without comments there is nothing to return to.
      if(!isOn()){back.length=forward.length=sent=0;last.clear();owners.clear();chosen=null}
      else if(!quiet)everywhere(()=>{settle();record()});
      film?.keep?.(own().map(a=>a.moment));
      if(!player?.playing)paint();
    },
    // The file has new content. The marks keep their places.
    renew(url){photo.src=url},
    draw,
    pickTool(name){pen.tool=canRest&&pen.tool===name?'':name;chosen=null;paint();page.focus({preventScroll:true})},
    // For the selected drawing and for the next ones. Changes with the same `pick` are one step for Undo.
    setLine(next,pick){
      Object.assign(pen.look,next);
      if(!chosen)return paint();
      joined=!!pick&&pick===lastPick;
      change(chosen,{...chosen,...next});
      joined=false;lastPick=pick;
    },
    step(name){name==='undo'?undo():redo();page.focus({preventScroll:true})}
  };
}
