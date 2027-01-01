// The settings in the place of the chats. Without the sidebar a narrow window has the sections above the chosen one.
module.exports = `${require('settings/examples').css}${require('find-field')}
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
.settings-page h3 {margin-top:12px;font:var(--font-body);font-weight:600}
.settings-page p {color:var(--ink-secondary)}
.settings-switch {display:flex;align-items:center;gap:8px;min-height:32px;cursor:pointer}
.settings-switch input {flex:none;width:16px;height:16px;margin:0;accent-color:var(--chosen-ink);cursor:pointer}
/* Many switches, each with an example of what it takes away. */
.settings-with-examples {display:grid;gap:12px}
.settings-with-examples>label {display:grid;grid-template-columns:16px minmax(0,1fr) minmax(0,300px)}
.settings-with-examples .example {transition:opacity .15s}
.settings-with-examples .in-sidebar {overflow:visible;box-shadow:none;background:none}
.settings-parts {display:grid;gap:8px}
.settings-parts[hidden] {display:none}
.settings-with-examples label:has(input:not(:checked))>.example {opacity:.35}
/* A name and its control. All controls of a page begin at one line. */
.settings-row {display:grid;grid-template-columns:140px minmax(0,1fr);align-items:baseline;gap:8px 16px;min-height:32px}
/* The label, the value and the note beside it differ in size, so they share a baseline and not a middle. */
.settings-row>:last-child {display:flex;align-items:baseline;gap:8px;min-width:0}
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
.settings-field :is(textarea,input) {
  display:block;box-sizing:border-box;width:100%;max-height:50vh;margin:0;padding:8px;border:0;border-radius:6px;resize:none;field-sizing:content;
  background:var(--sunken-fill);box-shadow:var(--sunken-edge);color:inherit;font:inherit;outline:none;
}
#settings :is(textarea,input,button):focus-visible {outline:2px solid var(--row-focus);outline-offset:-1px}
.settings-actions {display:flex;justify-content:flex-end;gap:8px}
.settings-facts {display:grid;grid-template-columns:max-content minmax(0,1fr);gap:4px 16px;margin:0}
.settings-facts dt {color:var(--muted)}
.settings-facts dd {margin:0;overflow-wrap:anywhere;user-select:text}
.settings-page .settings-error {color:var(--err);white-space:pre-line;overflow-wrap:anywhere;user-select:text}
.settings-page p:empty {display:none}
.settings-agents {display:grid;gap:12px;padding:0;list-style:none}
.settings-agents>li {display:grid;gap:8px}
.settings-agents>li+li {padding-top:12px;border-top:1px solid var(--divider)}
.settings-codemode {gap:0;margin-bottom:16px}
.settings-codemode>li+li {padding:0;border:0}
.settings-agent {display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.settings-agent .who {display:flex;align-items:center;gap:8px;flex:1 1 120px;min-width:0;font-weight:600}
.settings-agent .minibtn {display:inline-flex;align-items:center;gap:6px;max-width:100%}
.settings-agent .minibtn[hidden] {display:none}
.settings-agent .minibtn>span:first-child {overflow:hidden;text-overflow:ellipsis}
#settings :is(.minibtn,.mainbtn):disabled {opacity:.5;cursor:default}
/* The page of one agent is built of parts, and the gaps of the page go through them. */
.settings-agent-part,.settings-providers {display:contents}
.providers-view {display:grid;gap:12px}
.providers-list {display:grid;padding:0}
.providers-list>li {display:flex;align-items:center;gap:8px;min-height:44px;list-style:none}
.providers-list>li+li {border-top:1px solid var(--divider)}
.provider-name {min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
.provider-who {display:flex;flex:1;flex-wrap:wrap;align-items:baseline;gap:0 8px;min-width:0}
.provider-who>.provider-name {flex:0 1 180px}
.provider-note {color:var(--muted)}
.provider-none {color:var(--muted)}
.provider-code {font:var(--font-title);font-family:var(--code-family,monospace);letter-spacing:.08em;user-select:text}
.providers-more {display:flex}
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
  .settings-row {grid-template-columns:minmax(0,1fr);gap:4px}
  .settings-agent:not(.settings-switch) .who {flex-basis:100%}
  .settings-with-examples>label {grid-template-columns:16px minmax(0,1fr)}
  .settings-with-examples .example {grid-column:2}
}
`;
