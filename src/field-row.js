// A row above the message field with an icon, a name, a note in one line and a place on its right for a number or buttons.
// It opens and shows its content below, or it has only the line. Closed, it looks as the other rows there. Long content
// scrolls inside of it, so the message field stays in view.
const css = `
.field-row {
  margin-bottom:8px;border-radius:6px;overflow:hidden;box-shadow:var(--raised-edge);
  background:linear-gradient(var(--raised-fill) 0 0) var(--bg);color:var(--text);font:var(--font-body);
}
/* In Minimal these rows lie on the page, with a line above each. They stand over the chat, so they have its color and no hole. */
[data-style=Minimal] #main :is(.field-row,.view-row.term-call) {
  margin-bottom:0;border-radius:0;background:var(--bg);box-shadow:none;border-top:1px solid var(--hairline);
}
[data-style=Minimal] #main .field-row {--raised-fill:color-mix(in srgb,var(--text) 5%,var(--bg))}
[data-style=Minimal] #main .view-row.term-call:hover {background:var(--action-hover)}
.field-row>.view-row {list-style:none;background:none;box-shadow:none}
.field-row>.view-row::-webkit-details-marker {display:none}
.field-row>summary:hover {background:var(--raised-hover)}
.field-row>summary:active {background:var(--sunken-fill)}
div.field-row>.view-row:is(:hover,:active) {background:none;box-shadow:none}
div.field-row>.view-row {cursor:default}
#main .field-row>summary:focus-visible {outline-offset:-2px}
.field-row>.view-row>.field-row-name {flex:0 1 auto;max-width:60%}
:is(.field-row>.view-row,.view-row.term-call),:is(.field-row>.view-row,.view-row.term-call) :is(span,small) {font:var(--font-body)}
.field-row>.view-row>.chevron {flex:none;margin-left:-3px;overflow:visible}
.field-row>.view-row>small {flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.field-row>.view-row>.field-row-end {flex:none;display:flex;align-items:center;gap:4px;overflow:visible}
/* A button of 26px in the row of 36px has the same gap on all sides. */
.field-row>.view-row:has(>.field-row-end>button) {padding-right:5px}
.field-row-end>.icon-button {--plate-x:0px;--plate-y:0px}
.field-row-end:empty {display:none}
.field-row-content {
  box-sizing:border-box;max-height:min(230px,30vh);padding:8px 12px 10px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;
  border-top:1px solid var(--hairline);overflow-wrap:anywhere;user-select:text;
}
`;

/**
 * opens: false for a row without content. Returns {element, end, content, show()}. end: the place on the right of the row.
 * content: what the row opens. show({icon, name, note}) changes the row in place, so it stays open and keeps the focus.
 * icon: the HTML of an icon.
 */
function createFieldRow({opens = true} = {}) {
  const {chevron} = require('chevron');
  const tag = opens ? 'summary' : 'div',element = document.createElement(opens ? 'details' : 'div');
  element.className = 'field-row';
  element.innerHTML = `<${tag} class="view-row"><span class="ico"></span><span class="field-row-name"></span>${opens ? chevron() : ''}<small></small><span class="field-row-end"></span></${tag}>${opens ? '<div class="field-row-content"></div>' : ''}`;
  const [row,content] = element.children,[iconPlace,namePlace] = row.children,notePlace = row.querySelector('small'),end = row.lastElementChild;
  let drawn;
  return {element,end,content,show({icon,name,note = ''}) {
    if (icon !== drawn) iconPlace.innerHTML = require('own-colors')(drawn = icon);
    if (namePlace.textContent !== name) namePlace.textContent = name;
    if (notePlace.textContent !== note) notePlace.textContent = note;
    row.title = [name,note].filter(Boolean).join(': ');
  }};
}
module.exports = {createFieldRow,css};
