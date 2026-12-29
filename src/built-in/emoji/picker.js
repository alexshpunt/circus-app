// The popup with emoji, and with GIFs in a second tab: a search over what the tabs show.
const WIDTH = 344;

/** lists: {name of the tab: the list}, see emoji-list.js and gif-list.js. One list has no tabs. align: the side of the button. */
module.exports = function createPicker(kit, {lists,align}) {
  const box = document.createElement('div');
  box.className = 'emoji-box';
  box.innerHTML = `<div class="tab-bar emoji-bar"><div class="tab-row" role="tablist" aria-label="What to add"></div></div>
    <label class="find-field">${kit.icon('find')}<input type="text" spellcheck="false" autocomplete="off"></label>
    <div class="emoji-content" role="tabpanel"></div>`;
  const field = box.querySelector('input'),content = box.querySelector('.emoji-content');
  const names = Object.keys(lists);
  const tabs = names.map(name => {
    const element = kit.tabs.createTab({closes:false});
    kit.tabs.nameTab(element,name);
    element.dataset.tab = name;
    return element;
  });
  const row = box.querySelector('.tab-row');
  row.append(...tabs);
  if (tabs.length < 2) {
    box.querySelector('.tab-bar').remove();
    content.setAttribute('role','group');
  }
  let popup,tab = names[0];
  const stop = () => {for (const name of names) lists[name].stop?.()};

  function open(name) {
    stop();
    tab = name;
    for (const element of tabs) kit.tabs.chooseTab(element,element.dataset.tab === tab);
    field.placeholder = lists[tab].search;
    field.setAttribute('aria-label',lists[tab].search.replace('…',''));
    content.setAttribute('aria-label',tab);
    content.replaceChildren(lists[tab].element);
    lists[tab].show(field.value);
  }
  const isTile = element => !!element.closest?.('.emoji-content') && element.matches('[data-sign],.gif-tile');
  const firstTile = () => content.querySelector('[data-sign],.gif-tile');
  /** Returns true when the key was for the popup. */
  function key(event) {
    const {key:name,target} = event;
    if (event.isComposing || !box.contains(target)) return false;
    if (target.matches('[role=tab]') && ['ArrowLeft','ArrowRight'].includes(name)) {
      open(names[(names.indexOf(tab) + 1) % names.length]);
      box.querySelector('[aria-selected=true]').focus();
      return true;
    }
    if (target === field && name === 'ArrowDown') {
      firstTile()?.focus();
      return true;
    }
    if (target === field && name === 'Enter') {
      if (field.value.trim()) firstTile()?.dispatchEvent(new MouseEvent('click',{bubbles:true,shiftKey:event.shiftKey}));
      return true;
    }
    if (lists[tab].key?.(target,name)) return true;
    if (!isTile(target) || !name.startsWith('Arrow')) return false;
    const next = lists[tab].next(target,name);
    if (next) next.focus();
    else if (name === 'ArrowUp') field.focus();
    return true;
  }

  row.onclick = event => {
    const name = event.target.closest('.tab')?.dataset.tab;
    if (!name || name === tab) return;
    open(name);
    field.focus();
  };
  // A group of the emoji shows all of them again.
  content.addEventListener('leave-search',() => {
    field.value = '';
    lists[tab].show('');
  });
  field.oninput = () => lists[tab].show(field.value,true);
  return {
    close:() => popup.close(),
    focus:() => field.focus(),
    toggle(anchor) {
      if (popup?.isOpen()) return popup.close();
      field.value = '';
      popup = kit.menu({anchor,align,onClose() {
        anchor.setAttribute('aria-expanded','false');
        stop();
      },view:{
        className:'emoji-picker',width:WIDTH,key,
        mount(element) {
          element.replaceChildren(box);
          open(tab);
        },
        focus:() => field.focus()
      }});
      anchor.setAttribute('aria-expanded','true');
    }
  };
};
