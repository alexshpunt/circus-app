// The tree of files. With enough room it stands next to the page, otherwise it floats over it as a menu.
module.exports = `
.changes-view {position:relative;display:flex;flex:1;min-height:0}
.changes-view>.review-stage {min-width:0}
.file-tree {flex:none;display:flex;flex-direction:column;width:clamp(208px,24cqi,300px);padding:8px 4px 0;border-right:1px solid var(--rule)}
.file-tree[hidden] {display:none}
:is(#docChanges,#docFiles,.tree-view):not(.tree-beside,.no-file) .file-tree {
  position:absolute;z-index:6;top:4px;left:4px;width:min(300px,100% - 8px);max-height:calc(100% - 8px);padding:5px;
  border:0;border-radius:9px;background:var(--composer);box-shadow:var(--raised-edge),0 8px 26px var(--lift),0 2px 6px var(--lift);
}
.tree-head {flex:none;display:flex;gap:4px}
.tree-head .pop-filter {flex:1;min-width:0;width:auto}
/* A filter of an extension, and the settings of the tree. */
:is(.tree-only,.tree-more) {flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:6px}
:is(.tree-only,.tree-more) svg {display:block;width:var(--icon-size);height:var(--icon-size)}
:is(.tree-only,.tree-more):is(:hover,.open,[aria-expanded=true]) {background:color-mix(in srgb,var(--text) 7%,transparent)}
.tree-only[aria-pressed=true] {background:color-mix(in srgb,var(--panel-accent) 15%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--panel-accent) 45%,transparent)}
:is(.tree-only,.tree-more):focus-visible {outline:2px solid var(--row-focus);outline-offset:-2px}
.tree-rows {min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
.tree-beside .tree-rows {padding-bottom:8px}
/* The user can have the trees on the right, see tree-side.js. The button of the tree goes with it. */
[data-tree-side=right] .tree-beside .changes-view {flex-direction:row-reverse}
[data-tree-side=right] .tree-beside:not(.no-file) .file-tree {border-right:0;border-left:1px solid var(--rule)}
[data-tree-side=right] :is(#docChanges,#docFiles,.tree-view):not(.tree-beside,.no-file) .file-tree {left:auto;right:4px}
[data-tree-side=right] :is(#docChanges,#docFiles,.tree-view) .files-toggle {order:1;margin-right:0}
[data-tree-side=right] :is(#docChanges,.tree-view) .files-toggle {margin-left:auto}
.tree-row {position:relative;display:flex;align-items:center;gap:7px;width:100%;height:28px;padding:0 8px 0 calc(8px + 16px*var(--level));border-radius:6px;text-align:left;white-space:nowrap}
.tree-row[hidden],.tree-notes[hidden] {display:none}
.tree-row:hover {background:color-mix(in srgb,var(--text) 7%,transparent)}
/* The fill is what the page shows: all files or one. The bar is the file at its top while all are there. */
.tree-row[aria-selected=true] {background:color-mix(in srgb,var(--panel-accent) 15%,transparent)}
.tree-row[aria-current]:not([aria-selected=true])::before {content:'';position:absolute;inset:6px auto 6px 0;width:3px;border-radius:2px;background:var(--panel-accent)}
.tree-row:focus-visible {outline:2px solid var(--row-focus);outline-offset:-2px}
.tree-row bdi {overflow:hidden;text-overflow:ellipsis}
.tree-row>.ico,.tree-row>.ico svg,.file-sign svg {display:block;flex:none;width:var(--icon-size);height:var(--icon-size)}
.file-sign {flex:none}
.file-sign:not(.okc,.errc) {color:var(--muted)}
.file-sign svg {fill:none;stroke:currentColor;stroke-width:1.300;stroke-linecap:round;stroke-linejoin:round}
.tree-row small {flex:1 9999 auto;overflow:hidden;text-overflow:ellipsis;color:var(--muted)}
/* The kind of a file. Without room for the whole word it goes to a second line, which nobody sees. */
.tree-row .tree-kind {flex:1 1 0;display:flex;flex-wrap:wrap;height:1lh}
.tree-kind::before {content:'';width:1px;height:1lh}
.tree-notes {display:flex;align-items:center;gap:4px;margin-left:auto;color:var(--muted);font-variant-numeric:tabular-nums}
.tree-notes svg {display:block;width:12px;height:12px}
.tree-empty {margin:0;padding:6px 8px;color:var(--muted)}
.tree-empty[hidden] {display:none}

/* The way through the files: the tree, then the file before and the file after. */
.review-bar .file-steps {margin-inline:2px}
.review-bar .file-steps button {min-width:28px;padding:0}
.file-steps [data-step="1"] svg {rotate:180deg}
.diff-page .changed-file[hidden] {display:none}
.files-total {margin:0 auto 0 6px;overflow:hidden;white-space:nowrap}
/* In a narrow bar the sum stands below the buttons. */
@container (max-width:419px) {
  #docChanges .review-bar {flex-wrap:wrap}
  .files-total {order:1;flex:1 1 40%;margin:0 0 0 9px}
  #docChanges .file-steps {margin-right:auto}
  #docChanges .diff-view {margin-left:2px}
}
`;
