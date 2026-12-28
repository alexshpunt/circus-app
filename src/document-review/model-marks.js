// Comments on a 3D model. A ray from the pointer finds the place on the surface, and the number stays there while the model turns.
const hold=require('document-review/hold'),markHistory=require('document-review/mark-history'),{uses,fixed}=require('document-review/mark-uses');

// Where the surface looks, in words: "front", "up and left".
function facing([x,y,z]){
  const sides=[[x,'right','left'],[y,'up','down'],[z,'front','back']];
  return sides.filter(([n])=>Math.abs(n)>.4).sort(([a],[b])=>Math.abs(b)-Math.abs(a)).map(([n,to,away])=>n>0?to:away).slice(0,2).join(' and ');
}

module.exports=({steps,markedPicture})=>(doc,{view,annotations,show,close,refresh,place,isActive,dismissed,documents,isOn})=>{
  const {page}=doc;
  let viewer,fresh,wanted,staying=false,still=false;
  const history=markHistory({doc,annotations,isOn,close,refresh,put,fields:['point','normal','part','view'],documents});
  const {own,save,drop}=history;
  // A new mark is only on the model until the user comments on it or quotes it.
  const all=()=>[...new Set([...own(),...(fresh&&isActive(fresh.target)?[fresh]:[])])];
  const chosen=()=>all().find(a=>isActive(a.target));

  // The words of a mark, and its number over its point.
  function put(a){
    a.quote=`${a.part}, x ${a.point[0]}, y ${a.point[1]}, z ${a.point[2]} mm, faces ${facing(a.normal)}`;
    if(!viewer)return;
    const {x,y,front,open}=viewer.project(a.point);
    a.target.style.left=x*100+'%';a.target.style.top=y*100+'%';
    a.target.style.visibility=front?'':'hidden';
    a.target.classList.toggle('flip',x>.93);
    // A point on the far side shows through the model, but weaker.
    a.target.classList.toggle('behind',!open);
  }
  // After each new picture of the model.
  function follow(){
    const shown=all();
    shown.forEach(put);
    if(!still&&shown.some(a=>isActive(a.target)))place();
  }
  function paint(){
    const shown=all();
    for(const el of view.querySelectorAll('.picture-pin'))if(!shown.some(a=>a.target===el))el.remove();
    for(const a of shown){
      if(!a.target.isConnected)view.append(a.target);
      put(a);
      a.target.classList.toggle('sent',!!a.mark?.sent);
      a.target.dataset.emoji=a.mark?.reaction||'';
      a.target.setAttribute('aria-label',['Comment '+a.number,a.part,a.mark?.reaction,a.mark?.comment].filter(Boolean).join(' '));
      a.target.title=a.mark?.comment||a.text||a.part;
    }
    if(!page.hidden)steps(...history.counts());
  }
  // The small menu is at its number. An open comment is over or under the model, so the user sees it while writing.
  function around(a,writing){
    const anchor=a.target.getBoundingClientRect(),area=view.getBoundingClientRect(),model=viewer?.bounds(),room=150;
    still=false;
    if(writing&&model&&(model.top-area.top>room||area.bottom-model.bottom>room))
      return {anchor,whole:{...model,left:anchor.left,right:anchor.right},own:[model],others:[],side:model.top-area.top>room?'above':'below'};
    return {anchor,side:'above',own:[anchor],others:all().filter(each=>each!==a).map(each=>each.target.getBoundingClientRect())};
  }
  function note(spot,number=Math.max(0,doc.quotedNumber||0,...own().map(a=>a.number))+1){
    const target=document.createElement('button');
    target.className='picture-pin';target.textContent=number;
    const a={doc,pin:true,when:'',target,number,...spot,scope:'Comment '+number,passage:doc.name+' · '+number,messages:[],text:'',
      around:writing=>around(a,writing)};
    target.onclick=e=>{if(!e.detail)open(a)};
    target.onpointerdown=e=>{
      if(e.button)return;
      e.stopPropagation();
      const {point,normal,part,view}=a,old={point,normal,part,view},stays=fixed(a);
      // The number slides over the surface.
      hold(e,target,{
        move(event){const spot=!stays&&viewer.hit(event);if(spot){Object.assign(a,spot);put(a);place()}},
        drop(){if(!stays)moved(a)},click:()=>open(a),
        cancel(){Object.assign(a,old);put(a);place()}
      });
    };
    target.onkeydown=e=>{
      if(a.mark?.sent||!['Delete','Backspace'].includes(e.key))return;
      e.preventDefault();e.stopPropagation();
      close();page.focus({preventScroll:true});drop(a);refresh();
    };
    // The wheel zooms over a number too.
    target.onwheel=e=>{e.preventDefault();viewer.canvas.dispatchEvent(new WheelEvent('wheel',e))};
    put(a);
    return a;
  }
  function moved(a){put(a);place();if(a.mark)save(a,{comment:a.mark.comment});else refresh()}
  // A click on a number does not turn the model. The list and the draft go to the view where the comment was made.
  function open(a){staying=true;show(a,uses(a)>0);staying=false}
  // A click beside an open menu only closes it.
  function click(e){
    if(dismissed())return close();
    if(!isOn())return;
    const spot=viewer.hit(e);
    if(!spot)return;
    fresh=note(spot);view.append(fresh.target);open(fresh);
  }
  page.addEventListener('keydown',history.keydown);
  doc.places={
    of:({point,normal,part,view,number})=>({point,normal,part,view,number}),
    facts:({view})=>({still:view.join()}),
    find(mark){
      const {number,...spot}=mark.anchor;
      return spot.point?Object.assign(note(spot,number),{mark,text:mark.sent?'':mark.comment}):null;
    },
    reach(a){
      if(staying)return;
      if(viewer)viewer.look(a.view);else wanted=a.view;
    },
    // The user turns the model while the comment is open.
    holds:element=>!!element.closest('.model-view>canvas,.model-bar'),
    // The model from the side where the user looked, with the numbers on it.
    picture(marks){
      if(!viewer)return;
      const spots=[],photo=viewer.photo(marks[0].anchor.view,()=>{
        for(const {anchor:{number,point}} of marks){const {x,y}=viewer.project(point);spots.push({anchor:{number,x,y}})}
      });
      return {name:doc.name+' view.png',url:markedPicture(photo,spots)};
    }
  };
  return {
    click,follow,chosen,
    // An open comment stays in its place while the user turns the model.
    turned(){still=!!document.querySelector('.review-thread.wide:popover-open')},
    ready(next){viewer=next;if(wanted)viewer.look(wanted,true);wanted=null;paint()},
    refresh(){history.record();paint()},
    step(name){history[name]();page.focus({preventScroll:true})}
  };
};
