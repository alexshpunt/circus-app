// The settings in the place of the chats. Without the sidebar a narrow window has the sections above the chosen one.
const CARDS = ':is(.settings-card,.settings-agents,.providers-list,.password-list,.mcp-list)';
const ROW = ':not([hidden])';

module.exports = `${require('settings/themes').css}${require('settings/examples').css}${require('find-field')}
#settings .page-head.nested .page-back {display:grid}
#settings .page-head h1 {min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#settings .page-head .breadcrumbs {max-width:65%}
/* The sidebar of the window has the sections. */
.sections-outside #settings .settings-body>nav {display:none}
.sections-outside .settings-body.settings-body {grid-template:minmax(0,1fr)/minmax(0,1fr)}
.settings-body {flex:1;min-height:0;display:grid;grid-template-columns:clamp(160px,24cqi,220px) minmax(0,1fr)}
#settings .settings-body>nav {padding:12px 8px;border-right:1px solid var(--divider)}
#settings .settings-body>nav h2 {margin:0;padding:0 8px 4px;font:var(--font-body);color:var(--muted)}
#settings .settings-body>nav button+h2 {margin-top:12px}
#settings .settings-body>nav button {width:100%;height:32px;font:inherit;text-align:left}
.settings-page {min-height:0;overflow-y:auto;scrollbar-gutter:stable;overscroll-behavior:contain;padding:20px 20px 32px}
.settings-page>div {display:grid;gap:12px;max-width:640px;margin-inline:auto}
.settings-page :is(h2,h3,p,ul) {margin:0}
.settings-page h2 {font:var(--font-title)}
.settings-page h3 {font:var(--font-body);font-weight:var(--strong,600)}
.settings-page p {color:var(--ink-secondary)}
.settings-switch {display:flex;align-items:center;gap:8px;min-height:32px;cursor:pointer}
.settings-switch input {flex:none;width:16px;height:16px;margin:0;accent-color:var(--chosen-ink);cursor:pointer}
/* Many switches, each with an example of what it takes away. */
.settings-with-examples>label {display:grid;grid-template-columns:16px minmax(0,1fr) minmax(0,300px)}
.settings-with-examples .example {transition:opacity .15s}
.settings-with-examples .minibtn {justify-self:start}
.settings-with-examples .in-sidebar {overflow:visible;box-shadow:none;background:none}
.settings-parts {display:grid;gap:12px}
.settings-parts[hidden] {display:none}
.settings-with-examples label:has(input:not(:checked))>.example {opacity:.35}
.settings-row .icon-button {align-self:center}
/* A button that shows a choice and opens the menu with the others. It is as wide as its longest value (pick.js), up to a limit. */
.settings-pick.settings-pick {display:flex;align-items:center;gap:8px;max-width:min(240px,100%);height:32px;padding:0 10px;text-align:left}
.settings-value {min-width:0;white-space:nowrap}
.settings-value>span:first-child {display:block;overflow:hidden;text-overflow:ellipsis}
.settings-value>[aria-hidden] {display:grid;height:0;overflow:hidden;visibility:hidden}
.settings-pick>.chevron {margin-left:auto}
.settings-pick small {margin-left:8px;color:var(--muted)}
.settings-field {display:grid;gap:4px}
.settings-field[hidden] {display:none}
.settings-field>span {color:var(--muted)}
.settings-field :is(textarea:not(.answer-input),input) {
  display:block;box-sizing:border-box;width:100%;max-height:50vh;margin:0;padding:8px;border:0;border-radius:var(--corner,6px);resize:none;field-sizing:content;
  background:var(--sunken-fill);box-shadow:var(--sunken-edge);color:inherit;font:inherit;outline:none;
}
#settings :is(input,button):focus-visible {outline:1px solid var(--row-focus);outline-offset:-1px}
#settings :is(textarea:not(.answer-input),input:where([type=text],[type=password],:not([type]))):focus-visible {outline:var(--field-outline);outline-offset:-1px}
.settings-actions {display:flex;justify-content:flex-end;gap:8px}
.settings-facts {display:grid;grid-template-columns:max-content minmax(0,1fr);gap:4px 16px;margin:0}
.settings-facts dt {color:var(--muted)}
.settings-facts dd {margin:0;overflow-wrap:anywhere;user-select:text}
.settings-page .settings-error {color:var(--err);white-space:pre-line;overflow-wrap:anywhere;user-select:text}
.settings-page p:empty {display:none}
.settings-agents>li {display:grid;gap:8px}
.settings-page .settings-codemode label.settings-agent {min-height:32px}
.settings-agent {display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.settings-agent .who {display:flex;align-items:center;gap:8px;flex:1 1 120px;min-width:0;font-weight:var(--strong,600)}
.settings-agent .minibtn {display:inline-flex;align-items:center;gap:6px;max-width:100%}
.settings-agent .minibtn[hidden] {display:none}
.settings-agent .minibtn>span:first-child {overflow:hidden;text-overflow:ellipsis}
#settings :is(.minibtn,.mainbtn):disabled {opacity:.5;cursor:default}
/* The page of one agent is built of parts, and the gaps of the page go through them. */
.settings-agent-part,.settings-providers {display:contents}
.settings-providers[hidden] {display:none}
.settings-agent-page.is-adding>.settings-agent-part {display:none}
.providers-view {display:grid;gap:12px}
.provider-who>.provider-name {overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:var(--strong,600)}
.provider-code {font:var(--font-title);font-family:var(--code-family,monospace);letter-spacing:.08em;user-select:text}
/* The field shows the focus, not the input in it. */
#settings .find-field input:focus-visible {outline:none}
/* The place that the search of the sidebar found. */
.settings-page .settings-found {border-radius:4px;background:#ffe39a80;box-shadow:0 0 0 4px #ffe39a80;transition:background .3s,box-shadow .3s}
@container (max-width:680px) {
  .settings-body {grid-template:auto minmax(0,1fr)/minmax(0,1fr)}
  #settings .settings-body>nav {display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding:4px 8px;border-right:0;border-bottom:1px solid var(--divider)}
  #settings .settings-body>nav h2,#settings .settings-body>nav button+h2 {margin:0;padding:0 4px}
  #settings .settings-body>nav button {width:auto;white-space:nowrap}
}
@container (max-width:480px) {
  .settings-agent:not(.settings-switch) .who {flex-basis:100%}
  .settings-with-examples>label {grid-template-columns:16px minmax(0,1fr)}
  .settings-with-examples :is(.example,.minibtn) {grid-column:2}
}
/* The one layout of all pages: a title, one line about it and groups. A group is a heading, with the action for its
   whole list on the right, and one card of rows. A row has its name and a note on the left and its controls on the right.
   What a row asks for, such as a login or a key, unfolds inside it, with the buttons on the right and the main one last. */
.settings-page>div {grid-template-columns:minmax(0,1fr)}
.settings-note {min-width:0;overflow-wrap:anywhere;text-align:right}
.settings-page h2+p {color:var(--muted)}
.settings-page a {color:var(--panel-accent);text-underline-offset:3px}
.settings-page [hidden] {display:none!important}
.settings-head {display:flex;flex-wrap:wrap;align-items:center;gap:4px;min-height:32px;margin-top:8px}
.settings-page .settings-head h3 {flex:1;margin:0}
.settings-page h3 {margin-top:8px}
.settings-page ${CARDS} {display:block;margin:0;padding:0;list-style:none;border-radius:var(--corner,8px);background:var(--raised-fill);box-shadow:var(--raised-edge)}
.settings-page ${CARDS}:not(:has(>${ROW})) {display:none}
[data-style=Minimal] .settings-page ${CARDS} {border-radius:0;background:none;box-shadow:none;border-block:1px solid var(--divider)}
.settings-page ${CARDS}>${ROW} {box-sizing:border-box;min-height:48px;padding:var(--control-gap,8px) 12px}
.settings-page ${CARDS}>${ROW}~${ROW} {border-top:1px solid var(--divider)}
.settings-page p.settings-foot {margin-top:-4px;color:var(--muted)}
/* A row: what it is, then its controls, then what unfolds below them. */
.settings-page .settings-row,.settings-page li.settings-line {display:flex;flex-wrap:wrap;align-items:center;align-content:center;gap:4px 12px;min-height:48px}
.settings-row>:first-child,.settings-line>:first-child {flex:1 1 160px;min-width:0}
.settings-row>:nth-child(2),.settings-line>:nth-child(2) {display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:8px;min-width:0;max-width:100%;margin-left:auto}
.settings-what {display:grid;min-width:0;overflow-wrap:anywhere}
.settings-what small,.settings-note {color:var(--muted);font:var(--font-body)}
/* The buttons of a row have one height, and each stands as far from the side of its card as from the bottom. */
.settings-page :is(.settings-row,li.settings-line)>:nth-child(2)>:is(.minibtn,.mainbtn) {height:32px}
.settings-page .settings-row:has(>:nth-child(2)>:is(.minibtn,.mainbtn):last-child),.settings-page li.settings-line:has(>:nth-child(2)>:is(.minibtn,.mainbtn):last-child) {padding-right:8px}
.settings-block {display:grid;gap:8px}
.settings-page .settings-block>.settings-actions>:is(.minibtn,.mainbtn) {height:32px}
.settings-page .settings-card>.settings-block:has(>.settings-actions) {padding-right:var(--control-gap,8px)}
.settings-page label.settings-switch {min-height:48px}
.settings-switch>.settings-what {flex:1}
.settings-page .settings-more {flex:0 0 100%;display:grid;gap:8px;padding-block:4px}
.settings-page .settings-more:has(>form>.settings-actions) {padding-bottom:0}
.settings-page .settings-more:not(:has(>:not([hidden]))),.settings-page .settings-line>:nth-child(2):has(~.settings-more form:not([hidden])) {display:none}
/* A login or a question inside its row is a part of the card and not a card of its own. */
.settings-page :is(.settings-block,.settings-more) .launch-error {margin:0;padding:0;border:0;border-radius:0;background:none;box-shadow:none}
.settings-page :is(.settings-block,.settings-more) .launch-error div,.settings-page .settings-more form>div:last-child {display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px}
.settings-page .launch-error form {display:grid;gap:8px}
.settings-page .launch-error input,.settings-page .settings-more input:not([type=checkbox]) {box-sizing:border-box;width:100%;height:32px;margin:0;padding:0 8px;border:0;border-radius:var(--corner,6px);background:var(--sunken-fill);box-shadow:var(--sunken-edge);color:inherit;font:inherit}
`;
