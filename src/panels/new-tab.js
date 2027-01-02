// The page of a new tab in the side panel: the views that can open there. A choice takes the place of the page.
const ownColors = require('own-colors'),{chevron} = require('chevron'),{isPhone} = require('phone/index');
const esc = text => String(text).replace(/[&<>"]/g,sign => '&#' + sign.charCodeAt(0) + ';');

const rowHtml = ({name,icon,facts='',menu},composerIcon) =>
  `<button class="view-row"${menu ? ' aria-haspopup="menu"' : ''}>${ownColors(composerIcon(icon))}<span>${esc(name)}</span><small>${esc(facts)}</small>${menu ? chevron() : ''}</button>`;

const styles = `
#docNew {display:flex;flex-direction:column;align-items:center;height:100%;padding:16px 12px;overflow:auto}
#docNew[hidden] {display:none}
/* The rows stand in the middle of the panel, a little above its center. */
#docNew::before {content:'';flex:2}
#docNew::after {content:'';flex:3}
.view-rows {display:flex;flex-direction:column;gap:6px;width:100%;max-width:320px}
.view-row {
  display:flex;align-items:center;gap:10px;flex:none;height:36px;padding:0 12px;border-radius:6px;cursor:pointer;
  background:var(--raised-fill);box-shadow:var(--raised-edge);color:var(--text);font:var(--font-body);
}
.view-row:hover {background:var(--raised-hover)}
.view-row:is(:active,[aria-checked=true]) {background:var(--sunken-fill);box-shadow:var(--sunken-edge)}
.view-row span:not(.ico,.chevron) {flex:1;min-width:0;overflow:hidden;text-align:left;text-overflow:ellipsis;white-space:nowrap}
.view-row .ico,.view-row svg {display:block;flex:none;width:16px;height:16px}
.view-row small {flex:none;color:var(--ink-secondary)}
`;

// The offers can change, so it draws them each time it shows, and with paint(). more() of an offer gives rows below it, see addTabs() in
// extensions/api.js.
function createNewTab({offers,pick,composerIcon}) {
  const view = document.createElement('section');
  view.id = 'docNew';
  view.hidden = true;
  view.innerHTML = `<style>${styles}</style><div class="view-rows" role="group" aria-label="Open in the side panel"></div>`;
  const list = view.querySelector('.view-rows');
  // drawn: the elements of the rows by what they show. The HTML does not tell this, because each copy of an icon has names of its own.
  let rows = [],drawn = new Map();
  const elementOf = html => {
    const box = document.createElement('div');
    box.innerHTML = html;
    return box.firstElementChild;
  };
  list.onclick = event => {
    const row = event.target.closest('.view-row');
    if (!row) return;
    const offer = rows[[...list.children].indexOf(row)];
    if (offer.menu) offer.menu(row,open => pick({name:offer.name,open}));
    else pick(offer);
  };
  list.onkeydown = event => {
    const all = [...list.children],index = all.indexOf(event.target);
    const next = {ArrowUp:index - 1,ArrowDown:index + 1,Home:0,End:all.length - 1}[event.key];
    if (next == null) return;
    event.preventDefault();
    all[(next + all.length) % all.length].focus();
  };
  const current = () => offers.flatMap(offer => [offer,...offer.more?.() ?? []]);
  function paint() {
    rows = current();
    // A row stays in its place while others come and go, so that no press gets lost. Two rows can have one name.
    const all = [...list.children],at = all.indexOf(document.activeElement),next = new Map();
    for (const row of rows) {
      let key = JSON.stringify([row.name,row.icon,!!row.menu]);
      while (next.has(key)) key += ' ';
      next.set(key,drawn.get(key) ?? elementOf(rowHtml({...row,facts:''},composerIcon)));
    }
    drawn = next;
    const now = [...next.values()];
    for (const element of all) if (!now.includes(element)) element.remove();
    now.forEach((element, index) => { if (list.children[index] !== element) list.insertBefore(element,list.children[index] ?? null); });
    if (at >= 0 && !all[at].isConnected) now[Math.min(at,now.length - 1)]?.focus({preventScroll:true});
    rows.forEach(({facts = ''},at) => { list.children[at].querySelector('small').textContent = facts; });
  }
  return {
    view,paint,
    hasRow:name => current().some(row => row.name === name && !row.makesNew),
    show() {
      paint();
      // On a phone no keys go on from there, and the row would look chosen.
      if (!isPhone) list.firstElementChild?.focus({preventScroll:true});
    }
  };
}
module.exports = {createNewTab,rowHtml,styles};
