// The one shelf for attachments, in the composer and in a comment. Its tiles scroll in a row, with arrows when they overflow.
// A click on a picture opens the preview, the cross removes the file. Without `remove` the shelf only shows the files.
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
  function layout(){
    if(element.hidden)return;
    // Measure without the arrows, because they take a part of the width.
    prev.hidden=next.hidden=true;
    prev.hidden=next.hidden=tray.scrollWidth<=tray.clientWidth+1;
    edges();
  }
  prev.onclick=()=>tray.scrollBy({left:-tray.clientWidth*.8});
  next.onclick=()=>tray.scrollBy({left:tray.clientWidth*.8});
  tray.onscroll=edges;
  new ResizeObserver(layout).observe(element);
  function tile(src,index){
    const view=assetView(src,true),name=assets.get(src)?.name||'Attachment';
    const picture=view.tagName==='IMG';
    if(!picture&&!remove)return view;
    const node=document.createElement('span'),open=picture?button('open-image','Preview '+name,view):view;
    node.className=picture?'thumbnail':'thumbnail attached-file';node.append(open);
    if(picture)open.onclick=()=>preview(view);
    if(remove){
      const cross=button('remove-image cross-button','Remove '+name,drawing(require('cross').cross));
      cross.onclick=()=>remove(index);
      node.append(cross);
    }
    return node;
  }
  let shown='';
  function paint(list){
    const key=list.join(',');
    element.hidden=!list.length;
    if(shown===key)return;
    shown=key;tray.replaceChildren(...list.map(tile));
    layout();tray.scrollLeft=tray.scrollWidth;edges();
  }
  return {element,paint};
};
