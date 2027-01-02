// Search in the side panel: Ctrl+F in the tab in use, Ctrl+Shift+F and the button in all tabs.
const createBar = require('panel-find/bar'),createList = require('panel-find/list');
const {readView} = require('panel-find/parts');

/**
 * area: the main element of the chat. layer: lies over the views. button: opens the list. tabs(): the open ones,
 * [{key, name, icon, view}]. sources: a set of {owns(key), name, read()}, see addToSearch() in panels.js. current(): the
 * key of the tab in use. room(key, height): the view of the tab makes room at its top. focusTab(): the focus goes to the view.
 */
module.exports = function createPanelFind({area,layer,button,holds,tabs,sources,current,room,focusTab,openTab,esc,searchAll}) {
  document.head.append(Object.assign(document.createElement('style'),{textContent:require('panel-find/styles')}));
  button.innerHTML = require('find-icons').panel;
  const tabOf = key => tabs().find(tab => tab.key === key);
  const bar = createBar({layer,viewOf:key => tabOf(key).view,nameOf:key => tabOf(key)?.name ?? '',place:room,leave:focusTab,searchAll:text => openAll(text)});
  const plain = {name:'The open tabs',read:() => tabs().filter(({key}) => ![...sources].some(({owns}) => owns(key)))
    .map(({key,name,icon,view}) => ({name,icon,lines:() => readView(view),open:() => openTab(key)}))};
  const list = createList({layer,esc,searchAll,leave:focusTab,sources:() => [plain,...[...sources].map(source => ({...source,isHere:source.owns(current())}))],openedTab(text) {
    if (tabOf(current())) bar.open(current(),text);
  },closed:() => button.setAttribute('aria-expanded',false)});
  // A press on a text gives the focus to nothing, but the user works there.
  let pressed = document.body;
  document.addEventListener('pointerdown',({target}) => {pressed = target},true);

  function openAll(text) {
    const chosen = String(getSelection()).trim(),from = text ?? (chosen && !chosen.includes('\n') ? chosen : undefined);
    bar.hide();
    button.setAttribute('aria-expanded',true);
    list.open(from);
  }
  button.onclick = () => list.isOpen() ? list.shut() : openAll();
  return {
    /** Whether a key at this place belongs to the side panel. */
    holds:target => !!current() && area.ownerDocument === target.ownerDocument && holds(target === document.body ? pressed : target),
    openAll,
    /** Opens a thing of a view by its ID, as a press in the list does. Resolves with false when the view does not have it. */
    async openThing(name, id) {
      const source = [...sources].find(source => source.name === name),thing = (await source?.read() ?? []).find(thing => thing.id === id);
      await thing?.open();
      return !!thing;
    },
    openTab() {
      if (list.isOpen()) return openAll();
      // A new tab has nothing to search, and the draft has only what the user writes now.
      if (['docNew','draft'].includes(current())) openAll();
      else bar.open(current());
    },
    /** The panel shows this tab now, or nothing. */
    shows(key, shown) {
      if (!key) list.hide();
      if (bar.key() && !shown.includes(bar.key())) bar.hide();
    }
  };
};
