// Where a dragged tab lands: a side of a pane splits it, the middle adds a tab, and the row of tabs takes a place.
// The chats of a window and the views of a side panel use it. `area` holds the panes, `root` the preview, the line and the card.
// `stripAt` gives the pane and the row of tabs under the pointer.
const layout = require('workspace/layout');
const edge = .25, share = value => value*100+'%';
module.exports = function createDrop({area,root,page,least,current,stripAt,idOf,zoom = () => 1,
  fits = (box,dir,room) => room >= 2*least[dir]}) {
function clearHint() {
  root.querySelector('.drop-preview').hidden = root.querySelector('.drop-line').hidden = true;
}
function hint(x, y, id) {
  const frame = area.getBoundingClientRect(),space = current();
  clearHint();
  if (!space) return;
  const row = stripAt(x,y);
  if (row) return hintTab(row,x,id,frame);
  if (x < frame.left || x >= frame.right || y < frame.top || y >= frame.bottom) return;
  const px = (x-frame.left)/frame.width,py = (y-frame.top)/frame.height;
  const box = layout.boxes(space).panes.find(({x:left,y:top,w,h}) => px >= left && px < left+w && py >= top && py < top+h);
  if (!box) return;
  const {pane} = box;
  // A view that is alone in a pane cannot stand next to itself.
  if (pane.tabs.length === 1 && pane.tabs[0] === id) return;
  const side = sideAt(box,(px-box.x)/box.w,(py-box.y)/box.h,frame);
  if (!side && pane.tabs.includes(id)) return;
  const place = {left:box.x,top:box.y,width:box.w,height:box.h};
  if (side === 'left' || side === 'right') place.width /= 2;
  if (side === 'top' || side === 'bottom') place.height /= 2;
  if (side === 'right') place.left += place.width;
  if (side === 'bottom') place.top += place.height;
  const preview = root.querySelector('.drop-preview');
  for (const [name,value] of Object.entries(place)) preview.style[name] = share(value);
  preview.hidden = false;
  return {pane,side};
}
function sideAt(box, fx, fy, frame) {
  const sides = [];
  if (fits(box,'row',box.w*frame.width/zoom())) sides.push(['left',fx],['right',1-fx]);
  if (fits(box,'column',box.h*frame.height/zoom())) sides.push(['top',fy],['bottom',1-fy]);
  const [side,distance] = sides.sort((a,b) => a[1]-b[1])[0] ?? [];
  return distance < edge ? side : undefined;
}
function hintTab({pane,strip}, x, id, frame) {
  const tabs = [...strip.children],others = tabs.filter(tab => idOf(tab) !== id),scale = zoom();
  const before = others.findIndex(tab => {
    const rect = tab.getBoundingClientRect();
    return x < rect.left+rect.width/2;
  });
  const index = before < 0 ? others.length : before;
  if (tabs[index] && idOf(tabs[index]) === id) return;
  const rect = (others[index] ?? others.at(-1)).getBoundingClientRect(),line = root.querySelector('.drop-line');
  Object.assign(line.style,{left:((others[index] ? rect.left : rect.right)-frame.left)/scale-1+'px',
    top:(rect.top-frame.top)/scale+3+'px',height:rect.height/scale-6+'px'});
  line.hidden = false;
  return {pane,index};
}
// The card under the pointer, for a drag from the tree and from the tabs.
function ghost(chat, x, y) {
  const card = root.querySelector('.drag-ghost'),scale = zoom(),innerWidth = page.innerWidth/scale,innerHeight = page.innerHeight/scale;
  card.hidden = !chat;
  if (!chat) return;
  [x,y] = [x/scale,y/scale];
  if (card.chat !== chat.icon+chat.name) {
    card.chat = chat.icon+chat.name;
    card.innerHTML = chat.icon+'<span class="name"></span>';
    card.lastElementChild.textContent = chat.name;
  }
  card.style.left = Math.min(innerWidth-card.offsetWidth-6,x+16)+'px';
  card.style.top = y+(innerHeight-y > card.offsetHeight+16 ? 12 : -card.offsetHeight-12)+'px';
}
return {hint,clearHint,ghost};
};
