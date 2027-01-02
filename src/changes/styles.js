// The look of Changes. The lines of code are those of an open step, see steps/steps.css.
module.exports = `
#main .diff-page {position:relative;padding:0 0 40vh 8px;overflow-wrap:normal;scrollbar-width:thin}
#main .diff-page .changed-file {margin-top:8px;border-radius:8.8px;overflow:clip;background:var(--raised-fill);box-shadow:var(--raised-edge)}
#main .changed-file>summary {position:sticky;top:0;z-index:2;min-height:31px;padding-inline:9px;line-height:31px;background:var(--chrome)}
#main .changed-file>summary:hover {background:linear-gradient(var(--hover),var(--hover)) var(--chrome)}
#main .changed-file[open]>summary {border-bottom:1px solid var(--hairline)}
#main .changed-file>summary strong {font-weight:var(--strong,600)}
#main .changed-file>summary:focus-visible {outline-offset:-2px}
.no-changes {margin:0;padding:24px 8px;color:var(--muted)}
.changed-file .file-note {margin:0;padding:12px 9px;color:var(--muted)}
.review-bar .diff-view {flex:none;margin-right:2px}

#main .diff-page .code-row {position:relative}
#main .diff-page .code-row .number {cursor:pointer}
#main .diff-page .code-row .number:hover {color:var(--panel-accent);opacity:1;font-weight:var(--strong,600)}
:is(#main,.window-page) .diff-page :is(.code-row.picked,.code-row.review-current,.code-row.review-target) {outline:none;border-radius:0}
:is(#main,.window-page) .diff-page :is(.code-row.picked,.code-row.review-current)::after {content:'';position:absolute;inset:0;pointer-events:none;background:color-mix(in srgb,var(--panel-accent) 14%,transparent)}
:is(#main,.window-page) .diff-page :is(.code-row.picked,.code-row.review-current,.code-row.review-target) {box-shadow:inset 3px 0 var(--panel-accent)}
:is(#main,.window-page) .diff-page .code-row.review-target {cursor:pointer}

/* The button of a block shows while the pointer is over the block, and on focus. Its line keeps the place for it. */
#main .code-row:has(>.change-note) code {padding-right:32px}
#main .change-note {
  position:absolute;z-index:1;top:-2px;right:4px;width:26px;height:22px;display:grid;place-items:center;opacity:0;
  border-radius:6px;color:var(--text);background:var(--raised-fill);box-shadow:var(--raised-edge);
}
#main .no-comments .change-note {display:none}
#main .no-comments .diff-page .code-row .number {cursor:auto}
#main .change-note :is(.ico,svg) {width:14px;height:14px}
#main .change-note:hover {background:var(--raised-hover)}
#main :is(.code-row.hot>.change-note,.change-note:focus-visible) {opacity:1}

/* Both sides share their rows, so a long line on one side keeps the other one level with it. */
#main .split-code {display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
#main .code-side {display:grid;grid-template-rows:subgrid;min-width:0}
#main .code-side+.code-side {border-left:1px solid var(--hairline)}
#main .code-fill {background:repeating-linear-gradient(-45deg,transparent 0 4px,color-mix(in srgb,var(--text) 5%,transparent) 4px 5px)}
#main .diff-page[data-side=old] .code-side[data-side=new] code,
#main .diff-page[data-side=new] .code-side[data-side=old] code {user-select:none}
`;
