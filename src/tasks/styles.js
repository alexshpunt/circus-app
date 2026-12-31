// Only the layout. The cards, rows, buttons and menus have the styles of the kit.
module.exports = require('cards').css + require('find-field') + `
.tasks-view {outline:none;font:var(--font-body);color:var(--text)}
.tasks-view [hidden][hidden] {display:none}
/* An open text needs no first line of it on the right. */
.tasks-view .task-words[open]>summary>small {visibility:hidden}
.tasks-bar {display:flex;flex:none;align-items:center;gap:8px;padding:8px}
.tasks-bar .button-plate>button {height:32px;padding:0 12px}
.tasks-bar .button-plate>[aria-checked=true] {font-weight:600}
.tasks-bar .button-plate>button:focus-visible {outline:2px solid var(--focus,var(--accent));outline-offset:-2px;border-radius:6px}
.tasks-filter {position:relative;display:grid;flex:none;grid-template-columns:minmax(0,1fr);gap:8px;padding:0 8px 8px}
.tasks-filter .find-field>.ico,.tasks-filter .find-field>.ico>svg {display:block;flex:none;width:16px;height:16px}
.tasks-filter .find-settings:not([hidden]) {top:38px;right:8px;width:min(320px,100% - 16px);max-height:min(420px,60vh);box-sizing:border-box;overflow:auto}
.tasks-filter .find-settings h2:not(:first-child) {margin-top:8px}
.tasks-filter .find-settings label>span:not(.count) {flex:1;min-width:0;overflow-wrap:anywhere}
.tasks-filter .find-settings .count {color:var(--muted)}
.tasks-filter-line {display:flex;align-items:center;justify-content:space-between;gap:8px;color:var(--ink-secondary)}
.tasks-filter-line>[role=status] {padding-left:4px}
.tasks-chips {display:flex;flex-wrap:wrap;gap:4px}
.tasks-chips svg {flex:none;width:14px;height:14px}
.tasks-filter .again {align-self:center;padding:0 4px}
.task-place {display:flex;align-items:center;gap:8px;color:var(--ink-secondary);user-select:text}
.task-place .minibtn svg {display:block;width:14px;height:14px}
.tasks-view .minibtn {display:inline-flex;align-items:center;gap:6px;max-width:100%;color:var(--text)}
.tasks-view .minibtn>span:not(.ico,.chevron) {overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tasks-view .minibtn .ico,.tasks-view .minibtn .color-icon {display:block;flex:none;width:16px;height:16px}
.tasks-view :is(.minibtn,.view-row):focus-visible {outline:2px solid var(--focus,var(--accent));outline-offset:-1px}
.tasks-page {display:grid;flex:1;grid-template-columns:minmax(0,1fr);align-content:start;gap:8px;min-height:0;padding:0 8px 16px;overflow:auto}
/* One size for all text but the title. The icons and the texts of a card stand in the same two columns as those of its head. */
.tasks-page :is(small,.task-agent,.view-row,.view-row>span) {font:var(--font-body)}
.tasks-page .view-row {gap:8px;width:100%;padding-inline:12px;border:0}
.tasks-page .fold-card.carrier>summary {padding-inline:16px}
.tasks-page .fold-card.carrier>.card-body {padding-left:4px}
.tasks-page .fold-card:not(.carrier) .view-row {padding-inline:8px}
.tasks-page .view-row>small {flex:0 1 auto;max-width:45%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tasks-page .view-row>.ico>* {display:block;width:16px;height:16px}
.tasks-page {container-type:inline-size}
/* A narrow panel keeps its room for the titles. */
@container (max-width:380px) {
  .tasks-page .view-row>small {max-width:32%}
}
.tasks-page .view-row .num {margin-right:6px;color:var(--ink-secondary)}
.tasks-page .view-row.off {color:var(--ink-secondary)}
.tasks-page .fold-card>summary>.ico,.tasks-page .fold-card>summary>.ico>svg {display:block;flex:none;width:16px;height:16px}
.task-line {display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px}
.task-line>.view-row {min-width:0}
.tasks-view .task-agent {justify-content:start;width:122px;height:100%;padding:0 8px}
.task-agent>.ico,.task-agent .harness {display:block;flex:none;width:16px;height:16px}
.tasks-empty {display:grid;justify-items:start;gap:12px;padding:12px}
.tasks-empty p {margin:0;color:var(--ink-secondary)}
.task-top {display:grid;grid-template-columns:minmax(0,1fr);gap:8px;padding:4px 12px 8px}
.tasks-view .task-title {margin:0;font:var(--font-title);overflow-wrap:anywhere;user-select:text}
.task-signs {display:flex;flex-wrap:wrap;gap:4px 16px}
.task-signs>span {display:flex;align-items:center;gap:8px}
.task-signs :is(.ico,.color-icon,svg) {display:block;flex:none;width:16px;height:16px}
.task-start {display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;color:var(--ink-secondary)}
.tasks-view .task-main {--fill:oklch(from var(--chat-accent,var(--chosen-ink)) .54 calc(c*.54/max(l,.54)) h);height:32px;padding:0 12px;background:var(--fill);color:#fff}
.tasks-view .task-main:hover {background:color-mix(in srgb,var(--fill) 92%,white)}
.task-main .harness {display:block;width:16px;height:16px}
.task-facts {margin:0;color:var(--ink-secondary)}
.task-steps-box {display:grid;grid-template-columns:minmax(0,1fr);gap:6px}
.task-steps-box>.steps-done>summary {gap:8px}
.steps-done>.task-steps {margin-top:6px}
.task-steps {display:grid;grid-template-columns:minmax(0,1fr);gap:6px;margin:0;padding:0;list-style:none;user-select:text}
.task-steps>li {display:grid;grid-template-columns:16px minmax(0,1fr);gap:8px;align-items:start;overflow-wrap:anywhere}
.task-sign {display:grid;place-items:center;height:19px}
.task-sign svg {display:block;width:14px;height:14px}
.task-steps>.is-done {color:var(--ink-secondary)}
.task-steps>.is-now {font-weight:600}
.task-text .md>:first-child {margin-top:0}
.task-text .md>:last-child {margin-bottom:0}
/* A name of a section is as strong as the strongest text in it. */
.tasks-page .fold-card>summary>.card-name,.tasks-page strong {font-weight:600}
:is(#main,.window-page) .tasks-page .md code {font:var(--font-code)}
.tasks-page .task-steps>li>:first-child,.tasks-page .task-steps>li>:first-child .ico {display:grid;place-items:center;height:19px}
.tasks-page .task-steps svg {display:block}
.tasks-page .md ul {padding-left:24px}
.task-text .md,.task-log .md {margin:0;padding:0;font:var(--font-body);color:inherit}
.task-log {display:grid;gap:8px;margin:0;padding:0;list-style:none;user-select:text}
.task-log small {display:block;margin-bottom:2px;color:var(--ink-secondary)}
.tasks-page .task-links>.card-body {display:grid;grid-template-columns:minmax(0,1fr);gap:4px;padding:0 4px 4px}
.tasks-page .card-empty {margin:0}
.tasks-view button:disabled {cursor:default}
.tasks-page .milestone-row {display:grid;grid-template-columns:16px minmax(0,1fr) auto;align-items:start;gap:4px 8px;height:auto;padding-block:8px;text-align:left}
.tasks-page .milestone-row>.milestone-name {font-weight:600;white-space:normal;overflow-wrap:anywhere}
.tasks-page .milestone-row>small {max-width:none}
.tasks-page .milestone-row>:is(.milestone-words,.milestone-count) {grid-column:2/-1}
.milestone-words {overflow:hidden;color:var(--ink-secondary);text-overflow:ellipsis;white-space:nowrap}
.milestone-count {display:flex;align-items:center;gap:8px;min-width:0;color:var(--ink-secondary);white-space:nowrap}
.tasks-view .milestone-count>span:not(.work-bar) {flex:none}
.milestone-count>span:nth-child(3) {margin-left:4px}
.tasks-page .view-row>.has-epic {display:flex;align-items:center;gap:6px}
.has-epic>:is(svg,.ico) {display:block;flex:none;width:16px;height:16px}
.has-epic>.ico>svg {display:block;width:16px;height:16px}
.has-epic>span:last-child {min-width:0;overflow:hidden;text-overflow:ellipsis}
.view-row small>.work-bar {flex:none;width:48px}
.work-bar {display:flex;flex:0 1 200px;height:5px;border-radius:3px;overflow:hidden;background:var(--quiet-fill);box-shadow:var(--quiet-edge)}
.work-bar i {height:100%;background:#22918b}
.work-bar i+i {opacity:.4}
.tasks-page .is-late {color:var(--err)}
.epic {display:grid;grid-template-columns:minmax(0,1fr);gap:4px}
.epic-line {display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:4px}
.tasks-view .epic-fold.epic-fold {display:grid;place-items:center;width:28px;height:28px;min-height:0;padding:0;border:0;border-radius:6px;background:none;box-shadow:none;cursor:pointer}
.tasks-view .epic-fold.epic-fold:hover {background:color-mix(in srgb,var(--text) 7%,transparent)}
.epic-fold:focus-visible {outline:2px solid var(--focus,var(--accent));outline-offset:-2px}
.task-links .epic-done {padding-left:0}
.task-links .steps-done>summary {padding:6px 8px;gap:8px}
.epic-parts {display:grid;grid-template-columns:minmax(0,1fr);gap:4px;margin-left:24px}
.epic-done {display:grid;grid-template-columns:minmax(0,1fr);gap:4px;margin-top:4px}
.task-place {min-width:0}
.task-place>.breadcrumbs {min-width:0;margin:0 -8px 0 -4px}
.task-number {flex:none}
/* The titles are the content of a narrow list. The icon still tells which agent works. */
@container (max-width:380px) {
  .view-row small>.work-bar {display:none}
  .tasks-page .task-line>.task-agent {width:36px;justify-content:center}
  .task-line>.task-agent>span:not(.ico,.harness) {display:none}
  .epic-parts {margin-left:12px}
}
`;
