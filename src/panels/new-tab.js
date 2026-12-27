// The page of a new tab in the side panel: the views that can open there. A choice takes the place of the page.
const ownColors = require('own-colors');
const esc = text => String(text).replace(/[&<>"]/g,sign => '&#' + sign.charCodeAt(0) + ';');

const rowHtml = ({name,icon,facts=''},composerIcon) =>
  `<button class="view-row">${ownColors(composerIcon(icon))}<span>${esc(name)}</span><small>${esc(facts)}</small></button>`;

const styles = `
#docNew {display:flex;flex-direction:column;align-items:center;height:100%;padding:16px 12px;overflow:auto}
#docNew[hidden] {display:none}
/* The rows stand in the middle of the panel, a little above its center. */
#docNew::before {content:'';flex:2}
#docNew::after {content:'';flex:3}
.view-rows {display:flex;flex-direction:column;gap:6px;width:100%;max-width:320px}
.view-row {
  display:flex;align-items:center;gap:10px;flex:none;height:36px;padding:0 12px;border-radius:6px;cursor:pointer;
  background:var(--raised-fill);box-shadow:var(--raised-edge);color:var(--text);font:13.2px/19px 'Segoe UI',system-ui,sans-serif;
}
.view-row:hover {background:var(--raised-hover)}
.view-row:is(:active,[aria-checked=true]) {background:var(--sunken-fill);box-shadow:var(--sunken-edge)}
.view-row span:not(.ico) {flex:1;min-width:0;overflow:hidden;text-align:left;text-overflow:ellipsis;white-space:nowrap}
.view-row .ico,.view-row svg {display:block;flex:none;width:16px;height:16px}
.view-row small {flex:none;color:var(--ink-secondary);font-size:12px}
`;

// The offers can change, so it draws them each time it shows, and with paint().
function createNewTab({offers,pick,composerIcon}) {
  const view = document.createElement('section');
  view.id = 'docNew';
  view.hidden = true;
  view.innerHTML = `<style>${styles}</style><div class="view-rows" role="group" aria-label="Open in the side panel"></div>`;
  const list = view.querySelector('.view-rows');
  list.onclick = event => {
    const row = event.target.closest('.view-row');
    if (row) pick(offers[[...list.children].indexOf(row)]);
  };
  list.onkeydown = event => {
    const rows = [...list.children],index = rows.indexOf(event.target);
    const next = {ArrowUp:index - 1,ArrowDown:index + 1,Home:0,End:rows.length - 1}[event.key];
    if (next == null) return;
    event.preventDefault();
    rows[(next + rows.length) % rows.length].focus();
  };
  function paint() {
    list.innerHTML = offers.map(offer => rowHtml(offer,composerIcon)).join('');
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
