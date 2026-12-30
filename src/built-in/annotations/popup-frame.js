// Moves and resizes the comment popup. Any empty place of it drags it, the sides and the bottom
// resize it. The mark in the corner shows that.
// The size stays for the next comments, over the chat and in the side panel. The place is only for this one.
module.exports=function popupFrame(box,changed){
  const size=document.documentElement.style;
  const grip=document.createElement('button');
  grip.className='popup-grip';
  grip.title='Drag to resize. Double-click to reset.';
  grip.setAttribute('aria-label','Resize');
  let pinned;
  // The popup lies over the window or over the stage of a view in the side panel.
  const room=()=>box.offsetParent?[box.offsetParent.clientWidth,box.offsetParent.clientHeight]:[innerWidth,innerHeight];
  const clamp=(value,max)=>Math.max(6,Math.min(value,max-6));
  // Returns true when the user placed the popup, so it no longer follows the text.
  function place(){
    if(!grip.isConnected)box.append(grip);
    if(!pinned)return false;
    const [width,height]=room();
    box.style.left=clamp(pinned.left,width-box.offsetWidth)+'px';
    box.style.top=clamp(pinned.top,height-box.offsetHeight)+'px';
    return true;
  }
  function start(){
    const from={left:box.offsetLeft,top:box.offsetTop},[width,height]=room();
    const field=box.querySelector('textarea'),wide=box.offsetWidth,high=field?.offsetHeight||0;
    const spare=height-6-from.top-box.offsetHeight;
    return {
      move(x,y){pinned={left:from.left+x,top:from.top+y};place()},
      resize(x,y,edge){
        const right=from.left+wide,left=edge.includes('left');
        const most=left?right-6:width-6-from.left;
        const now=Math.max(280,Math.min(left?wide-x:edge.includes('right')?wide+x:wide,most));
        pinned={left:left?right-now:from.left,top:from.top};
        if(edge!=='bottom')size.setProperty('--comment-width',now+'px');
        if(high&&edge.includes('bottom'))size.setProperty('--comment-field',Math.max(51.4,high+Math.min(y,spare))+'px');
        changed();
      }
    };
  }
  // The padding of the popup is its edge. The top one moves the popup, as the row below it does.
  function edgeAt(e){
    if(e.target===grip)return 'right bottom';
    if(e.target!==box||!box.matches('.wide'))return '';
    const frame=box.getBoundingClientRect(),near=(distance,limit)=>distance<=limit;
    const bottom=near(frame.bottom-e.clientY,8),corner=near(frame.bottom-e.clientY,14)?14:8;
    const side=near(e.clientX-frame.left,corner)?'left':near(frame.right-e.clientX,corner)?'right':'';
    return [side,(bottom||side&&corner===14)&&'bottom'].filter(Boolean).join(' ');
  }
  const cursors={left:'var(--cursor-column)',right:'var(--cursor-column)',bottom:'var(--cursor-row)','left bottom':'var(--cursor-corner-left)','right bottom':'var(--cursor-corner)'};
  box.addEventListener('pointermove',e=>{if(!e.buttons)box.style.cursor=cursors[edgeAt(e)]||''});
  function drag(e){
    const zoom=box.getBoundingClientRect().width/box.offsetWidth,edge=edgeAt(e),run=start()[edge?'resize':'move'];
    box.style.cursor=cursors[edge]||'grabbing';
    // The mark keeps its own pointer, so that a double click still reaches it.
    (e.target===grip?grip:box).setPointerCapture(e.pointerId);
    box.onpointermove=now=>run((now.clientX-e.clientX)/zoom,(now.clientY-e.clientY)/zoom,edge);
    box.onlostpointercapture=()=>{box.onpointermove=null;box.style.cursor=''};
  }
  const empty=e=>e.button===0&&box.matches('.wide')&&
    !e.target.closest('button,textarea,.thread-body,.sent-body,.emoji-grid,.attachment-shelf');
  box.addEventListener('pointerdown',e=>{if(empty(e)||e.button===0&&e.target===grip)drag(e)});
  // The caret stays in the field.
  box.addEventListener('mousedown',e=>{if(empty(e)||e.target===grip)e.preventDefault()});
  grip.addEventListener('dblclick',()=>{
    size.removeProperty('--comment-width');size.removeProperty('--comment-field');changed();
  });
  function key(e){
    const step={ArrowLeft:[-20,0],ArrowRight:[20,0],ArrowUp:[0,-20],ArrowDown:[0,20]}[e.key];
    if(e.target!==grip||!step)return false;
    start().resize(...step,'right bottom');
    return true;
  }
  return {place,key,reset(){pinned=null}};
};
