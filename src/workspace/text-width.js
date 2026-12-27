// The three dots after the name of a chat: how wide the text of the chats is. All chats and windows have one width.
const createRowMenu = require('row-menu');
const KEY = 'circus.text-width';
const names = {wide:'Wide Text',medium:'Medium Text',narrow:'Narrow Text'};

/** root: the place of the menu. page: the window with the storage. changed: runs after another choice. */
module.exports = function createTextWidth({root,page,changed}) {
  const menu = createRowMenu({root,name:'width-menu'});
  let width = 'wide';
  width = stored();

  function stored() {
    // A page in a sandbox has no storage.
    try {
      const value = page.localStorage.getItem(KEY);
      return value in names ? value : 'wide';
    } catch {return width}
  }
  function set(next) {
    width = next;
    try {page.localStorage.setItem(KEY,width)} catch {}
    changed();
  }
  // Another window changed it.
  page.addEventListener('storage',({key}) => {
    if (key !== KEY) return;
    width = stored();
    changed();
  });

  function toggle(button) {
    if (menu.isOpen()) return menu.close();
    menu.open(Object.entries(names).map(([value,name]) => ({name,chosen:value === width,run:() => set(value)})),element => {
      const {left,bottom} = button.getBoundingClientRect(),room = root.getBoundingClientRect();
      element.style.top = bottom - room.top + 'px';
      element.style.left = Math.max(6,Math.min(left - room.left,room.width - element.offsetWidth - 6)) + 'px';
    },button);
  }
  return {
    get value() {return width},
    button() {
      const button = document.createElement('button');
      button.className = 'icon-button';
      button.title = 'Text width';
      button.setAttribute('aria-label','Text width');
      button.setAttribute('aria-haspopup','menu');
      button.setAttribute('aria-expanded','false');
      button.innerHTML = require('more-icon');
      button.onclick = () => toggle(button);
      return button;
    }
  };
};
