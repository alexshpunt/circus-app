// The menu with more reactions. It opens over the comment popup, in the top layer: the popup keeps its size,
// and its edges do not cut the menu.
module.exports=function reactionList(box,closed){
  const list=()=>box.querySelector('.emoji-grid');
  const button=()=>box.querySelector('[data-act=more]');
  function place(){
    const menu=list();
    if(!menu||require('./core').phone.isPhone)return;
    if(!menu.matches(':popover-open'))menu.showPopover();
    const at=button().getBoundingClientRect(),size=menu.getBoundingClientRect();
    const zoom=size.width/menu.offsetWidth,below=at.bottom+4;
    const top=below+size.height<=innerHeight-6?below:Math.max(6,at.top-size.height-4);
    menu.style.left=Math.max(6,Math.min(at.left,innerWidth-size.width-6))/zoom+'px';
    menu.style.top=top/zoom+'px';
  }
  function leave(e){
    if(!list()||list().contains(e.target)||e.target.closest('[data-act=more]'))return;
    list().remove();
    button().setAttribute('aria-expanded','false');
    closed();
  }
  box.addEventListener('pointerdown',leave);
  box.addEventListener('focusin',leave);
  // Arrow keys move over the grid. Returns true when the key was for the menu.
  function key(e){
    const items=[...list()?.children||[]],from=items.indexOf(e.target);
    const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-6,ArrowDown:6}[e.key];
    if(from<0||!step)return false;
    items[from+step]?.focus();
    return true;
  }
  return {place,key};
};
