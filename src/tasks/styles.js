// Only the layout. The cards, rows, buttons and menus have the styles of the kit.
module.exports = require('cards').css + require('chat-button').css + require('goto-button').css + require('find-field') + `
.tasks-view {outline:none;font:var(--font-body);color:var(--text)}
.tasks-view [hidden][hidden] {display:none}
/* An open text needs no first line of it on the right. */
.tasks-view .task-words[open]>summary>small {visibility:hidden}
.tasks-bar {display:flex;flex:none;align-items:center;gap:8px;padding:8px}
.tasks-bar .button-plate>button {height:32px;padding:0 12px}
.tasks-bar .button-plate>[aria-checked=true] {font-weight:var(--strong,600)}
.tasks-bar {container-type:inline-size}
/* All names fit in a narrow panel. */
@container (max-width:420px) {
  .tasks-bar>.button-plate {display:grid;flex:1;grid-auto-flow:column;min-width:0}
  .tasks-bar>.button-plate>button {min-width:0;padding:0 3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
}
.tasks-bar .button-plate>button:focus-visible {outline:1px solid var(--focus,var(--accent));outline-offset:-2px;border-radius:6px}
.tasks-filter {position:relative;display:grid;flex:none;grid-template-columns:minmax(0,1fr);gap:8px;padding:0 8px 8px}
.tasks-filter .find-field>.ico,.tasks-filter .find-field>.ico>svg {display:block;flex:none;width:16px;height:16px}
.tasks-filter .find-settings:not([hidden]) {top:38px;right:8px;width:min(320px,100% - 16px);max-height:min(420px,60vh);box-sizing:border-box;overflow:auto}
.tasks-filter .find-settings h2:not(:first-child) {margin-top:8px}
.tasks-filter .find-settings label>span:not(.count) {flex:1;min-width:0;overflow-wrap:anywhere}
.tasks-filter .find-settings .count {color:var(--muted)}
.tasks-filter-line {display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;color:var(--ink-secondary)}
.tasks-filter-line>[role=status] {flex:1;padding-left:4px;white-space:nowrap}
.tasks-filter-line {container-type:inline-size}
/* Two buttons stay next to each other, so the number goes above them. */
@container (max-width:340px) {
  .tasks-filter-line>[role=status]:has(~[data-order]) {flex-basis:100%}
  .tasks-filter-line>[data-order] {margin-right:auto}
}
.tasks-chips {display:flex;flex-wrap:wrap;gap:4px}
.tasks-chips svg {flex:none;width:14px;height:14px}
.tasks-filter .again {align-self:center;padding:0 4px}
.task-place {display:flex;align-items:center;gap:8px;color:var(--ink-secondary);user-select:text}
.task-place .minibtn svg {display:block;width:14px;height:14px}
.tasks-view .minibtn {display:inline-flex;align-items:center;gap:6px;max-width:100%;color:var(--text)}
.tasks-view .minibtn>span:not(.ico,.chevron) {overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tasks-view .minibtn .ico,.tasks-view .minibtn .color-icon {display:block;flex:none;width:16px;height:16px}
.tasks-view :is(.minibtn,.view-row):focus-visible {outline:1px solid var(--focus,var(--accent));outline-offset:-1px}
.tasks-page {display:grid;flex:1;grid-template-columns:minmax(0,1fr);align-content:start;gap:8px;min-height:0;padding:0 8px 16px;overflow:auto}
/* One size for all text but the title. The icons and the texts of a card stand in the same two columns as those of its head. */
.tasks-page :is(small,.view-row,.view-row>span) {font:var(--font-body)}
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
.tasks-empty {display:grid;justify-items:start;gap:12px;padding:12px}
.tasks-empty p {margin:0;color:var(--ink-secondary)}
.task-top {display:grid;grid-template-columns:minmax(0,1fr);gap:8px;padding:4px 12px 8px}
.tasks-view .task-title {margin:0;font:var(--font-title);overflow-wrap:anywhere;user-select:text}
.task-signs {display:flex;flex-wrap:wrap;gap:4px 16px}
.task-signs>span {display:flex;align-items:center;gap:8px}
.task-signs :is(.ico,.color-icon,svg) {display:block;flex:none;width:16px;height:16px}
.task-usage {font-variant-numeric:tabular-nums;user-select:text}
.task-usage dl {grid-template-columns:auto minmax(0,1fr)}
.task-usage dt {white-space:nowrap}
.tasks-page .task-usage dd {overflow-wrap:anywhere}
.tasks-page .task-usage>p:last-child {margin-bottom:0}
.task-statistics {width:100%;margin-bottom:8px;border-collapse:collapse;font-variant-numeric:tabular-nums;user-select:text}
.task-statistics :is(th,td) {padding:3px 0 3px 12px;font-weight:inherit;text-align:right;white-space:nowrap}
.task-statistics :is(th,td):first-child {padding-left:0;text-align:left}
.task-statistics th {color:var(--ink-secondary)}
.carrier .task-statistics {width:calc(100% - 24px);margin:4px 12px 8px}
@container (max-width:380px) {
  .task-statistics :is(th,td) {padding-left:8px}
  .task-statistics tbody th {white-space:normal}
}
/* The value is the content of this row, so it stays also next to a progress. */
.tasks-page .task-row.task-row>small.is-value {display:flex;color:var(--text);font-variant-numeric:tabular-nums}
.task-start {display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;color:var(--ink-secondary)}
.tasks-view .task-main {--fill:oklch(from var(--chat-accent,var(--main-tone)) .54 calc(c*.54/max(l,.54)) h);height:32px;padding:0 12px;background:var(--fill);color:#fff}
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
.task-steps>.is-now {font-weight:var(--strong,600)}
.task-text .md>:first-child {margin-top:0}
.task-text .md>:last-child {margin-bottom:0}
/* A name of a section is as strong as the strongest text in it. */
.tasks-page .fold-card>summary>.card-name,.tasks-page strong {font-weight:var(--strong,600)}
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
.tasks-page .milestone-row>.milestone-name {font-weight:var(--strong,600);white-space:normal;overflow-wrap:anywhere}
.tasks-page .milestone-row>small {max-width:none}
.tasks-page .milestone-row>:is(.milestone-words,.milestone-count) {grid-column:2/-1}
.milestone-words {overflow:hidden;color:var(--ink-secondary);text-overflow:ellipsis;white-space:nowrap}
.milestone-count {display:flex;align-items:center;gap:8px;min-width:0;color:var(--ink-secondary);white-space:nowrap}
.tasks-view .milestone-count>span:not(.work-bar) {flex:none}
.milestone-count>span:nth-child(3) {margin-left:4px}
/* The columns from the right are the same in each row: the chat, then the progress. An empty one keeps its place. */
.tasks-page .task-row>.task-label {display:flex;flex:1 1 0;align-items:center;gap:2px}
.tasks-page .task-label>span:first-child {flex:0 1 auto}
.tasks-page .task-label .num {flex:none}
/* An open row has its whole title. */
.tasks-page .task-row[aria-expanded=true] {height:auto;padding-block:8px;text-align:left}
.tasks-page .task-row[aria-expanded=true] .task-label>span:first-child {white-space:normal;overflow-wrap:anywhere}
.row-arrow {display:inline-grid;flex:none;place-items:center;width:16px;height:16px;margin-left:4px;vertical-align:middle}
.tasks-page .task-label>.row-arrow.row-arrow {flex:none;overflow:visible}
.row-arrow>.chevron {display:block;line-height:0}
.tasks-page .task-row>small {display:flex;align-items:center;gap:6px}
.tasks-page .task-row>.task-progress {display:grid;flex:none;grid-template-columns:16px 48px 52px;align-items:center;gap:6px;color:var(--ink-secondary);font-variant-numeric:tabular-nums}
.task-progress>.work-bar {grid-column:2}
.tasks-page .task-progress>span:last-child {grid-column:3;justify-self:end;overflow:visible}
.task-progress>* {grid-row:1}
.work-bar {display:flex;flex:0 1 200px;height:5px;border-radius:3px;overflow:hidden;background:var(--quiet-fill);box-shadow:var(--quiet-edge)}
.work-bar i {height:100%;background:var(--progress)}
.work-bar i+i {opacity:.4}
.tasks-page .is-late {color:var(--err)}
.row-fold {display:grid;grid-template-columns:minmax(0,1fr);gap:4px}
.task-links .epic-done {padding-left:0}
.task-links .steps-done>summary {padding:6px 8px;gap:8px}
.task-peek {display:grid;grid-template-columns:minmax(0,1fr);gap:12px;padding:4px 12px 12px;color:var(--text)}
.task-peek>p {margin:0;color:var(--ink-secondary)}
/* The height of eight lines. */
.peek-part {max-height:150px;overflow:hidden}
.peek-part.is-cut {mask-image:linear-gradient(to top,transparent,black 40px)}
.peek-part .md {margin:0;padding:0;font:var(--font-body);color:inherit}
.peek-part .md>:first-child {margin-top:0}
.peek-part .md>:last-child {margin-bottom:0}
.row-inside {display:grid;grid-template-columns:minmax(0,1fr);gap:4px;margin-left:24px}
.epic-done {display:grid;grid-template-columns:minmax(0,1fr);gap:4px;margin-top:4px}
.task-place {min-width:0}
.task-place>.breadcrumbs {min-width:0;margin:0 -8px 0 -4px}
.task-number {flex:none}
/* Next to a progress the name of the epic needs a wide list. The tooltip always has it. */
@container (max-width:640px) {
  .tasks-page .task-row>small:has(+.task-progress) {display:none}
}
/* The titles are the content of a narrow list, so the number stands over its bar. The arrow tells which row is an epic. */
@container (max-width:380px) {
  .row-inside {margin-left:12px}
  .tasks-page .task-row.task-row {height:auto;padding-block:8px;text-align:left}
  .tasks-page .task-row:not([aria-expanded=true]) .task-label>span:first-child {display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;white-space:normal;overflow-wrap:anywhere}
  .tasks-page .task-row>.task-progress {grid-template-columns:52px;gap:3px}
  .tasks-page .task-progress>:is(svg,.ico) {display:none}
  .task-progress>.work-bar {grid-area:2/1}
  .tasks-page .task-progress>span:last-child {grid-area:1/1;line-height:16px}
}
/* The graph: a sheet of squared paper. The squares have the color of the lines in the sidebar and keep their size at each zoom. */
.tasks-page:has(>.graph-view) {display:grid;grid-template-rows:minmax(0,1fr);gap:0;align-content:stretch;padding:0;overflow:clip}
.graph-view {--grain:#e7dfd1;position:relative;min-height:0;overflow:clip;outline:none;border-top:1px solid var(--rule,var(--grain));cursor:grab;touch-action:none;user-select:none;
  background:linear-gradient(color-mix(in srgb,var(--grain) 55%,transparent) 1px,transparent 1px) 0 0/24px 24px,linear-gradient(90deg,color-mix(in srgb,var(--grain) 55%,transparent) 1px,transparent 1px) 0 0/24px 24px}
[data-theme=ink] .graph-view {--grain:#383531}
.graph-view.is-moving,.graph-view.is-moving * {cursor:grabbing}
.graph-sheet {position:absolute;inset:0 auto auto 0;width:0;height:0;transform-origin:0 0}
.graph-tools {position:absolute;inset:8px 8px auto;z-index:4;display:flex;flex-wrap:wrap;align-items:center;gap:4px;pointer-events:none;cursor:default}
.graph-tools button {pointer-events:auto}
.graph-tools .minibtn {background-color:var(--panel,var(--bg))}
.graph-tools [aria-pressed=true] {background:var(--chosen,color-mix(in srgb,var(--accent) 18%,transparent));font-weight:var(--strong,600)}
.graph-tools .count {color:var(--ink-secondary)}
.graph-zoom:not([hidden]) {display:flex;gap:4px;margin-left:auto}
.graph-line {display:grid;grid-template-columns:minmax(0,1fr);position:absolute;top:0;left:0;width:216px}
.graph-line.is-held {z-index:3}
.graph-line.is-held>.graph-task {box-shadow:0 0 0 1.5px var(--accent),0 10px 24px var(--flat-shade,rgb(0 0 0/.18))}
.graph-line:has(>.graph-milestone) {width:240px}
.graph-task.graph-milestone {min-height:96px;background:color-mix(in srgb,var(--grain) 50%,var(--panel,var(--bg)))}
.graph-milestone .graph-title {font-weight:var(--strong,600)}
.is-far .graph-milestone .graph-top {display:none}
.is-far .graph-milestone .graph-title {font:var(--font-large);font-weight:var(--strong,600);line-height:26px;-webkit-line-clamp:3}
.is-far .graph-line:has(>.goto-button) .graph-milestone .graph-title {padding-right:20px}
.graph-belongs {fill:none;stroke:color-mix(in srgb,var(--ink-secondary) 45%,transparent);stroke-width:1.25}
.graph-line>:not(.task-peek) {grid-area:1/1}
.graph-line>.chat-button {align-self:start;justify-self:end;margin:5px 5px 0 0;z-index:3;--plate-x:0px;--plate-y:0px}
.graph-line>.goto-button {align-self:start;justify-self:end;margin:5px 5px 0 0;z-index:3}
.graph-line:has(>.chat-button)>.goto-button {margin-right:35px}
.graph-line>.task-peek {grid-area:2/1;z-index:2;margin-top:-8px;padding:4px 10px 10px;border-radius:0 0 8px 8px;background:var(--panel,var(--bg));box-shadow:var(--quiet-edge),0 1px 2px var(--flat-shade,#0002)}
.graph-line:has(>.task-peek)>.graph-task {border-radius:8px 8px 0 0}
.graph-line>.chat-button .harness {display:block;width:16px;height:16px}
.graph-top {padding-right:26px}
.graph-line:has(>.chat-button) .graph-top {padding-right:56px}
.graph-line:has(>[aria-current=true])>.graph-task {background:var(--chosen);color:var(--chosen-ink)}
.graph-end {white-space:nowrap}
.graph-task {position:relative;z-index:2;display:grid;grid-template-columns:minmax(0,1fr);align-content:start;gap:4px;box-sizing:border-box;width:100%;min-height:72px;padding:8px 10px;border:0;border-radius:8px;background:var(--panel,var(--bg));box-shadow:var(--quiet-edge),0 1px 2px var(--flat-shade,#0002);color:var(--text);font:var(--font-body);text-align:left;cursor:pointer}
.graph-task:hover,.graph-task.lit {box-shadow:0 0 0 1.5px var(--accent)}
.graph-task:focus-visible {outline:1px solid var(--focus,var(--accent));outline-offset:1px}
.graph-top {display:flex;align-items:center;gap:6px;min-width:0;min-height:20px;color:var(--ink-secondary);white-space:nowrap}
.graph-top>:is(.ico,.color-icon,svg),.graph-top>.ico>svg {display:block;flex:none;width:16px;height:16px}
.graph-top>.work-bar {flex:0 1 48px}
.graph-title {display:-webkit-box;overflow:hidden;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow-wrap:anywhere}
.graph-lines {position:absolute;top:0;left:0;width:1px;height:1px;overflow:visible;pointer-events:none}
.graph-wire {fill:none;stroke-linejoin:round;stroke:var(--ink-secondary);stroke-width:1.5}
.graph-tip {fill:var(--ink-secondary)}
.graph-wire.lit {stroke:var(--accent);stroke-width:2.5}
.graph-tip.lit {fill:var(--accent)}
.graph-sheet.dims .graph-task:not(.lit) {opacity:.45}
.graph-sheet.dims :is(.graph-wire,.graph-tip,.graph-belongs):not(.lit) {opacity:.2}
/* The words stand on the sheet and not under the buttons. */
.graph-view>.tasks-empty {position:absolute;inset:48px 16px auto;pointer-events:none}
@container (max-width:380px) {
  .graph-tools .count {display:none}
}
`;
