// The look of Files. The frame is that of all views in the side panel, the tree that of Changes.
module.exports = `
/* Without a file the tree has the whole panel. */
:is(#docFiles,.tree-view).no-file .file-tree {width:100%;border:0}
:is(#docFiles,.tree-view).no-file .review-stage {display:none}
.tree-view .files-toggle {margin-right:auto}
/* Where the file is. Without room the folder goes first and the name stays. */
#docFiles.no-file .files-toggle {display:none}
.file-path {flex:1;display:flex;min-width:0;margin:0 8px 0 6px;white-space:nowrap;color:var(--muted)}
.file-path>* {min-width:0;overflow:hidden;text-overflow:ellipsis}
.file-path>:first-child {flex-shrink:9999}
.file-path>:nth-child(2) {flex:none}
.file-path>:last-child {color:var(--text)}
@container (max-width:420px) {
  .file-path>:not(:last-child) {display:none}
}
/* In a view of an extension. It takes the box, also one that is a row or a column. */
.file-view {flex:1;min-width:0}
.file-view .review-file {padding-inline:8px;overflow:hidden;text-overflow:ellipsis}
/* The plate stands 4px from its neighbors. A single button has 2px of its own, Undo of a picture has none. */
:is(#docFiles,.embed-head) .open-with {flex:none;margin-inline:var(--open-gap,4px) 2px}
#docFiles .open-with:has(+ .draw-view[hidden]):has(~ .picture-steps:not([hidden])) {margin-right:4px}
/* A narrow bar keeps the logo of the app and the chevron. The menu says its name. */
@container (max-width:460px) {
  :is(#docFiles,.embed-head) .open-with {--main-cell:var(--action-width)}
  :is(#docFiles,.embed-head) .open-with span:not(.ico,.chevron) {display:none}
}
#main .text-page {padding:8px 0 40vh}
#main .text-page .code-rows {background:none}
#main .text-page .code-block {content-visibility:auto;contain-intrinsic-height:auto calc(var(--rows) * 1lh)}
.changes-view .md pre code {padding:0;background:none}

.file-message {display:grid;justify-items:center;align-content:center;gap:8px;min-height:100%;padding:24px;text-align:center;color:var(--muted)}
.file-message h2 {margin:0;font:var(--font-title);color:var(--text)}
.file-message p {margin:0}
.file-message button {margin-top:6px}
.file-cut {margin:0;padding:12px;text-align:center;color:var(--muted)}
/* The words of an open comment that are no longer in the file. */
.gone-text {position:absolute;z-index:3;inset:0 0 auto;margin:0;padding:8px 14px;max-height:30%;overflow:auto;white-space:pre-wrap;text-decoration:line-through;color:var(--muted);background:var(--composer);border-bottom:1px solid var(--rule)}
.gone-text[hidden] {display:none}

/* The pages lie on the panel as sheets of paper, white in every theme. */
.paper-pages {padding:12px}
.paper {position:relative;container-type:inline-size;width:100%;max-width:860px;margin:0 auto 12px;background:#fff;border-radius:3px;box-shadow:0 0 0 1px var(--rule),0 2px 8px var(--lift)}
.paper img {display:block;width:100%;height:100%;border-radius:inherit;user-select:none}
.page-part,.page-figure {position:absolute;margin:0}
.page-part {color:transparent;font-family:'Segoe UI',sans-serif;white-space:pre}
.page-part span {position:absolute;transform-origin:0 0;cursor:var(--cursor-text)}
/* The drawn words stay visible under the selection. */
.page-part::selection {background:none}
.page-part ::selection {color:transparent;background:color-mix(in srgb,var(--accent) 27%,transparent)}

/* A sheet keeps its letters, numbers and tabs in view. The paper is white in every theme, as in the pages. */
.sheet-page:not([hidden]) {display:flex;flex-direction:column;overflow:hidden;scrollbar-gutter:auto;overflow-wrap:normal}
.sheet-grid {position:relative;flex:1;min-height:0;overflow:auto;scrollbar-width:thin;user-select:none;background:#fff;color:#1b2a3a}
.sheet-grid[hidden] {display:none}
.sheet-grid table {table-layout:fixed;border-collapse:separate;border-spacing:0;font-size:13px}
.sheet-grid :is(td,th) {box-sizing:border-box;height:22px;padding:0 6px;border:solid #e3e7eb;border-width:0 1px 1px 0;line-height:20px;white-space:nowrap}
.sheet-grid th {position:sticky;z-index:1;font-weight:400;font-size:12px;text-align:center;color:#5b6b7b;background:#f4f6f8}
.sheet-grid thead th {top:0;z-index:2}
.sheet-grid th:first-child {left:0}
.sheet-grid thead th:first-child {z-index:3}
.sheet-grid td {position:relative;cursor:cell}
.sheet-grid td:focus-visible {outline:2px solid var(--panel-accent);outline-offset:-2px}
.sheet-grid .number-cell {text-align:right;font-variant-numeric:tabular-nums}
.sheet-grid .title-cell {font-size:17px;font-weight:600;overflow:visible}
.sheet-grid .head-cell {color:#fff;background:#1f4e79;font-weight:600}
.sheet-grid .bold-cell {font-weight:600}
.sheet-grid .total-cell {border-top:2px solid #1f4e79;font-weight:600}
.sheet-grid td[style] {background:linear-gradient(90deg,#f2a7a0 var(--bar),transparent 0)}
.sheet-grid td:is(.picked,.review-target,.review-current) {outline:0;border-radius:0}
.sheet-grid td:is(.picked,.review-target,.review-current)::after {content:'';position:absolute;inset:-1px;pointer-events:none;background:color-mix(in srgb,var(--panel-accent) 16%,transparent)}
.sheet-grid td:is(.picked,.review-current)::after {background:color-mix(in srgb,var(--panel-accent) 32%,transparent)}
.no-comments :is(.sheet-grid td,.sheet-chart) {cursor:default}
.sheet-chart {position:absolute;border:1px solid #d0d7de;background:#fff;cursor:pointer}
.sheet-chart svg {display:block;fill:#4f81bd;font-size:11px}
.sheet-chart path {stroke:#e3e7eb}
.sheet-chart text {fill:#5b6b7b}
.sheet-chart .chart-title {font-size:14px;fill:#1b2a3a}
.sheet-bar {--tab-under:#fff;--tab-ink:#1b2a3a}
`;
