// What every row of tabs does, as in browsers and VS Code: the tabs of the chats and the tabs of a side panel.
// The middle button closes, the wheel scrolls, the right button opens a menu. The keys are in tabs/keys.
const createRowMenu = require('row-menu');
const atPointer = require('at-pointer');

/**
 * area: the element around the rows. root: the place of the menu. selector and strip: a tab and its row.
 * rowOf(id) and current() give {tabs,active}. order() gives the tabs of all panes. menu(id,rows) gives the menu of a
 * tab, from the rows that every tab has. Its row with the id renameRow also takes the key for a new name.
 */
module.exports = function createTabs({area,root,page = window,selector,strip,idOf,rowOf,current,order,
  closable = () => true,select,focus,close,open,repaint,reopen,canReopen,menu:menuOf = (id,rows) => rows}) {
  const menu = createRowMenu({root,name:'tab-menu'});
  const tabAt = event => event.target.closest?.(selector);
  const shut = id => {if (closable(id)) close(id)};

  // The kept tab comes to the front before the shown one goes.
  function closeAll(ids,kept) {
    if (ids.includes(rowOf(kept).active)) select(kept);
    ids.forEach(shut);
  }
  function step(tabs,active,by) {
    const next = tabs[(tabs.indexOf(active) + by + tabs.length) % tabs.length];
    if (next !== active) select(next);
  }
  function move({tabs,active},by) {
    const at = tabs.indexOf(active),to = at + by;
    if (tabs[to] === undefined) return;
    tabs.splice(to,0,...tabs.splice(at,1));
    repaint();
  }
  function run({name,by,index}) {
    const row = current();
    if (name === 'reopen') return canReopen() && reopen();
    if (name === 'open') return open(row);
    if (name === 'close') return shut(row.active);
    if (name === 'step') return step(order(),row.active,by);
    if (name === 'move') return move(row,by);
    // The last key goes to the last tab.
    const next = index === 8 ? row.tabs.at(-1) : row.tabs[index];
    if (next !== undefined && next !== row.active) select(next);
  }

  function showMenu(event) {
    const tab = tabAt(event);
    if (!tab) return;
    event.preventDefault();
    const id = idOf(tab),{tabs} = rowOf(id),others = tabs.filter(other => other !== id),right = tabs.slice(tabs.indexOf(id) + 1);
    const items = menuOf(id,[
      {name:'Close',key:require('shortcuts').key('closeTab'),off:!closable(id),run:() => shut(id)},
      {name:'Close Others',off:!others.length,run:() => closeAll(others,id)},
      {name:'Close to the Right',off:!right.length,run:() => closeAll(right,id)},
      {},
      {name:'Reopen Closed Tab',key:require('shortcuts').key('reopenTab'),off:!canReopen(),run:reopen}
    ]);
    if (items.some(({name,off}) => name && !off)) menu.open(items,element => atPointer(element,{x:event.clientX,y:event.clientY,page}));
  }
  function pressKey(event) {
    const tab = tabAt(event);
    if (!tab || event.ctrlKey || event.altKey || event.metaKey) return;
    const {tabs,active} = rowOf(idOf(tab)),at = tabs.indexOf(active);
    if (require('shortcuts').command(event) === 'renameRow') {
      const rename = menuOf(idOf(tab),[]).find(({id,off}) => id === 'renameRow' && !off);
      if (!rename) return;
      event.preventDefault();
      return rename.run();
    }
    if (event.key === 'Delete') {
      event.preventDefault();
      return shut(idOf(tab));
    }
    const next = {ArrowLeft:at - 1,ArrowRight:at + 1,Home:0,End:tabs.length - 1}[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const id = tabs[(next + tabs.length) % tabs.length];
    if (id !== active) select(id);
    focus(id);
  }

  // Without this, the middle button starts to scroll the row instead.
  area.addEventListener('mousedown',event => {if (event.button === 1 && tabAt(event)) event.preventDefault()});
  area.addEventListener('auxclick',event => {
    const tab = event.button === 1 && tabAt(event);
    if (!tab) return;
    event.preventDefault();
    // On Linux the browser puts the selected text into the field with the focus right after the press. To close a tab can give the
    // focus to a terminal, so it waits.
    const id = idOf(tab);
    setTimeout(() => shut(id));
  });
  area.addEventListener('wheel',event => {
    const row = !event.ctrlKey && event.target.closest?.(strip);
    if (row) row.scrollLeft += event.deltaX || event.deltaY;
  },{passive:true});
  area.addEventListener('contextmenu',showMenu);
  area.addEventListener('keydown',pressKey);
  return {run,reopen,canReopen,canClose:() => !!current() && closable(current().active)};
};
