module.exports = `
.window-page {
  position:absolute;inset:33px 0 0;display:flex;flex-direction:column;container-type:inline-size;
  background:var(--bg);color:var(--text);font:14px/20px 'Segoe UI',system-ui,sans-serif;outline:none;
}
.window-page[hidden] {display:none}
.tabbed .window-page {inset:0}
.page-open #main {visibility:hidden}
.window-page>.page-head {flex:none;gap:8px;border-bottom:1px solid var(--sidebar-rule)}
.page-head h1 {margin:0;font-size:14px;line-height:20px;font-weight:600}
.window-page>.page-head:not(.sections-outside *) {padding-left:calc(var(--edge-gap) - 2px)}
.room-left .window-page>.page-head {padding-left:calc(var(--edge-gap) + 28px)}
/* The sidebar of the window has the rows and the way back. */
.sections-outside .page-back {display:none}
`;
