// A chat and its work on a phone. The work lies over the chat and comes from the right.
const WORK = ':is(#panelHeader,#activity,#documents,.panel-tiles)';
module.exports = `
html:has(.phone) {-webkit-text-size-adjust:100%;text-size-adjust:100%}
.phone {--action-hit:36px;--action-width:36px;touch-action:pan-x pan-y}
.phone #main {overflow:hidden}
.phone .pane-head {--row-gap:0px;padding-inline:4px}
.phone .pane-head .icon-button {--plate-x:5px;--plate-y:5px;width:36px;height:42px}
.phone .pane-head.pane-head.pane-head {padding-inline:4px!important}
.phone-back:not(.phone *),.phone-name:not(.phone *) {display:none}
.phone #paneTitle.phone-title {visibility:visible;flex:0 1 auto;margin:0 auto 0 0;height:36px}
.phone :is(#paneTabs,#addPane,#expandPanel,#closePane,#divider) {display:none!important}
.phone-name {flex:1;min-width:0;font:var(--font-title);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* The chat stays below its work, so that it is there when a finger moves the work away. */
.phone #main.split.compact-pane #chat {display:block}
.phone #main.split.compact-pane :is(#chatHeader,.dockwrap) {display:flex}
.phone #main.split.compact-pane:not(.phone-moves) :is(#chat,#chatHeader),
.phone:not(.side-edit) #main.split.compact-pane:not(.phone-moves) .dockwrap {visibility:hidden}
.phone #main.split.compact-pane ${WORK} {transform:translateX(var(--work-x,0))}
.phone #main.split.compact-pane #panelHeader {z-index:12;background:var(--paper-fill,var(--bg))}
.phone #main.split.compact-pane :is(#activity,#documents) {position:relative;z-index:11;background:var(--paper-fill,var(--bg))}
.phone-under {
  position:absolute;inset:0;z-index:10;display:flex;flex-direction:column;background:var(--paper-fill,var(--bg));pointer-events:none;
}
.phone-under>.pane-head {flex:none}
.phone-under>#docNew {flex:1;min-height:0}
/* The rows of the work begin at the top, where the eye starts to read. */
.phone #docNew {padding:12px}
.phone #docNew::before {display:none}
.phone .view-rows {max-width:none}
.phone .view-row {height:42px}
`;
