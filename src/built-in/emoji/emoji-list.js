// The emoji in groups, with the last used ones first, or those that fit a search.
const {groups,find,of} = require('./find-emoji');
const KEY = 'circus.emoji.recent',RECENT = 18,COLUMNS = 9;

function readRecent() {
  try { return JSON.parse(localStorage.getItem(KEY)).map(of).filter(Boolean); } catch { return []; }
}
function remember(sign) {
  const signs = [sign,...readRecent().map(one => one.sign).filter(other => other !== sign)].slice(0,RECENT);
  // A full or closed storage only means that Circus does not remember it.
  try { localStorage.setItem(KEY,JSON.stringify(signs)); } catch {}
}

/** choose(sign, stays): the user pressed an emoji. stays: with Shift, for several in a row. */
module.exports = function createEmojiList({esc,choose}) {
  const element = Object.assign(document.createElement('div'),{className:'emoji-list'});
  const tiles = emoji => emoji.map(({sign,title}) => `<button type="button" data-sign="${sign}" title="${esc(title)}" aria-label="${esc(title)}">${sign}</button>`).join('');
  const section = (name, emoji) => `<section aria-label="${name}"><h3>${name}</h3><div class="look-choices">${tiles(emoji)}</div></section>`;

  element.addEventListener('click',event => {
    const {sign} = event.target.closest('[data-sign]')?.dataset ?? {};
    if (!sign) return;
    remember(sign);
    choose(sign,event.shiftKey);
  });
  return {
    element,search:'Search emoji…',
    show(text) {
      const recent = readRecent(),found = text.trim() && find(text);
      element.innerHTML = !found ? (recent.length ? section('Last used',recent) : '') + groups.map(({name,emoji}) => section(name,emoji)).join('')
        : found.length ? `<div class="look-choices">${tiles(found)}</div>` : `<p class="emoji-note">No emoji for “${esc(text.trim())}”</p>`;
      element.scrollTop = 0;
    },
    /** The next tile for an arrow key. Up from the first row leaves the list. */
    next(tile, key) {
      const all = [...element.querySelectorAll('[data-sign]')],at = all.indexOf(tile);
      if (key === 'ArrowLeft') return all[at - 1];
      if (key === 'ArrowRight') return all[at + 1];
      const row = [...tile.parentElement.children],column = row.indexOf(tile) % COLUMNS,step = key === 'ArrowDown' ? 1 : -1;
      const inside = row[row.indexOf(tile) + step * COLUMNS];
      if (inside) return inside;
      // The last row of a group can be short.
      if (step > 0 && Math.floor(row.indexOf(tile) / COLUMNS) < Math.floor((row.length - 1) / COLUMNS)) return row.at(-1);
      const sections = [...element.querySelectorAll('.look-choices')],other = sections[sections.indexOf(tile.parentElement) + step]?.children;
      if (!other) return;
      const start = step > 0 ? 0 : Math.floor((other.length - 1) / COLUMNS) * COLUMNS;
      return other[Math.min(start + column,other.length - 1)];
    }
  };
};
