// The emoji in groups, with the favorites and the last used ones first, or those that fit a search. A row of buttons
// above them jumps to a group.
const {groups,find} = require('./find-emoji');
const own = require('./own-emoji');
const createRows = require('./emoji-rows');
const ICONS = {Favorites:'star','Last used':'history',Smileys:'smile',People:'people','Animals and nature':'paw','Food and drink':'food',
  'Travel and places':'planet',Activities:'sport',Objects:'lightbulb',Symbols:'heart',Flags:'flag'};

/** choose(sign, stays): the user pressed an emoji. stays: with Shift, for several in a row. */
module.exports = function createEmojiList({kit,choose}) {
  const {esc} = kit,element = document.createElement('div');
  element.className = 'emoji-list';
  element.innerHTML = `<div class="emoji-groups" role="group" aria-label="Groups">${Object.entries(ICONS).map(([name,icon]) =>
    `<button type="button" class="icon-button" data-group="${name}" title="${name}" aria-label="${name}">${kit.icon(icon)}</button>`).join('')}</div>
    <div class="emoji-scroll"></div>`;
  const [bar,scroller] = element.children,buttons = [...bar.children];
  // jumped: where a press on a group took the list. A short last group does not reach the top.
  let favorites = new Set(),current,jumped;
  const rows = createRows({scroller,tile:({sign,title}) =>
    `<button type="button" data-sign="${sign}" title="${esc(title)}" aria-label="${esc(title)}"${favorites.has(sign) ? ' data-favorite' : ''}><span class="ui-emoji">${sign}</span></button>`});
  const sectionOf = name => scroller.querySelector(`[data-name="${name}"]`);

  function sectionFor(name, emoji) {
    const section = document.createElement('section');
    section.dataset.name = name;
    section.setAttribute('aria-label',name);
    section.innerHTML = `<h3>${name}</h3>`;
    section.append(...rows.blocks(emoji));
    if (name === 'Favorites' && !emoji.length) section.insertAdjacentHTML('beforeend',`<p class="emoji-hint">${document.body.classList.contains('phone') ? 'Hold' : 'Right-click'} an emoji to keep it here.</p>`);
    return section;
  }
  function readFavorites() {
    const emoji = own.favorites();
    favorites = new Set(emoji.map(({sign}) => sign));
    return sectionFor('Favorites',emoji);
  }
  function choosesGroup(name) {
    current = name;
    for (const button of buttons) {
      const isOn = button.dataset.group === name;
      button.setAttribute('aria-pressed',isOn);
      button.tabIndex = isOn || !name && button === buttons[0] ? 0 : -1;
    }
  }
  function look() {
    rows.fillVisible();
    if (scroller.scrollTop === jumped) return;
    jumped = undefined;
    const {top} = scroller.getBoundingClientRect();
    const name = [...scroller.querySelectorAll('section')].findLast(section => section.getBoundingClientRect().top <= top + 8)?.dataset.name;
    if (name !== current) choosesGroup(name);
  }
  function jump(name) {
    // The groups come back after a search.
    if (!sectionOf(name)) element.dispatchEvent(new CustomEvent('leave-search',{bubbles:true}));
    scroller.scrollTop += sectionOf(name).getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    jumped = scroller.scrollTop;
    choosesGroup(name);
    rows.fillVisible();
  }
  function toggleFavorite(tile) {
    const {sign} = tile.dataset,old = sectionOf('Favorites'),isInside = old?.contains(tile),{top} = tile.getBoundingClientRect();
    const next = isInside && (rows.next(tile,'ArrowRight') ?? rows.next(tile,'ArrowLeft')),hadFocus = document.activeElement === tile;
    own.toggleFavorite(sign);
    const section = readFavorites();
    old?.replaceWith(section);
    rows.clean();
    rows.fillVisible();
    for (const one of scroller.querySelectorAll('[data-sign]')) one.toggleAttribute('data-favorite',favorites.has(one.dataset.sign));
    if (!isInside) scroller.scrollTop += tile.getBoundingClientRect().top - top;
    else if (hadFocus) (section.querySelector(`[data-sign="${next?.dataset.sign}"]`) ?? scroller.querySelector('[data-sign]')).focus();
  }

  bar.onclick = event => {
    const name = event.target.closest('button')?.dataset.group;
    if (name) jump(name);
  };
  // The search keeps the focus, so the user can type on.
  bar.onmousedown = event => event.preventDefault();
  scroller.addEventListener('scroll',look,{passive:true});
  scroller.addEventListener('click',event => {
    const {sign} = event.target.closest('[data-sign]')?.dataset ?? {};
    if (!sign) return;
    own.remember(sign);
    choose(sign,event.shiftKey);
  });
  // Also the menu key and Shift+F10.
  scroller.addEventListener('contextmenu',event => {
    event.preventDefault();
    event.stopPropagation();
    const tile = event.target.closest('[data-sign]');
    if (tile) toggleFavorite(tile);
  });
  return {
    element,search:'Search emoji…',
    show(text) {
      const recent = own.recent(),found = text.trim() && find(text),first = readFavorites();
      buttons.find(({dataset}) => dataset.group === 'Last used').disabled = !recent.length;
      if (!found) scroller.replaceChildren(first,...recent.length ? [sectionFor('Last used',recent)] : [],...groups.map(({name,emoji}) => sectionFor(name,emoji)));
      else if (found.length) scroller.replaceChildren(...rows.blocks(found));
      else scroller.innerHTML = `<p class="emoji-note">No emoji for “${esc(text.trim())}”</p>`;
      scroller.scrollTop = 0;
      jumped = undefined;
      rows.clean();
      choosesGroup(found ? undefined : 'Favorites');
      rows.fillVisible();
    },
    next:rows.next,
    /** The arrows in the row of the groups. Returns true when the key was for it. */
    key(target, key) {
      if (!bar.contains(target)) return false;
      if (key === 'ArrowDown') scroller.querySelector(current ? `[data-name="${current}"] [data-sign]` : '[data-sign]')?.focus();
      else if (key === 'ArrowLeft' || key === 'ArrowRight') {
        const enabled = buttons.filter(({disabled}) => !disabled),step = key === 'ArrowRight' ? 1 : -1;
        enabled.at((enabled.indexOf(target) + step) % enabled.length).focus();
      } else return false;
      return true;
    }
  };
};
