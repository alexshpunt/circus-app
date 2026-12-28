// The popup of the button: a search over two tabs.
const createEmojiList = require('./emoji-list');
const createGifList = require('./gif-list');
const WIDTH = 344;

/** service: where the GIFs come from, gifs.js or samples.js. */
module.exports = function createPicker(circus, service) {
  const {kit,message} = circus;
  const box = document.createElement('div');
  box.className = 'emoji-box';
  box.innerHTML = `<div class="emoji-tabs" role="tablist" aria-label="What to add">
      <button type="button" role="tab" data-tab="emoji">Emoji</button><button type="button" role="tab" data-tab="gifs">GIFs</button></div>
    <label class="find-field">${kit.icon('find')}<input type="text" spellcheck="false" autocomplete="off"></label>
    <div class="emoji-content" role="tabpanel"></div>`;
  const field = box.querySelector('input'),content = box.querySelector('.emoji-content');
  let popup,tab = 'emoji';
  const lists = {
    emoji:createEmojiList({esc:kit.esc,choose(sign, stays) {
      if (!stays) popup.close();
      message.insert(sign);
      // The message field takes the focus.
      if (stays) field.focus();
    }}),
    gifs:createGifList({kit,service,choose(file) {
      popup.close();
      message.attach([file]);
    }})
  };

  function open(name) {
    lists.gifs.stop();
    tab = name;
    for (const button of box.querySelectorAll('[role=tab]')) {
      const isOwn = button.dataset.tab === tab;
      button.setAttribute('aria-selected',isOwn);
      button.tabIndex = isOwn ? 0 : -1;
    }
    field.placeholder = lists[tab].search;
    field.setAttribute('aria-label',lists[tab].search.replace('…',''));
    content.setAttribute('aria-label',tab === 'emoji' ? 'Emoji' : 'GIFs');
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
      open(tab === 'emoji' ? 'gifs' : 'emoji');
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
    if (!isTile(target) || !name.startsWith('Arrow')) return false;
    const next = lists[tab].next(target,name);
    if (next) next.focus();
    else if (name === 'ArrowUp') field.focus();
    return true;
  }

  box.querySelector('[role=tablist]').onclick = event => {
    const {tab:name} = event.target.dataset;
    if (!name || name === tab) return;
    open(name);
    field.focus();
  };
  field.oninput = () => lists[tab].show(field.value,true);
  return {
    toggle(anchor) {
      if (popup?.isOpen()) return popup.close();
      field.value = '';
      popup = kit.menu({anchor,align:'right',onClose() {
        anchor.setAttribute('aria-expanded','false');
        lists.gifs.stop();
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
