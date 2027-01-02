// The page of a new tab in the side panel: the views that can open there. A choice takes the place of the page.
const ownColors = require('own-colors'),{chevron} = require('chevron');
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
  let rows = [],drawn;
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
  function paint() {
    rows = offers.flatMap(offer => [offer,...offer.more?.() ?? []]);
    const html = rows.map(row => rowHtml({...row,facts:''},composerIcon)).join('');
    // A row stays while only its facts change, so that no press gets lost.
    if (html !== drawn) {
      const at = [...list.children].indexOf(document.activeElement);
      drawn = html;
      list.innerHTML = html;
      if (at >= 0) list.children[Math.min(at,rows.length - 1)].focus({preventScroll:true});
    }
    rows.forEach(({facts = ''},at) => { list.children[at].querySelector('small').textContent = facts; });
  }
  return {
    view,paint,
    show() {
      paint();
      list.firstElementChild?.focus({preventScroll:true});
    }
  };
}
module.exports = {createNewTab,rowHtml,styles};
