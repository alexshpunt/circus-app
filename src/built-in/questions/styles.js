// Only the layout. Every plate, color, icon, field and button has the styles of Circus.
module.exports = `
.ask-user-tab {outline:none}
/* The context brings its own buttons for comments. A second row, only on the list, would move the steps under the pointer. */
.review-frame:has(>.changes-view .ask-user-tab)>.review-head {display:none}
.ask-user-tab [hidden] {display:none}
.ask-body {display:flex;flex:1;flex-direction:column;min-height:0}
.ask-steps {display:flex;flex:1;min-width:0;overflow-x:auto;scrollbar-width:none}
.ask-steps button {flex:none}
.ask-context {display:flex;flex-direction:column;min-height:0}
.ask-context>.review-frame {flex:1;min-height:0}
body>.ask-context {position:fixed;left:-900px;width:800px;height:600px;visibility:hidden}
.ask-context .review-bar {align-items:flex-start}
.ask-context .ask-steps {flex-wrap:wrap;row-gap:0}
.ask-context .ask-steps button svg {color:var(--ink-secondary)}
.ask-answer {padding:8px;overflow:auto}
.ask-answer .ask,.reply-block .ask {margin:0;animation:none}
.ask.later {background:color-mix(in srgb,var(--ink-secondary) 5%,var(--bg))}
.ask .annotations {margin:0 0 4px}
.ask-head {display:flex;align-items:flex-start;gap:8px}
.ask-head strong {flex:1;min-width:0;white-space:pre-line}
.ask-prompt {flex:1;min-width:0;font-weight:600}
.ask-head :is(.ask-prompt,.ask-prompt>p):first-child {margin-top:0}
.ask>.reply-embed {margin:0}
.ask-row .md>p {margin:0}
.ask-row .reply-embed {margin-block:4px}
.ask-row .reply-embed img {max-height:200px;cursor:inherit}
.ask-row .embed-page {pointer-events:none}
.ask-head .iconbtn {margin:-4px -6px -4px 0}
.ask-head .minibtn {flex:none;margin-block:-4px}
.ask .ask-fact.ask-fact {margin:0;color:var(--ink-secondary)}
.ask-fact strong {font-weight:600;color:var(--text)}
.ask-link {padding:0;border:0;background:none;color:var(--panel-accent);font:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.ask-options {display:grid;gap:6px}
.ask-row.view-row {width:100%;height:auto;min-height:36px;padding-block:7px}
.ask-row.view-row span:not(.ico) {white-space:normal;overflow-wrap:anywhere}
.ask-row.view-row small {flex:0 1 auto;max-width:60%;text-align:right;overflow-wrap:anywhere}
.ask-row.view-row .ask-key {flex:none;width:16px;text-align:center}
.ask-list {flex:1;min-height:0;overflow:auto;padding:8px}
.ask-list>.fold-card+.fold-card {margin-top:8px}
.ask-list .minibtn {flex:none}
.ask-waiting {--card-tint:#ffb52e;--card-share:9%}
.ask-lead {display:grid;flex:none;place-items:center;width:16px;height:20px}
/* The card is the frame of its form. */
.ask-list .ask {margin:0;padding:0;border-radius:0;background:none;box-shadow:none}
.ask-list .card-body>.md {margin-bottom:12px}
.ask-head small {color:var(--ink-secondary);font-size:12px}
.ask-end .launch-error {margin:0}
:is(.ask-answer,.card-body) .ask-end .launch-error {margin-top:12px}
.reply-block .ask~* .ask-actions {margin-top:12px}
.reply-block .launch-error {margin:12px 0}
.ask-inbox .page-head h1 {min-width:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ask-inbox .page-head small {flex:0 3 auto;min-width:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ink-secondary);font-size:12px;font-variant-numeric:tabular-nums}
.ask-inbox .page-head .minibtn {flex:none}
.ask-inbox .page-head .minibtn svg {display:none;width:16px;height:16px}
.ask-mark,.ask-mark .harness {display:block;flex:none;width:16px;height:16px}
.ask-inbox .ask-answer {padding:12px 24px 16px}
.ask-inbox .ask-answer>* {box-sizing:border-box;width:100%;max-width:calc(var(--line) + 28px);margin-inline:auto}
/* The question follows a short text. With a long one it stays at the bottom, and the text scrolls. */
.ask-inbox .content-split:not(.with-files)>.ask-context {flex:0 1 auto;height:auto}
/* The stage of the viewers does not take the height of its content (container-type:size), so a short text would have none. */
.ask-inbox .content-split:not(.with-files) .review-stage {container-type:inline-size}
.ask-inbox .answer-page {padding-inline:24px}
/* The text stands over the words of the form, which has 14px of padding. */
.ask-inbox .answer-page>.reply {width:min(100%,calc(var(--line) + 28px));padding-inline:14px}
.ask-user-tab :is(.minibtn,.mainbtn):disabled {opacity:.5;cursor:default}
@container (width < 480px) {
  .ask-inbox :is(.ask-answer,.answer-page) {padding-inline:12px}
  .ask-inbox .page-head .minibtn svg {display:block}
  .ask-inbox .page-head .minibtn span {display:none}
}
`;
