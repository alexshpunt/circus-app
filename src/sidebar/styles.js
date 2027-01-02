module.exports=`
:host {
  color-scheme: inherit;
  --paper:var(--sidebar-paper); --grain:var(--side-grain); --sheet:var(--side-sheet); --select:var(--chosen); --edge:var(--side-edge);
  --fg:var(--ink-secondary); --ink:var(--side-ink); --muted:var(--side-muted); --line:var(--side-line);
  --on-select:var(--chosen-ink); --hover:var(--side-hover); --focus:var(--row-focus); --error:var(--side-error);
  --base:var(--side-base); --panel:var(--side-panel); --rule:var(--sidebar-rule); --shade:light-dark(#3624091c,#0006);
  /* One gap between cards, and between a card and its buttons. 4px stays whole at 125%, 150% and 175% scaling, 3px does not. */
  --gap:4px; --row:34px; --indent:24px;
  --inset:24px; --hit:var(--action-hit); --glyph:16px; --step:8px; --radius:var(--corner,6px);
}
* {box-sizing:border-box;min-width:0}
h2,p {margin:0;padding:0}
small {font-size:inherit}
button,input,textarea,select {font:inherit;color:inherit;accent-color:var(--focus)}
button,label,select,input[type=radio],input[type=checkbox] {cursor:pointer}
input[type=text],textarea {cursor:var(--cursor-text)}
button {background:transparent;border:none;padding:0;min-height:var(--hit)}
button:disabled {cursor:default;opacity:.65}
button:hover:not(:disabled),label:has([type=radio]):hover {background:var(--hover)}
:focus-visible {outline:1px solid var(--focus);outline-offset:-2px}
:host>nav {--card-parent:var(--paper);border-right:1px solid var(--rule);background:var(--paper);color:var(--fg);display:flex;flex-direction:column;height:100%;min-height:0;container-type:inline-size}
#sidebarEdge {
  position:absolute;z-index:3;inset:0 -4px 0 auto;width:8px;
  cursor:var(--cursor-column);touch-action:none;user-select:none;outline:none;
}
#sidebarEdge:is(:hover,:focus-visible,.resizing)::after {
  content:'';position:absolute;inset:0 3px 0 2px;background:var(--edge);
}
#sidebarEdge.resizing::after {background:var(--line)}
/* The room on the right is for the sidebar toggle of the window. The boxes of the buttons touch, and their plates
   stand 4px apart, as in the rows of the tree. */
.sidebar-head {
  zoom:var(--caption-scale,1);flex:none;display:flex;align-items:center;
  height:var(--bar-height);padding:0 calc(var(--edge-gap) + 28px) 0 calc(var(--edge-gap) + 6px);border-bottom:1px solid var(--head-rule);background:var(--head-paper);user-select:none;
}
.create {display:flex;margin-left:auto}
nav.on-page :is(.circus-brand,.head-count,.create,#tree,#foot),nav:not(.on-page) :is(.back,#sections),nav .head-count[hidden] {display:none}
/* A button of an extension next to the name of the app. */
nav .head-name.head-count {margin:0;gap:6px;font-variant-numeric:tabular-nums}
.head-count span:empty {display:none}
.head-count[data-tone=calls] {--raised-fill:color-mix(in srgb,#ffb52e 34%,var(--bg));--raised-hover:color-mix(in srgb,#ffb52e 24%,var(--bg))}
.head-count[data-tone=urgent] {--raised-fill:color-mix(in srgb,#ee6a42 38%,var(--bg));--raised-hover:color-mix(in srgb,#ee6a42 28%,var(--bg))}
.row.two-lines {min-height:46px}
.lines {display:grid;flex:1}
.lines>* {overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lines small {color:var(--muted)}
.current .lines small {color:inherit}
#tree {display:contents}
/* Nested cards get lighter in the dark. Keep names, line drawings and
   status words at least as legible as on the same cards in Paper Light. */
:host-context([data-theme=ink]) #tree {
  --ink:white;
  --fg:color-mix(in srgb,var(--ink-secondary) 40%,var(--text));
  --muted:color-mix(in srgb,var(--side-muted) 85%,var(--text));
  --line:color-mix(in srgb,var(--side-line) 60%,var(--text));
  color:var(--fg);
}
:host-context([data-theme=ink]) #tree .s-failed:not(.current) .word {
  color:color-mix(in srgb,var(--fault-ink) 80%,var(--ink));
}
/* A coding palette has the color of the text for names and its next darker shade for chats. */
:host-context([data-theme=ink]:not([data-palette=Mist],[data-palette=Sage])) #tree {
  --ink:var(--text);--fg:var(--ink-secondary);--line:color-mix(in srgb,var(--side-line) 45%,var(--text));
}
/* On Sage the second violet card is too light even for white type. */
:host-context([data-theme=ink][data-palette=Sage]) #tree {--card-limit:.39}
:host-context([data-theme=ink]:not([data-style=Minimal])) #tree .row.s-needs:not(.current)>.light {
  background:color-mix(in srgb,var(--call) 8%,transparent);
}
#clowns:not([hidden]) {flex:none;display:flex;max-height:45%;box-sizing:border-box;padding:var(--edge-gap);border-bottom:1px solid var(--rule)}
#clowns>.entry {flex:auto;display:flex;flex-direction:column;min-height:0}
#clowns>.entry>.row {flex:none}
/* The scrollbar stands in the gap of the panel, so the cards end where those of a project end. */
#clowns>.entry>.children {overflow:auto;scrollbar-gutter:stable;padding-right:calc(var(--gap) - 4px)}
.clown-away {display:flex;align-items:center;gap:var(--step);padding-bottom:var(--step);border-bottom:1px solid var(--rule)}
.clown-away .harness {width:36px;height:36px}
.clown-look {display:flex;align-items:center;gap:var(--step)}
.clown-button {display:flex;align-items:center;gap:6px;min-width:0;height:32px;padding:0 12px;border-radius:var(--radius);background:var(--raised-fill);box-shadow:var(--raised-edge);white-space:nowrap}
.clown-button:hover {background:var(--raised-hover)}
.clown-button:is(:active,[aria-expanded=true]) {background:var(--sunken-fill);box-shadow:var(--sunken-edge)}
.clown-faces {display:flex;flex:1;gap:4px}
.clown-faces label {position:relative;display:grid;place-items:center;width:40px;min-height:40px;border-radius:var(--radius)}
.clown-faces .harness {width:36px;height:36px}
.clown-faces input,.clown-agents input {position:absolute;opacity:0;pointer-events:none}
.clown-faces label:hover,.clown-agents label:hover {background:var(--raised-hover)}
.clown-faces label:has(:checked),.clown-agents label:has(:checked) {background:var(--sunken-fill);box-shadow:var(--sunken-edge)}
.clown-faces label:has(:focus-visible),.clown-agents label:has(:focus-visible) {outline:1px solid var(--row-focus)}
.clown-agents {display:flex;flex-wrap:wrap;gap:4px}
.clown-agents label {position:relative;gap:6px;min-height:32px;padding:0 10px;border-radius:var(--radius)}
.clown-choice {display:flex;gap:var(--step)}
.clown-button>span {overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.clown-button[hidden] {display:none}
.clown-menu {max-height:min(420px,60vh);overflow-y:auto}
.clown-task {display:grid;gap:4px}
.clown-task small {color:var(--muted)}
#list,#sections,#shelf,#clowns,#foot {
  /* At 150% scaling the tile spans nine screen pixels, one of them a stroke. */
  background:var(--flat-effect,repeating-linear-gradient(135deg,transparent 0 44.4444%,var(--grain) 44.4444% 50%)) 0 0 / 6px 6px;
}
#list,#sections {
  /* The cards keep the gap of the header buttons to every edge, so they end in one line. At the sides the scrollbar
     has a part of it. */
  scrollbar-gutter:stable both-edges;
  padding:var(--edge-gap) calc(var(--edge-gap) - 4px);
  overflow:auto;flex:auto;
}
::-webkit-scrollbar {width:4px;height:4px}
::-webkit-scrollbar-thumb {background:var(--edge);border-radius:2px}
::-webkit-scrollbar-track {background:var(--paper)}
.entry {position:relative;min-width:170px;margin-bottom:var(--gap);display:flow-root}
.entry:last-child {margin-bottom:0}
.children {margin-top:var(--gap)}
/* Settings keeps to the bottom edge, also below Hidden. */
#foot {display:grid;gap:var(--gap);order:2;flex:none;padding:var(--edge-gap);border-top:1px solid var(--rule)}
/* Hidden keeps to the bottom, above Settings. The list scrolls above it, and the notice of a move comes between them. */
#shelf:not([hidden]) {order:1;flex:none;display:flex;max-height:50%;box-sizing:border-box;padding:var(--edge-gap);border-top:1px solid var(--rule)}
#shelf>.entry {flex:auto;display:flex;flex-direction:column;min-height:0}
#shelf>.entry>.row {flex:none}
/* The scrollbar stands in the padding, so the cards end in one line with the row above them. */
#shelf>.entry>.children {overflow:auto;scrollbar-gutter:stable;margin-right:-4px;padding-bottom:2px}
#notice:not([hidden]) {display:flex;align-items:center;gap:8px;padding:8px var(--inset);background:var(--panel)}
#notice span {overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#notice button {color:var(--focus);margin-left:auto}

.row,.primary,.status {display:flex;align-items:center}
.row {min-height:var(--row);position:relative;gap:0}
:is(#tree,#sections,#foot) .row,.empty {border-radius:var(--radius)}
:where(.project,.row.topic,.row.history,.row.section,.empty) {
  --local-tint:initial;
  --surface:var(--sheet);
  --card-face:color-mix(in srgb,var(--surface) 50%,var(--card-parent));
  background-color:color-mix(in srgb,var(--surface) 50%,transparent);
  &:not(.empty) {
    box-shadow:var(--raised-edge);
  }
}
:where(.project) {--surface:oklab(from color-mix(in srgb,var(--local-tint,var(--sheet)) var(--tint-share),var(--sheet)) min(l,var(--card-top)) a b)}
.project>.children {--card-parent:var(--card-face)}
.project :where(.project,.row.topic,.row.history,.row.section,.empty) {
  ${require('cards').nested}
  --hover:color-mix(in srgb,var(--card-face) 60%,var(--card-hover));
}
.project .row.topic:not(.current,.beside) {--chat-layer:none}
.primary {flex:1;align-self:stretch;gap:calc(var(--indent) - var(--glyph));padding:0 var(--step);text-align:left;overflow:hidden;user-select:none}
.primary:hover:not(:disabled) {background:transparent}
nav:where(:not(.dragging)) :where(#tree,#sections,#foot) .row:hover {background:var(--hover)}
nav .row.current {background:var(--select);color:var(--on-select)}
nav .row.beside {background-color:color-mix(in srgb,var(--select) 45%,var(--sheet))}
.row.current :is(.status,.harness,.project-icon,svg),.row.current .chevron>i {color:inherit}
.row:has(.primary:focus-visible) {outline:1px solid var(--focus);outline-offset:-2px}
.row .primary:focus-visible {outline:none}
.back>svg {stroke-width:1.8}
.name {font-weight:var(--strong,600);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
:is(.harness,.project-icon) {display:block;width:var(--glyph);height:var(--glyph);flex:none;color:var(--line)}
:is(.harness,.project-icon)>svg {display:block;width:100%;height:100%;color:inherit}
.harness + .name {font-weight:400}
.status {margin-left:auto}
.primary>.of {flex:0 4 auto;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-weight:400;opacity:.6}
svg {flex:none;width:var(--glyph);height:var(--glyph);color:var(--line);stroke:currentColor;fill:none;stroke-width:1.35;stroke-linecap:round;stroke-linejoin:round}
${require('chevron').css}
.chevron>i {color:var(--line)}
${require('icon-button').css}
${require('sidebar/project-styles')}
@media (hover:hover) and (pointer:fine) {
  #tree .row:not(:hover,:has(:focus-visible)) .icon-button {opacity:0;pointer-events:none}
}
#sections .row.two-lines .icon-button {--plate-y:10px}
@media (hover:hover) and (pointer:fine) {
  /* The text of a question keeps the whole row until the pointer comes. Not display:none, as in a row of a chat with a
     word: Tab must reach the buttons, and the first icon holds the gradients of all others with its name. */
  #sections .row:not(:hover,:has(:focus-visible)) .icon-button {display:grid;position:absolute;opacity:0;pointer-events:none}
}
/* The hit area fills the height of the row, and the plate keeps one gap to its edges and to the next button. */
.row .icon-button {--plate-y:calc((var(--row) - 26px)/2);--plate-x:var(--gap)}
.row .icon-button + .icon-button {margin-left:calc(-1*var(--gap))}
.children {padding-left:var(--indent)}
/* The projects around a hidden row only tell where it belongs. */
.around>.row.history {background:none;box-shadow:none}
.around>.row>.primary {color:var(--muted)}
.around>.row>.primary>.name {font-weight:400;flex:0 1 auto}
.around>.row>.primary>.project-icon {opacity:.6}
.empty {padding:10px var(--step);overflow-wrap:anywhere}
.error {color:var(--error);overflow-wrap:anywhere}
@container (width < 490px) {
  :is(#tree,#sections) {--indent:22px}
  .primary,.topic .primary {gap:6px}
}
@container (width < 380px) {
  .topic .primary {padding-right:4px}
}
h2 {font:inherit;font-weight:var(--strong,600)}
p {color:var(--muted)}
label,.actions {display:flex;align-items:center;gap:var(--step);min-height:34px;flex-wrap:wrap}
input[type=text] {width:100%;padding:var(--step);border:1px solid;border-radius:var(--radius);border-color:transparent;background:var(--sunken-fill) border-box;box-shadow:var(--sunken-edge);resize:vertical}
input[type=text]:focus,.draft-shell:has(textarea:focus) {outline:var(--field-outline);outline-offset:-1px}
${require('dialog-styles')}
${require('speech/row-styles')}
.draft-shell {box-sizing:border-box;width:100%;padding:var(--step);border-radius:var(--radius);background:var(--sunken-fill);box-shadow:var(--sunken-edge)}
.draft-shell textarea {display:block;box-sizing:border-box;width:100%;padding:0;border:0;resize:vertical;background:transparent;outline:none}
.answer-field .crow {display:flex;gap:var(--step)}
.answer-field .sound-row {margin-left:0}
.answer-field .minibtn {background:var(--raised-fill);box-shadow:var(--raised-edge)}
.answer-field .minibtn:hover {background:var(--raised-hover)}
.answer-field .voice-action[hidden] {display:none}
.only-text:not(.recording) {display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:end}
${require('breadcrumbs').css}
${require('cards').css}
dialog:has(.feedback textarea) {max-width:min(560px,calc(100vw - 32px))}
@scope (.feedback) {${require('editor/attachment-styles')}}
.feedback-head {display:flex;align-items:center;gap:var(--gap)}
.feedback-head .breadcrumbs {max-width:40%}
.feedback-head [value=back] {--plate-x:0px}
.feedback-head [value=cancel] {margin-left:auto}
.feedback h2,.feedback-options button {display:flex;align-items:center;gap:var(--step)}
.feedback-options {display:grid;gap:var(--gap)}
.feedback-options button {padding:8px 12px;border-radius:var(--radius);background:var(--raised-fill);box-shadow:var(--raised-edge);text-align:left}
.feedback-options button:hover {background:var(--raised-hover)}
.feedback-options small {margin-left:auto;color:var(--muted)}
.feedback .fold-card>summary {padding:2px 6px 2px 12px}
.feedback :where(.feedback-files,.feedback-selection,.feedback-on,.feedback-zip,.feedback-diagnostics .card-body):not([hidden]) {display:grid;gap:var(--step)}
.feedback .feedback-selection:empty,.feedback .feedback-files:not(:has(> :not([hidden]))) {display:none}
.feedback .draft-shell:has(.receiving) {outline:2px solid var(--focus);outline-offset:-1px}
.feedback .answer-field .attach {--plate-x:3px}
.feedback .remove-image.icon-button {position:absolute}
.feedback-preview {white-space:pre-wrap;user-select:text;max-height:12em;overflow:auto}
.feedback-columns,.feedback .zip-file {display:flex;align-items:center;gap:var(--step);flex-wrap:wrap}
.feedback .zip-file {cursor:grab;user-select:none}
.feedback .zip-file svg {width:var(--glyph);height:var(--glyph)}
.feedback .actions {min-height:0}
.feedback label {flex-wrap:nowrap}
.feedback input {flex:none;margin:0}
.feedback .feedback-error {color:var(--error)}
@media (width < 430px) {
  .feedback-head:has(.breadcrumbs) {display:grid;grid-template-columns:auto 1fr auto}
  .feedback-head .breadcrumbs {max-width:100%}
  .feedback-head:has(.breadcrumbs) h2 {grid-column:1/-1;grid-row:2}
  .feedback-head:has(.breadcrumbs) [value=cancel] {grid-column:3;grid-row:1}
  .feedback-options button {display:grid;grid-template-columns:auto 1fr auto;row-gap:0}
  .feedback-options small {grid-area:2/2;margin:0}
  .feedback-options .chevron {grid-area:1/3/3}
}
${require('row-menu').css}
${require('folders/styles')}
.default-folder {display:flex;align-items:center;gap:var(--step)}
.default-folder #folder {display:flex;align-items:center;gap:6px;min-width:0;height:32px;margin-left:auto;padding:0 12px;border-radius:var(--radius);background:var(--raised-fill);box-shadow:var(--raised-edge)}
.default-folder #folder:hover {background:var(--raised-hover)}
.default-folder #folder:is(:active,[aria-expanded=true]) {background:var(--sunken-fill);box-shadow:var(--sunken-edge)}
#folder-label {flex:none}
/* The menu and the dialog float, so their place takes no gap in the row. */
.folder-place {display:contents}
.new-look:not([hidden]) {display:contents}
.known-project:empty {display:none}
.known-project {margin:0;color:var(--muted);font:var(--font-body)}
:is(#folder-name,#folder-path) {overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* The end of a path says more than its start. */
#folder-path {direction:rtl;color:var(--muted)}
#folder-name:has(+ :not([hidden])) {flex:none}
@media (pointer:coarse) {nav {--hit:44px;--row:44px}button,label {min-height:44px}}
.dragging,.dragging * {cursor:grabbing!important;user-select:none}
.dragging #tree .icon-button {visibility:hidden}
.sr-only {position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
#tree :is(.group,.topic) .primary :is(.name,svg,img) {touch-action:none}
.dragging .source .primary {opacity:.48}
.dragging .row.inside {background:var(--select)!important;color:var(--on-select);outline:2px solid var(--focus);outline-offset:-2px}
.guide {position:fixed;pointer-events:none;z-index:2}
.guide {height:2px;background:var(--focus)}
.guide::before {content:'';position:absolute;left:0;top:-3px;border-radius:50%;height:8px;width:8px;background:inherit}
.dragging.invalid,.dragging.invalid * {cursor:not-allowed!important}
#validation:empty {display:none}

/* In Minimal a faint line and the indent show the groups. The color of a project is in its icon. */
:host-context([data-style=Minimal]) {
  & :is(#tree,#sections,#foot,#clowns,#shelf) :is(.project,.row:is(.topic,.history,.section):not(.current,.beside),.empty), & .stacked>.row.topic:not(.current,.beside,:hover) {
    background-color:transparent;background-image:none;
    box-shadow:none;
  }
  & .row .icon-button + .icon-button {margin-left:0}
  & nav {--row-round:var(--radius)}
  & :is(#tree,#sections,#foot,#clowns) .row {border-radius:var(--row-round)}
  & .project>.children {padding-right:0}
  & :is(.finder,nav) {border-bottom-color:transparent}
  & :is(#tree,#sections,#foot,#clowns) .row.beside.beside {background:color-mix(in srgb,var(--accent) 7%,transparent)}
  & nav:not(.dragging) :is(#tree,#sections,#foot,#clowns,#shelf,#found) .row:not(.current):hover {background:var(--action-hover)}
  & nav:not(.dragging) :is(#tree,#sections,#foot,#clowns,#shelf,#found) .row:not(.current):has(>.primary:active) {background:var(--action-down)}
  & nav .row.current.current.current {background:var(--chosen-soft);color:var(--ink);--dot-ground:color-mix(in srgb,var(--main-tone) 15%,var(--paper))}
  & .row.current .name {font-weight:500}
  & .row.current :is(.word,.count) {color:var(--muted)}
  & #foot .row .name {font-weight:400}
  & :is(#clowns:not([hidden]),#foot,#shelf:not([hidden]),.sidebar-head) {border-color:transparent}
  & .children {
    --axis:calc(var(--step) + var(--glyph)/2);
    --guide:color-mix(in srgb,var(--ink) 11%,transparent);
  }
  & .children>.entry::before {
    content:'';position:absolute;left:calc(var(--axis) - var(--indent));top:0;bottom:calc(-1*var(--gap));
    pointer-events:none;border-left:1px solid var(--guide);
  }
  & .children>.entry:last-child::before {bottom:0}
}
:host-context([data-style=Minimal]) {
  & .row.topic[style*=--local-tint]:not(.current) {background:color-mix(in srgb,var(--local-tint) 11%,transparent)}
}
:host-context([data-style=Minimal][data-icons=Line]) :is(.group .project-icon,.row.topic .harness) {
  color:color-mix(in srgb,var(--local-tint,var(--line)) 68%,var(--text));
}
@media (pointer:fine) {:host-context([data-style=Minimal]) nav {--row:28px;--hit:28px}}
`;
