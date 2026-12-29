// What Circus itself shows of extensions: the box around their views, and the line of one that failed.
const esc = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;');

module.exports = {
  errorHtml:(title, message) => `<div class="extension-error" role="alert"><strong>${esc(title)} does not work in this chat.</strong>
    <span>${esc(message)}</span><button class="minibtn" data-settings>Settings</button></div>`,
  styles:require('panels/content-split').styles + `
.reply-block {margin-block:12px}
.reply-block:empty {display:none}
.message-footer,.message-footer>span {display:flex;align-items:center}
.message-footer:empty,.message-footer>span:empty {display:none}
.acts:not(.left) .message-footer {order:-1}
/* What an extension draws in its tab keeps the size that it has without the comments. */
.tab-page {display:flex;flex-direction:column;scrollbar-gutter:auto}
.tab-content {display:flex;flex-direction:column;flex:1;min-height:0}
/* A content with comments of its own in the tab brings the buttons. */
.review-frame:has(>.changes-view .takes-comments .review-bar .inspect)>.review-head {display:none}
/* The Windows app paints a page above the window, also above the line that resizes the panel. So the page starts beside it. */
.site-stage {margin-left:var(--grip-room)}
.site-place {position:absolute;inset:0;background:0 0 / 100% auto no-repeat}
.home :is(#extensionViews,#extensionErrors) {display:none}
/* The words of an open comment that are gone take a line of their own in a view, which has no room to spare. */
.extension-frame>.gone-text {position:static;max-height:15vh;margin-bottom:8px}
.extension-view {outline:none}
.extension-view.over-note {cursor:pointer}
/* A row above the message field. The chat scrolls below it. */
.extension-view>.view-row {width:100%;margin-bottom:8px;background:linear-gradient(var(--raised-fill) 0 0) var(--bg)}
.extension-view>.view-row:hover {background:linear-gradient(var(--raised-hover) 0 0) var(--bg)}
.extension-view>.view-row>svg:last-child {color:var(--ink-secondary);stroke:currentColor}
.extension-error {
  display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;align-items:center;margin-bottom:8px;padding:12px 14px;border-radius:11px;
  background:var(--bg);box-shadow:var(--raised-edge);font:13.2px/19px "Segoe UI",system-ui,sans-serif;
}
.extension-error strong {font-weight:600;color:var(--err);overflow-wrap:anywhere}
.extension-error span {grid-row:2;color:var(--ink-secondary);overflow-wrap:anywhere;user-select:text}
.extension-error .minibtn {grid-row:1/3;grid-column:2}
`
};
