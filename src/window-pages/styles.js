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
/* A page beside the side panel stands in the column of the chat. Its header is the first one there, as that of the chat is. */
.page-beside #main>.window-page {position:relative;inset:auto;grid-area:1/1/-1/2;min-width:0}
.page-beside #main :is(#chatHeader,#chat,#jump,.clown-wait),.page-beside:not(.side-edit) #main>.dockwrap {visibility:hidden}
#main>.window-page #actToggle {margin-left:auto}
.page-beside #main:not(.split)>.window-page>.page-head {padding-right:calc(90px + var(--edge-gap) + var(--update-room,0px))}
.page-beside #main.split>.window-page>.page-head,.page-beside.tabbed:not(.room-right) #main>.window-page>.page-head {padding-right:calc(var(--edge-gap) - 2px)}
.page-beside.room-left #main>.window-page>.page-head {padding-left:calc(var(--edge-gap) + 28px)}
/* The panel takes the place of the page, or grows over it. The name of the page is in the sidebar then. */
.page-beside #main:is(.split.compact-pane,.expanded)>.window-page {display:none}
body.page-beside:not(.home) #main.expanded:not(.compact-pane) {grid-template-columns:0 0 minmax(0,1fr)}
.page-beside.room-left #main.expanded:not(.compact-pane) #panelHeader {padding-left:calc(var(--edge-gap) + 28px)}
`;
