// The one menu of rows over the window: the menus of the right button and the menu under a button. It needs no page
// of a chat, so it also works in the window around the chats. The rules of its look are in docs/menus.md.
const sheet = require('phone/sheet'),{isPhone} = require('phone/index');
const escape = text => String(text).replace(/[&<>"]/g,char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[char]);

// The object of the menu. Its row lies under the menu, so the menu names it.
const headOf = ({head,icon = '',note = '',color}) => `<div class="menu-head" aria-hidden="true" ${color ? `style="--tint:${color}"` : ''}>
  ${icon}<span class="title">${escape(head)}</span><span class="value">${escape(note)}</span></div>`;
// The end of a path says more than its start, so a long one loses its start.
const pathOf = (path,classes) => `<span class="${classes} path" title="${escape(path)}"><bdi dir="ltr">${escape(path)}</bdi></span>`;
const nameOf = (name,isPath) => isPath ? pathOf(name,'main name') : `<span class="main name">${escape(name)}</span>`;
const rowOf = ({name,icon,key = '',value = '',later,path,title,off,danger,chosen,isPath},n) => `<button class="pop-row${off ? ' off' : ''}${danger ? ' danger' : ''}" role="${chosen === undefined ? 'menuitem' : 'menuitemradio'}" ${chosen === undefined ? '' : `aria-checked="${chosen}"`} data-n="${n}" ${title ? `title="${escape(title)}"` : ''} ${off ? 'disabled' : ''}>
  ${icon ? `<span class="mark">${icon}</span>` : ''}${nameOf(name,isPath)}${path ? pathOf(path,'value') : `<span class="${value || later ? 'value' : 'key'}">${escape(value || key)}</span>`}</button>`;

/**
 * open(items,place,from): place puts the menu on the screen. An item is one of
 * {name,icon,key,value,later,path,title,off,danger,chosen,run}: a row. value is what is set now, later() promises a value that is not known yet, path is the same as a path, title is a tooltip for what the name cannot say, danger marks a row that deletes,
 * chosen is true or false in a list where one row is always set, isPath marks a name that is a path;
 * {head,icon,note,color}: the object of the menu, only as the first one;
 * {}: a line.
 */
module.exports = function createRowMenu({root,name}) {
  const menu = document.createElement('div');
  menu.className = 'pop row-menu ' + name;
  menu.setAttribute('role','menu');
  if (isPhone) menu.tabIndex = -1;
  root.append(menu);
  let items,button,before,isOpen = false;
  const rows = () => [...menu.querySelectorAll('button:enabled')];

  function draw(list) {
    items = list;
    menu.innerHTML = items.map((item,n) => item.head ? headOf(item) : item.name ? rowOf(item,n)
      : '<div class="pop-sep" role="separator"></div>').join('');
    if (items[0].head) menu.setAttribute('aria-label',items[0].head);
    else menu.removeAttribute('aria-label');
    return menu;
  }
  // Without an answer the row stays as it is. A press on it says why.
  function fill(place) {
    for (const [n,{later}] of items.entries()) {
      if (!later) continue;
      const value = menu.querySelector(`[data-n="${n}"] .value`);
      later().then(text => {
        // The menu can be closed by now, or open with other rows.
        if (!value.isConnected) return;
        value.textContent = text;
        place(menu);
      },() => {});
    }
  }
  function open(list,place,from) {
    close();
    button = from;
    before = from ?? menu.getRootNode().activeElement ?? menu.ownerDocument.activeElement;
    // The focus can be in a tree inside this one, such as the sidebar.
    while (before?.shadowRoot?.activeElement) before = before.shadowRoot.activeElement;
    draw(list);
    button?.setAttribute('aria-expanded','true');
    menu.classList.add('show');
    isOpen = true;
    const put = isPhone ? () => sheet.open(menu,leave) : place;
    put(menu);
    fill(put);
    // No row of a sheet has a mark before a finger touches it.
    if (isPhone) menu.focus({preventScroll:true});
    else (rows().find(row => row.getAttribute('aria-checked') === 'true') ?? rows()[0]).focus({preventScroll:true});
  }
  function close() {
    if (!isOpen) return;
    isOpen = false;
    sheet.close(menu);
    button?.setAttribute('aria-expanded','false');
    menu.classList.remove('show');
    // The gradients of an icon have fixed names. In a hidden menu they would take the color from the same icon elsewhere.
    menu.replaceChildren();
  }
  // The focus goes back first. If its row went away with the focus, a card around the menu would close too.
  function leave() {
    before?.focus?.({preventScroll:true});
    close();
  }
  menu.addEventListener('click',event => {
    const row = event.target.closest('button:enabled');
    if (!row) return;
    leave();
    items[row.dataset.n].run();
  });
  root.addEventListener('pointerdown',event => {
    // The button can be in a tree of its own, where target is only the host.
    const path = event.composedPath();
    if (isOpen && !path.includes(button) && !path.includes(menu)) leave();
  });
  // A press in a chat, which is a page of its own.
  menu.addEventListener('focusout',({relatedTarget}) => {
    if (!menu.contains(relatedTarget) && !button?.matches(':active')) close();
  });
  menu.addEventListener('pointermove',event => event.target.closest('button:enabled')?.focus({preventScroll:true}));
  menu.addEventListener('contextmenu',event => event.preventDefault());
  menu.addEventListener('keydown',event => {
    const all = rows(),step = {ArrowDown:1,ArrowUp:-1}[event.key];
    if (step) all[(all.indexOf(event.target) + step + all.length) % all.length].focus();
    else if (event.key === 'Escape') leave();
    else return;
    event.preventDefault();
    event.stopPropagation();
  });
  return {draw,open,close,isOpen:() => isOpen};
};
// The first rules are those of the popups in kit.css. The sidebar has a tree of its own without them.
module.exports.css = `
.row-menu {position:fixed;z-index:50;display:none;box-sizing:border-box;background:var(--composer);box-shadow:var(--raised-edge),0 8px 26px var(--lift),0 2px 6px var(--lift)}
.row-menu.show {display:block}
/* A long menu in a low window scrolls, so that its last row stays in reach. */
.row-menu {max-height:calc(100vh - 12px);overflow-y:auto}
.row-menu .pop-row {display:flex;align-items:center;gap:10px;box-sizing:border-box;min-width:0;min-height:0;border:0;border-radius:6px;background:none;cursor:pointer}
.row-menu .main {flex:1;min-width:0}
.row-menu .name {overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:inherit}
.row-menu .path {direction:rtl;text-align:left}
.row-menu .pop-sep {height:1px;background:var(--divider)}
.row-menu {width:max-content;min-width:216px;max-width:min(320px,calc(100vw - 12px));padding:4px;border-radius:10px;
  font:var(--font-body);color:var(--text);animation:menu-in 90ms ease-out}
@keyframes menu-in {from {opacity:0}}
@media (prefers-reduced-motion:reduce) {.row-menu {animation:none}}
/* The band reaches the edges of the menu and takes the color of the object. Its name never makes the menu wider. */
.menu-head {display:flex;align-items:center;gap:10px;box-sizing:border-box;contain:inline-size;height:34px;margin:-4px -4px 4px;padding:0 12px;
  border-radius:10px 10px 0 0;border-bottom:1px solid var(--divider);cursor:default;
  background:color-mix(in srgb,var(--tint,var(--well)) 12%,transparent)}
.menu-head:not([style]) {background:color-mix(in srgb,var(--well) 5%,transparent)}
.menu-head .title {flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:var(--strong,600)}
.row-menu .pop-row {width:100%;height:30px;padding:0 8px;font:inherit;color:inherit;text-align:left;outline:none}
.row-menu .pop-row + .pop-row {margin-top:2px}
.row-menu .pop-row:hover {background:none}
.row-menu .pop-row:focus {background:var(--raised-hover);box-shadow:var(--raised-edge)}
.row-menu .pop-row:is(:active:enabled,[aria-checked=true]) {background:var(--sunken-fill);box-shadow:var(--sunken-edge)}
.row-menu .pop-row[aria-checked=true] {font-weight:var(--strong,600)}
.row-menu .pop-row[aria-checked=true]:focus-visible {outline:1px solid var(--row-focus);outline-offset:-2px}
.row-menu .pop-row.off {color:var(--muted);cursor:default}
.row-menu .pop-row.danger:enabled {color:var(--err)}
.row-menu .value {max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted)}
.row-menu :is(.value,.key) {font:var(--font-small)}
.row-menu .value:empty,.row-menu .key:empty {display:none}
.row-menu .pop-sep {margin:4px}
/* An icon can come from any set. It always has the box of 16px. */
.row-menu .mark {display:grid;place-items:center;flex:none;width:16px;height:16px}
.row-menu :is(svg,.harness,.project-icon) {flex:none;width:16px;height:16px}
/* It also opens over the preview of a picture. */
.row-menu.picture-menu {z-index:200;min-width:150px}
.picture-menu:not([hidden]) {display:block}
`;
