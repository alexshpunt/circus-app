// A sound in the side panel: its wave with comments on moments and on parts. The menu, the list and the draft are those of a picture.
const accent='#2b6fd6',loud='#d92d2d';

const hold=require('document-review/hold'),markHistory=require('document-review/mark-history'),{uses,fixed}=require('document-review/mark-uses');

module.exports=tools=>{
  const {time,composerIcon,Pop,steps}=tools;
  const style=document.createElement('style');
  style.textContent=require('document-review/sound-styles');document.head.append(style);
  const soundPlayer=require('document-review/sound-player')(tools);

  return function reviewSound(doc,{annotations,show,close,refresh,place,isActive,dismissed,documents,isOn}){
    const {page,sound}=doc,end=sound.length;
    page.classList.add('picture-page','sound-page');
    page.innerHTML='<div class="sound-frame"><canvas role="img"></canvas><i class="sound-head"></i><button class="remove-line cross-button" title="Delete mark (Delete)" aria-label="Delete mark" hidden>'+composerIcon('close')+'</button></div><p class="picture-hint comment-hint">Click or drag on the wave to mark it. M marks what plays now.</p>';
    const frame=page.firstChild,canvas=frame.firstChild,head=canvas.nextSibling,remove=frame.lastChild;
    canvas.setAttribute('aria-label','Wave of '+doc.name);
    let bars=[],fresh,pressing=false;
    const history=markHistory({doc,annotations,isOn,close,refresh,put,fields:['from','to'],documents});
    const {own,save,drop}=history,busy=on=>{pressing=on};
    // A new mark is only on the wave until the user comments on it or quotes it. Closing its menu takes it away.
    const all=()=>[...new Set([...own(),...(fresh&&isActive(fresh.target)?[fresh]:[])])];
    const chosen=()=>all().find(a=>isActive(a.target));
    const player=soundPlayer(sound,{turn,canMark:isOn,busy:()=>pressing,leave:()=>page.focus({preventScroll:true}),mark:add,
      part:()=>{const a=chosen();return a?.to==null?null:a}});
    frame.after(player.bar);

    // One bar for each 3 pixels, from the loudest sample in it.
    function measure(){
      const width=frame.clientWidth;
      if(!width)return;
      sound.data??=sound.samples();
      const scale=devicePixelRatio,count=Math.floor(width/3),size=sound.data.length/count;
      canvas.width=width*scale;canvas.height=canvas.clientHeight*scale;
      bars=Array.from({length:count},(_,i)=>{
        let most=0;
        for(let k=Math.floor(i*size);k<(i+1)*size;k++)most=Math.max(most,Math.abs(sound.data[k]));
        return most;
      });
      paint();place();
    }
    function turn(at){
      const c=canvas.getContext('2d'),scale=devicePixelRatio,width=canvas.width/scale,height=canvas.height/scale;
      const mild=getComputedStyle(page).getPropertyValue('--muted');
      c.setTransform(scale,0,0,scale,0,0);c.clearRect(0,0,width,height);
      // Seconds, at the bottom.
      c.font="11px 'Segoe UI',system-ui,sans-serif";c.fillStyle=mild;c.textAlign='center';
      const step=[1,2,5,10,30,60].find(step=>step*width/end>=44)||300;
      for(let t=0;t<=end;t+=step){
        const x=t/end*width;
        c.fillRect(x,height-20,1,4);
        if(t)c.fillText(Math.floor(t/60)+':'+String(t%60).padStart(2,'0'),Math.min(x,width-12),height-4);
      }
      const high=height-24,middle=high/2;
      bars.forEach((value,i)=>{
        const x=i*3,tall=Math.max(2,value*(high-8));
        c.globalAlpha=x/width<at/end?1:.45;
        // What is cut off at the top is red.
        c.fillStyle=value>=.999?loud:x/width<at/end?accent:mild;
        c.beginPath();c.roundRect(x,middle-tall/2,2,tall,1);c.fill();
      });
      c.globalAlpha=1;
      head.style.left=at/end*100+'%';
    }
    const inside=t=>Math.min(end,Math.max(0,t));
    const moment=e=>{const box=frame.getBoundingClientRect();return inside((e.clientX-box.left)/box.width*end)};
    function put(a){
      const {target,band}=a,range=a.to!=null;
      target.style.left=band.style.left=a.from/end*100+'%';
      band.style.width=range?(a.to-a.from)/end*100+'%':'0';
      band.classList.toggle('moment',!range);
      target.classList.toggle('flip',a.from/end>.94);
      if(isActive(target))removeAt(a);
      a.quote=range?`Part, ${time(a.from)}–${time(a.to)}`:`Moment, ${time(a.from)}`;
    }
    // Delete is on the other side of the line than the number, or past the number at the edge of the wave.
    function removeAt(a){
      remove.style.left=a.from/end*100+'%';
      remove.classList.toggle('past',a.from/end*frame.clientWidth<28);
      remove.classList.toggle('flip',a.from/end>.94);
    }
    function paint(){
      const shown=all(),now=own().find(a=>isActive(a.target));
      for(const el of frame.querySelectorAll('.picture-pin,.sound-part'))if(!shown.some(a=>a.target===el||a.band===el))el.remove();
      for(const a of shown){
        if(!a.target.isConnected)frame.append(a.band,a.target);
        put(a);
        for(const el of [a.target,a.band])el.classList.toggle('sent',!!a.mark?.sent);
        a.target.dataset.emoji=a.mark?.reaction||'';
        a.target.setAttribute('aria-label',['Comment '+a.number,a.mark?.reaction,a.mark?.comment].filter(Boolean).join(' '));
        a.target.title=a.mark?.comment||a.text||'';
      }
      remove.hidden=!now||now.mark?.sent;
      if(now)removeAt(now);
      if(!page.hidden)steps(...history.counts());
      turn(player.at);
    }
    // The small menu stands over its part, an open comment under the player: the user listens while writing.
    function around(a){
      const anchor=a.band.getBoundingClientRect(),wave=frame.getBoundingClientRect(),bar=player.bar.getBoundingClientRect();
      const whole={left:anchor.left,right:anchor.right,top:wave.top,bottom:bar.bottom};
      return {anchor,whole,side:'above',own:[wave,bar],others:[]};
    }
    function note(from,to,number=Math.max(0,doc.quotedNumber||0,...own().map(a=>a.number))+1){
      const target=document.createElement('button'),band=document.createElement('div');
      target.className='picture-pin';target.textContent=number;
      band.className='sound-part';band.innerHTML='<i data-edge="from"></i><i data-edge="to"></i>';
      const a={doc,pin:true,when:'',around:()=>around(a),target,band,from,to,number,scope:'Comment '+number,passage:doc.name+' · '+number,messages:[],text:''};
      target.onclick=e=>{if(!e.detail)open(a)};
      target.onpointerdown=e=>{
        if(e.button)return;
        e.stopPropagation();
        if(fixed(a))return press(e,a,()=>{});
        const {from,to}=a,start=moment(e),wide=to==null?0:to-from;
        press(e,a,now=>{a.from=Math.min(end-wide,inside(from+now-start));if(wide)a.to=a.from+wide});
      };
      band.onpointerdown=e=>{
        const edge=e.target.dataset.edge;
        if(e.button||!edge||fixed(a))return;
        e.stopPropagation();
        press(e,a,now=>{a[edge]=edge==='from'?Math.min(now,a.to-.05):Math.max(now,a.from+.05)});
      };
      target.onkeydown=e=>{
        const by={ArrowLeft:-.1,ArrowRight:.1}[e.key];
        if(a.mark?.sent||!by&&!['Delete','Backspace'].includes(e.key))return;
        e.preventDefault();e.stopPropagation();
        if(!by)return discard(a);
        if(fixed(a))return;
        const wide=a.to==null?0:a.to-a.from;
        a.from=Math.min(end-wide,inside(a.from+by*(e.shiftKey?10:1)));if(wide)a.to=a.from+wide;
        moved(a);
      };
      put(a);
      return a;
    }
    function open(a){player.pause();show(a,uses(a)>0)}
    function add(from,to){
      close();
      fresh=note(from,to);frame.append(fresh.band,fresh.target);
      show(fresh);
    }
    function discard(a){close();page.focus({preventScroll:true});drop(a);refresh()}
    remove.onclick=()=>{const a=chosen();if(a)discard(a)};
    // The mark under the pointer: a line, else the shortest part.
    function under(at){
      const near=5/frame.clientWidth*end,wide=a=>a.to==null?0:a.to-a.from;
      return own().filter(a=>a.to==null?Math.abs(a.from-at)<=near:at>=a.from&&at<=a.to).sort((a,b)=>wide(a)-wide(b))[0];
    }
    function moved(a){put(a);place();if(a.mark)save(a,{comment:a.mark.comment});else refresh()}
    // A press on a comment: a drag changes its time, a click opens it. Escape returns the old time.
    function press(e,a,change){
      const {from,to}=a,el=a.target;
      hold(e,el,{
        busy,move(event){change(moment(event));put(a);place()},drop:()=>moved(a),click:()=>open(a),
        cancel(){a.from=from;a.to=to;put(a);place()}
      });
    }
    page.onpointerdown=e=>{
      if(!isOn()||e.button||!e.target.closest('.sound-frame')||e.target.closest('.remove-line'))return;
      const skip=dismissed(),start=moment(e);
      player.pause();
      const preview=document.createElement('div');
      preview.className='sound-part';
      hold(e,page,{
        busy,move(event){
          const now=moment(event);
          if(!preview.isConnected)frame.append(preview);
          Object.assign(preview.style,{left:Math.min(start,now)/end*100+'%',width:Math.abs(now-start)/end*100+'%'});
        },
        drop(event){
          const now=moment(event);
          page.focus({preventScroll:true});preview.remove();add(Math.min(start,now),Math.max(start,now));
        },
        // The wave is only for marks. The slider under it moves the playback.
        click(){page.focus({preventScroll:true});const a=under(start);if(a)open(a);else if(!skip)add(start)},
        cancel(){preview.remove()}
      });
    };

    page.addEventListener('keydown',e=>{
      if(['Delete','Backspace'].includes(e.key)&&chosen()&&!chosen().mark?.sent){e.preventDefault();return discard(chosen())}
      history.keydown(e);
    });
    new ResizeObserver(measure).observe(frame);
    player.show();
    doc.places={
      of:({from,to,number})=>({from,to,number}),
      facts:({from})=>({order:from}),
      find(mark){
        const {from,to,number}=mark.anchor;
        return from===undefined?null:Object.assign(note(from,to??undefined,number),{mark,text:mark.sent?'':mark.comment});
      },
      // The user listens while the comment is open.
      holds:element=>!!element.closest('.sound-bar,.remove-line')
    };
    return {
      player,
      refresh(){history.record();paint()},
      step(name){history[name]();page.focus({preventScroll:true})}
    };
  };
};
