// The layout of a space, without any DOM. A pane holds chats as tabs. A split holds panes, or other splits,
// next to each other (row) or below each other (column). The sizes of a split are shares and add up to 1.
let serial = 0;
const pane = chats => ({id:'pane'+(++serial),tabs:[...chats],active:chats[0]});
const single = chat => ({root:pane([chat]),active:chat});
const panes = node => node.tabs ? [node] : node.children.flatMap(panes);
const chats = space => panes(space.root).flatMap(entry => entry.tabs);
const paneOf = (space,chat) => panes(space.root).find(entry => entry.tabs.includes(chat));

function parentOf(node, child) {
  if (node.tabs) return;
  if (node.children.includes(child)) return node;
  for (const next of node.children) {
    const found = parentOf(next,child);
    if (found) return found;
  }
}
function replace(space, node, next) {
  const parent = parentOf(space.root,node);
  if (!parent) space.root = next;
  else if (next.tabs || next.dir !== parent.dir) parent.children[parent.children.indexOf(node)] = next;
  else {
    // A row inside a row is one row.
    const at = parent.children.indexOf(node),share = parent.sizes[at];
    parent.children.splice(at,1,...next.children);
    parent.sizes.splice(at,1,...next.sizes.map(size => size*share));
  }
}
// The new pane takes half of the pane that it stands next to.
function split(space, target, side, fresh) {
  const dir = side === 'left' || side === 'right' ? 'row' : 'column';
  const before = side === 'left' || side === 'top';
  const parent = parentOf(space.root,target);
  if (parent?.dir === dir) {
    const at = parent.children.indexOf(target),half = parent.sizes[at]/2;
    parent.children.splice(before ? at : at+1,0,fresh);
    parent.sizes.splice(at,1,half,half);
    return;
  }
  const children = before ? [fresh,target] : [target,fresh];
  replace(space,target,{dir,children,sizes:[.5,.5]});
}
// The neighbor takes the room of a pane that goes away.
function removePane(space, target) {
  const parent = parentOf(space.root,target);
  if (!parent) return;
  const at = parent.children.indexOf(target),heir = at ? at-1 : 1;
  parent.sizes[heir] += parent.sizes[at];
  parent.children.splice(at,1);
  parent.sizes.splice(at,1);
  const [rest] = parent.children;
  if (parent.children.length === 1) replace(space,parent,rest);
  return panes(parent.children[Math.max(0,at-1)] ?? rest)[0];
}
// The chat that was used before takes the place of the shown one. used has the last one at the end.
function remove(space, chat, used = []) {
  let home = paneOf(space,chat);
  if (!home) return;
  const at = home.tabs.indexOf(chat);
  home.tabs.splice(at,1);
  if (home.active === chat) {
    home.active = used.findLast(id => home.tabs.includes(id)) ?? home.tabs[Math.min(at,home.tabs.length-1)];
  }
  if (!home.tabs.length) home = removePane(space,home) ?? home;
  if (space.active === chat) space.active = home.active;
}
// The target is a side of a pane, or a place among its tabs. Without either, the chat becomes the last tab.
function insert(space, chat, {pane:target,side,index}) {
  if (side) split(space,target,side,pane([chat]));
  else {
    target.tabs.splice(index ?? target.tabs.length,0,chat);
    target.active = chat;
  }
  space.active = chat;
}
function measure(node, box, found) {
  if (node.tabs) {
    found.panes.push({pane:node,...box});
    return found;
  }
  const row = node.dir === 'row';
  let at = row ? box.x : box.y;
  node.children.forEach((child,index) => {
    const size = node.sizes[index]*(row ? box.w : box.h);
    if (index) found.sashes.push({split:node,index,x:row ? at : box.x,y:row ? box.y : at,length:row ? box.h : box.w,
      room:row ? box.w : box.h});
    measure(child,row ? {...box,x:at,w:size} : {...box,y:at,h:size},found);
    at += size;
  });
  return found;
}
// All places are shares of the workspace, so that a resize of the window needs no code.
const boxes = space => measure(space.root,{x:0,y:0,w:1,h:1},{panes:[],sashes:[]});

// A saved space can name chats that are gone.
function revive(space, known) {
  const copy = structuredClone(space);
  for (const entry of panes(copy.root)) entry.id = 'pane'+(++serial);
  for (const chat of chats(copy)) if (!known(chat)) remove(copy,chat);
  return copy;
}
module.exports = {single,panes,chats,paneOf,remove,insert,boxes,revive};
