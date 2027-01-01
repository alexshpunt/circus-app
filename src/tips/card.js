// The card of a tip. Its tint says that Circus teaches here and that nothing waits for the user.
// It never takes the focus by itself.
const actionIcon = require('action-icons');
const {cross} = require('cross');

const head = name => `<span class="tip-head"><span class="ico" aria-hidden="true">${actionIcon('lightbulb')}</span><b>${name}</b>
  <button type="button" class="icon-button" data-tip="close" title="Close this tip" aria-label="Close this tip">${cross}</button></span>`;
const button = (action, name, title) => `<button type="button" class="minibtn" data-tip="${action}" title="${title}">${name}</button>`;

/** tip: one of tips/catalogue.js. textIcon: draws an icon of the text set by its name. */
const tipHtml = ({name,act,gain}, textIcon) => `${head('Tip: ' + name[0].toLowerCase() + name.slice(1))}
  <span class="tip-act">${act(textIcon)}</span><span class="tip-gain">${gain}</span>
  <span class="tip-buttons">${button('never','Don’t show again','Never show this tip')}</span>`;
const goneHtml = () => `${head('This tip will not come again')}
  <span class="tip-buttons">${button('all','All tips…','Open all tips in the settings')}${button('undo','Undo','Let this tip come again')}</span>`;

const css = `
.tip {--tip:light-dark(#7c4ddb,#b79cf5);box-sizing:border-box;display:grid;gap:2px;min-width:0;padding:8px 8px 8px 10px;border:1px solid color-mix(in srgb,var(--tip) 34%,var(--bg));
  border-radius:var(--corner,8px);background:color-mix(in srgb,var(--tip) 11%,var(--bg));color:var(--text);font:var(--font-body);text-align:left;animation:tip-in .16s ease-out}
.tip-head {display:flex;align-items:flex-start;gap:8px;min-width:0}
.tip-head b {flex:1;min-width:0;padding:3px 0;font:var(--font-title);color:color-mix(in srgb,var(--tip) 62%,var(--text))}
.tip-head .ico {flex:none;display:grid;place-items:center;width:16px;height:26px}
.tip-head .ico svg {display:block;width:16px;height:16px}
.tip .tip-head .icon-button {--plate-x:0px;--plate-y:0px;justify-content:center}
.tip :is(.tip-act,.tip-gain) {padding-left:24px;overflow-wrap:anywhere;user-select:text}
.tip-gain {color:var(--ink-secondary)}
.tip-buttons {display:flex;justify-content:flex-end;gap:6px;margin-top:6px}
.tip .minibtn {height:26px;white-space:nowrap}
.tip .minibtn:focus-visible {outline:2px solid var(--focus,var(--accent));outline-offset:-1px}
/* The caps look like the keys on the desk: the lower edge is thicker. */
.key-caps {white-space:nowrap}
.key-caps kbd {display:inline-block;margin:0 2px;padding:0 6px;border:1px solid color-mix(in srgb,var(--text) 28%,var(--bg));border-bottom-width:2px;border-radius:5px;background:var(--bg);color:var(--text);font:var(--font-code)}
.key-caps kbd:first-child {margin-left:0}
.key-caps kbd:last-child {margin-right:0}
.key-caps svg {display:block;width:12px;height:18.7px}
.tip.in-window {margin-top:8px}
.tip.at-button {position:fixed;inset:auto;margin:0;width:min(340px,calc(100vw - 16px));box-shadow:0 6px 20px #0003}
.tip.above-field {margin:0 0 6px}
@keyframes tip-in {from {opacity:0}}
@media (prefers-reduced-motion:reduce) {.tip {animation:none}}
`;
module.exports = {tipHtml,goneHtml,css};
