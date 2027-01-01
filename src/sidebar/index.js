// One tree per test window. It stands in the window, next to the workspace with the chats.
let state, workspace, shell, folders, displayed;
const mount = document.createElement('div');
mount.id = 'projects';
const view = () => mount.ownerDocument.defaultView;
// The window of the chat in use.
const chat = () => shell.current();
const root = mount.attachShadow({mode:'open'});
root.innerHTML = `<style>${require('sidebar/styles')}${require('agents/row-styles')}${require('sidebar/helper-styles')}${require('sidebar/search-styles')}</style>
  <nav aria-label="Projects and chats">
    <header class="sidebar-head">${require('circus').brand}${require('sidebar/back')}<div class="create"></div></header>
    <div class="finder" role="search"><div class="find-field">${require('action-icons')('find')}<input type="text" placeholder="Search chats…" aria-label="Search chats" title="Search chats" spellcheck="false"><kbd></kbd><button class="icon-button clear" title="Clear (Esc)" aria-label="Clear">${require('cross').cross}</button>
      <button class="icon-button find-options" title="What to search" aria-label="What to search" aria-expanded="false">${require('find-icons').sliders}</button></div>
      <div class="find-note" hidden></div><div class="find-settings" role="group" aria-label="What to search" hidden></div></div>
    <div id="found" aria-label="Found chats"></div>
    <div id="tree"><div id="clowns" hidden></div><div id="list"></div><div id="shelf" hidden></div></div>
    <div id="sections"></div>
    <div id="drag-status" role="status" class="sr-only"></div>
    <div id="news" role="status" class="sr-only"></div>
    <div id="notice" role="status" hidden><span></span><button data-action="undo">Undo</button></div>
    <div id="foot"></div>
  </nav>
  <div id="sidebarEdge" role="separator" aria-orientation="vertical" aria-label="Sidebar width"
    tabindex="0" title="Drag to resize · Double-click to reset"></div>
<dialog aria-labelledby="heading"></dialog>`;
const $ = query => root.querySelector(query);
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
let serial = 0;
// The rows of all windows are in one list, so their IDs never meet. The samples keep their numbers, because the page knows some of them.
const newId = () => shell?.agents ? crypto.randomUUID() : 'n' + (++serial);
function node(type, name, children = [], extra = {}) {
  const item = {id: extra.id ?? newId(), type, name, children, expanded: true, ...extra};
  for (const child of children) child.parent = item;
  return item;
}
const topic = (name, path = '', extra) => node('topic',name,[],{path,parked:false,harness:null,awake:true,...extra});
const group = (name, ...items) => node('group',name,items,{path:''});
function descendants(item) {
  return item.children.flatMap(child => [child, ...descendants(child)]);
}
function isLauncher(item) {
  return item.type === 'topic' && !item.harness && !item.view;
}
// A tab without an agent that opened no view. Like an empty chat, its row is there only while it is on the screen.
const isEmptyTab = item => !!item.view && !item.view.of;
// Nothing was sent from this chat. A reload breaks off a launch, and that chat keeps its row until the user opens it.
function isDraft(item) {
  return isLauncher(item) && !item.launching;
}
function topics(item, parked=false) {
  return descendants(item).filter(child => child.type === 'topic' && child.harness && !child.gone && !isClosedChat(child) && child.parked === parked);
}
function get(id, root = state.root) {
  return [root, ...descendants(root)].find(x => x.id === id);
}
function ancestors(item) {
  const items = [];
  for (let p = item.parent; p; p = p.parent) items.unshift(p);
  return items;
}
function attach(parent, item) {
  item.parent = parent;
  parent.children.push(item);
  parent.expanded = true;
  return item;
}
