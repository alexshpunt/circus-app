// The small squares to choose an icon or a color from: in the panel of a chat, in the cards of the sidebar and in the
// window of a new project. A place sets --look-columns when its row does not have eight squares.
module.exports = `${require('no-color')}
.look-choices {display:grid;grid-template-columns:repeat(var(--look-columns,8),minmax(0,1fr));gap:4px}
.look-choices > div {display:contents}
.look-choices :is(label,button) {position:relative;display:grid;place-items:center;height:32px;min-width:0;margin:0;padding:0;border-radius:6px;background:none;box-shadow:none;cursor:pointer}
.look-choices :is(label,button):hover,.look-choices .look-more[aria-expanded=true] {background:var(--hover)}
.look-choices label:has(:checked) {background:var(--sunken-fill);box-shadow:var(--sunken-edge)}
.look-choices :is(label:has(:focus-visible),button:focus-visible) {outline:1px solid var(--row-focus);outline-offset:-2px}
.look-choices input {position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
.look-choices span {width:16px;height:16px;border-radius:50%}
.look-choices .look-more {color:var(--ink-secondary)}
.look-more svg {width:var(--action-icon);height:var(--action-icon)}
.look-extra:not([hidden]) {display:grid;gap:4px;margin-top:4px;padding-top:8px;border-top:1px solid var(--hairline)}
`;
