// A chat and its work on a phone. The work lies over the chat and comes from the right.
const WORK = ':is(#panelHeader,#activity,#documents,.panel-tiles)';
module.exports = `
html:has(.phone) {-webkit-text-size-adjust:100%;text-size-adjust:100%}
.phone {--action-hit:39px;--action-width:39px;touch-action:pan-x pan-y}
/* Messages have the size that people read on a phone, and an iPhone zooms into a field with less. Both are 16px with the scale. */
.phone :is(.md,.bubble) {font-size:14.1px}
.phone :is(input,textarea,[contenteditable=true]) {font-size:14.1px!important}
.phone #main {overflow:hidden;overflow:clip}
.phone button {-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
.phone .pane-head {--row-gap:0px;padding-inline:4px}
.phone .pane-head .icon-button {--plate-x:6.5px;--plate-y:6.5px;width:39px;height:42px}
.phone .pane-head.pane-head.pane-head {padding-inline:4px!important}
.phone-back:not(.phone *),.phone-name:not(.phone *) {display:none}
.phone #paneTitle.phone-title {visibility:visible;flex:0 1 auto;margin:0 auto 0 0;height:39px}
.phone :is(#paneTabs,#addPane,#expandPanel,#closePane,#divider) {display:none!important}
.phone-name {flex:1;min-width:0;font:var(--font-title);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* A page, such as the settings, is a panel of its own. */
.phone .window-page {inset:0;z-index:20}
.phone:is(.page-open,.page-beside) #paneTitle.phone-title {visibility:hidden}
.phone .window-page .page-back.page-back {display:grid}
.phone .window-page .page-head .breadcrumbs {display:none}
/* The header has the name of the page already. */
.phone .settings-page>div>h2:first-child {display:none}
.phone .settings-page :is(.minibtn,.mainbtn,.settings-pick,input:not([type=checkbox],[type=radio],[type=range],[type=color])) {min-height:39px}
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
.phone .acts .iconbtn {width:39px;height:39px}
.phone .acts .iconbtn:not([data-more],[title=Copy],.reaction,.open,[aria-pressed=true],[title^=Stop]) {display:none}
/* The field and what stands around it. The buttons of the extensions are rows of the menu of the plus. */
.phone :is(#sideDraft,#messageTools) {display:none!important}
/* A button looks as large as on other phones, and a finger hits 44px around it. */
.phone #main .composer :is(#attach,#dictate) {width:32px!important;height:32px!important}
.phone #main :is(.composer :is(#attach,#dictate,#send,#sendTake,#endCall),.options .chip) {position:relative}
.phone #main :is(.composer :is(#attach,#dictate,#send,#sendTake,#endCall),.options .chip)::after {content:'';position:absolute;inset:-4px 0}
.phone #input::placeholder {white-space:nowrap}
.phone #main .composer :is(#send,#sendTake,#endCall) {width:40px;height:32px}
.phone .compose-stack .minibtn {min-height:39px}
/* The settings of the chat are one row that a finger moves. A new chat has a second one for its place. */
.phone #main .compose-stack .options {
  flex-wrap:nowrap;justify-content:flex-start;gap:0 1px;margin:2px -10px 0;padding:5px 12px;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;
}
.phone #main .options .chip {flex:none;height:28px;padding-inline:8px;gap:5px;font-size:11.8px;overflow:visible}
.phone #main .options .chip .ico svg {width:14px;height:14px}
/* The row goes on where it fades. */
.phone:not(.home) #main .compose-stack .options {padding-right:28px;mask-image:linear-gradient(to left,transparent,#000 28px)}
.phone #main .options #sessionInfo {order:1;flex:none;margin:0 0 0 10px;font-size:11.8px}
.phone.home #main .compose-stack .options {flex-wrap:wrap;row-gap:8px}
/* The place of a new chat fits into the row: long names end with dots. */
.phone .launcher.place {flex:0 0 100%;min-width:0}
.phone #main .place .chip {flex:0 1 auto;min-width:0}
.phone .place .ico {flex:none}
.phone .place .chip>span:not(.ico) {min-width:0;overflow:hidden;text-overflow:ellipsis}
/* A new chat has its field at the lower edge, as each chat, and the greeting has the middle of the rest. */
.phone.home:not(.editing) #main .dockwrap {bottom:0;justify-content:flex-end;gap:0;padding-bottom:7px}
.phone.home .hello {flex:1;min-height:0;justify-content:center;padding-bottom:10px;overflow:hidden}
.phone.home .greet {font-size:21px;line-height:1.25;text-wrap:balance}
/* With the keyboard, the messages and the field need the whole rest. */
.phone-keys :is(#plans,#extensionLines,.hello),.phone-keys:not(.home) .options {display:none!important}
/* A phone on its side is low, so these plates share one row. */
@media (max-height:430px) {
  /* No state: each state has the height of the window. */
  .phone.home .circus-stage {zoom:.75}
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
.phone .view-row {height:39px}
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
.phone .picture-bar :is([data-tool],.picture-steps button,[data-ink],.custom>button) {min-width:39px}
/* No hover shows the cross of a file. In the text it would cover the picture, and there the keyboard removes it. */
.phone .attachment-shelf button.remove-image.remove-image:enabled {opacity:1}
.phone .attachment-shelf button.remove-image::after {content:'';position:absolute;inset:-6px}
.phone .inline-file button.remove-image {display:none}
`;
