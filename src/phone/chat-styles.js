// A chat and its work on a phone. The work lies over the chat and comes from the right.
const WORK = ':is(#panelHeader,#activity,#documents,.panel-tiles)';
module.exports = `
html:has(.phone) {-webkit-text-size-adjust:100%;text-size-adjust:100%}
.phone {--action-hit:36px;--action-width:36px;touch-action:pan-x pan-y}
.phone #main {overflow:hidden;overflow:clip}
.phone button {-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
.phone .pane-head {--row-gap:0px;padding-inline:4px}
.phone .pane-head .icon-button {--plate-x:5px;--plate-y:5px;width:36px;height:42px}
.phone .pane-head.pane-head.pane-head {padding-inline:4px!important}
.phone-back:not(.phone *),.phone-name:not(.phone *) {display:none}
.phone #paneTitle.phone-title {visibility:visible;flex:0 1 auto;margin:0 auto 0 0;height:36px}
.phone :is(#paneTabs,#addPane,#expandPanel,#closePane,#divider) {display:none!important}
.phone-name {flex:1;min-width:0;font:var(--font-title);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* A page, such as the settings, is a panel of its own. */
.phone .window-page {inset:0;z-index:20}
.phone:is(.page-open,.page-beside) #paneTitle.phone-title {visibility:hidden}
.phone .window-page .page-back.page-back {display:grid}
.phone .window-page .page-head .breadcrumbs {display:none}
/* The header has the name of the page already. */
.phone .settings-page>div>h2:first-child {display:none}
.phone .settings-page :is(.minibtn,.mainbtn,.settings-pick,input:not([type=checkbox],[type=radio],[type=range],[type=color])) {min-height:36px}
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
/* A wide table moves under the finger, so that no word breaks in a narrow column. */
.phone .md table {display:block;width:fit-content;max-width:100%;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none}
.phone .md :is(th,td) {min-width:5em;overflow-wrap:break-word}
/* Below a message only Copy and the menu stay. What is on now keeps its button. */
.phone .acts {padding-top:2px}
.phone .acts .iconbtn {width:36px;height:36px}
.phone .acts .iconbtn:not([data-more],[title=Copy],.reaction,.open,[aria-pressed=true],[title^=Stop]) {display:none}
/* The field and what stands around it. The buttons of the extensions are rows of the menu of the plus. */
.phone :is(#sideDraft,#messageTools) {display:none!important}
.phone #main .composer :is(#attach,#dictate) {width:36px!important;height:36px!important}
.phone #input::placeholder {white-space:nowrap}
.phone #main .composer :is(#send,#sendTake,#endCall) {width:44px;height:36px}
.phone .compose-stack .minibtn {min-height:36px}
/* The settings of the chat are one row that a finger moves. A new chat has a second one for its place. */
.phone #main .compose-stack .options {
  flex-wrap:nowrap;justify-content:flex-start;gap:0 1px;margin:4px -10px 0;padding:2px 12px;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;
}
.phone #main .options .chip {flex:none;height:36px;padding-inline:10px;overflow:visible}
.phone #main .options #sessionInfo {order:1;flex:none;margin:0 0 0 10px}
.phone.home #main .compose-stack .options {flex-wrap:wrap;row-gap:6px}
.phone .launcher.place {flex:0 0 100%;overflow-x:auto;padding:2px;margin:-2px;scrollbar-width:none}
/* With the keyboard, the messages and the field need the whole rest. */
.phone-keys :is(#plans,#extensionLines,.hello),.phone-keys:not(.home) .options {display:none!important}
/* A phone on its side is low, so these plates share one row. */
@media (max-height:430px) {
  /* No state: each state has the height of the window. */
  .phone .compose-stack:has(>#plans>:not([hidden])):has(>#extensionViews>:not([hidden])) {
    /* No state: see above. */
    display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-auto-flow:dense;column-gap:8px;
  }
  /* No state: see above. */
  .phone .compose-stack>:not(#plans,#extensionViews) {grid-column:1/-1}
}
/* The rows of the work begin at the top, where the eye starts to read. */
.phone #docNew {padding:12px}
.phone #docNew::before {display:none}
.phone .view-rows {max-width:none}
.phone .view-row {height:42px}
/* A picture has the whole screen, and a swipe opens the next one. */
.phone #imageViewer.whole {--strip:0px;background:#0c0d10}
.phone #imageViewer>:is(.prev,.next) {display:none}
.phone #imageViewer header {height:52px;padding:0 6px 0 14px}
.phone #imageViewer header>button {height:37px}
.phone #imageViewer header>.close-preview {width:37px}
.phone #imageViewer>:is(.photo-stage,.review-frame) {inset:52px 0 0;border-radius:0}
.phone #imageViewer>.photo-stage {overflow:hidden;touch-action:none}
.phone #imageViewer>.photo-stage>img {cursor:default}
.phone .picture-frame {touch-action:pan-x pan-y}
.phone :is(.draws,.grown-big) .picture-frame {touch-action:none}
.phone .picture-page.grown-big {overflow:hidden}
.phone .grown-big>.picture-hint {visibility:hidden}
.phone .picture-page :is(.picture-pin,.remove-line) {scale:calc(1/var(--grown,1));transform-origin:0 100%}
.phone .picture-page :is(.picture-pin.flip,.remove-line.before) {transform-origin:100% 100%}
/* The cross of a narrow drawing is below it. */
.phone .picture-page .remove-line.low {transform-origin:0 0}
.phone .picture-bar :is([data-tool],.picture-steps button,[data-ink],.custom>button) {min-width:36px}
/* No hover shows the cross of a file. In the text it would cover the picture, and there the keyboard removes it. */
.phone .attachment-shelf button.remove-image.remove-image:enabled {opacity:1}
.phone .attachment-shelf button.remove-image::after {content:'';position:absolute;inset:-6px}
.phone .inline-file button.remove-image {display:none}
`;
