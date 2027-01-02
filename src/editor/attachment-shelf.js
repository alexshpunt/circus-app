// The one shelf for attachments, in the composer and in a comment. Its tiles scroll in a row, with arrows when they overflow.
// A click on a picture or on the tile of a file (file-tile.js) opens the preview,
// the cross removes the file. Without `remove` the shelf only shows the files.
module.exports=function attachmentShelf({element=document.createElement('section'),assets,assetView,preview,chevron,remove}){
  const button=(name,label,content)=>{
    const node=document.createElement('button');
    node.type='button';node.className=name;node.title=label;node.setAttribute('aria-label',label);node.append(content);
    return node;
  };
  const drawing=markup=>document.createRange().createContextualFragment(markup);
  const prev=button('shelf-arrow','Previous attachments',drawing(chevron('left')));
  const next=button('shelf-arrow','Next attachments',drawing(chevron('right')));
  const tray=document.createElement('div');
  tray.className='attachments';
  element.classList.add('attachment-shelf');element.setAttribute('aria-label','Attachments');
  element.hidden=true;element.append(prev,tray,next);
  function edges(){
    prev.disabled=tray.scrollLeft<1;
    next.disabled=tray.scrollLeft+tray.clientWidth>=tray.scrollWidth-1;
  }
  let width=0;
  function layout(){
    if(element.hidden)return;
    // The tile of a file grows when its preview is there, and the last one stays in view.
    const isAtEnd=tray.scrollLeft+tray.clientWidth>=width-1;
    // Measure without the arrows, because they take a part of the width.
    prev.hidden=next.hidden=true;
    prev.hidden=next.hidden=tray.scrollWidth<=tray.clientWidth+1;
    if(isAtEnd&&width)tray.scrollLeft=tray.scrollWidth;
    width=tray.scrollWidth;
    edges();
  }
  prev.onclick=()=>tray.scrollBy({left:-tray.clientWidth*.8});
  next.onclick=()=>tray.scrollBy({left:tray.clientWidth*.8});
  tray.onscroll=edges;
  const sizes=new ResizeObserver(layout);
  sizes.observe(element);
  function tile(src,index){
    const view=assetView(src,true),name=assets.get(src)?.name||'Attachment';
    const picture=view.tagName==='IMG';
    if(!picture&&!remove)return view;
    const node=document.createElement('span'),open=picture?button('open-image','Preview '+name,view):view;
    node.className=picture?'thumbnail':'thumbnail attached-file';node.append(open);
    if(picture)open.onclick=()=>preview(view);
    if(remove){
      node.append(require('editor/remove-cross')(name,()=>remove(index)));
    }
    return node;
  }
  let shown='';
  function paint(list){
    const key=list.join(',');
    element.hidden=!list.length;
    if(shown===key)return;
    for(const old of tray.children)sizes.unobserve(old);
    shown=key;tray.replaceChildren(...list.map(tile));
    for(const added of tray.children)sizes.observe(added);
    layout();tray.scrollLeft=tray.scrollWidth;edges();
  }
  return {element,paint};
};
