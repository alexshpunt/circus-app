module.exports = `
.row-menu.folder-menu {max-width:min(460px,calc(100vw - 16px))}
/* The folder of Automatic takes all the room that the word leaves. */
.folder-menu .main:has(+ .path) {flex:none}
.folder-menu .value.path {max-width:none;min-width:0;margin-left:auto;font-weight:400}
/* The menu of a new project stands in its dialog. */
.prompt .folder-menu {margin:0}
/* An error takes its line from the list, so the dialog keeps its height. */
.folder-view {display:flex;flex-direction:column;gap:12px;height:238px}
.folder-list {flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--muted) 35%,transparent) transparent}
.folder-list button {display:flex;align-items:center;gap:10px;width:100%;height:30px;min-height:0;margin:0;padding:0 8px;border:0;border-radius:6px;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;outline:none}
.folder-list button + button {margin-top:2px}
.folder-list button:is(:hover,:focus-visible) {background:var(--raised-hover);box-shadow:var(--raised-edge)}
.folder-list button:active {background:var(--sunken-fill);box-shadow:var(--sunken-edge)}
.folder-list button:focus-visible {outline:1px solid var(--row-focus);outline-offset:-2px}
.folder-list svg {flex:none;width:16px;height:16px}
.folder-list span {overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.folder-list p {margin:0;padding:6px 8px;color:var(--muted)}
.folder-dialog .error {color:var(--err)}
.folder-dialog .error:empty {display:none}
.folder-dialog .actions button:disabled {opacity:.65;cursor:default}
`;
