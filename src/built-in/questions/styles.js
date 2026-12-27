// Only the layout. Every plate, color, icon, field and button has the styles of Circus.
module.exports = `
.ask-user-tab {outline:none}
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
.ask-list {flex:1;min-height:0;overflow:auto;padding:8px 12px 16px}
.ask-group {display:flex;align-items:center;min-height:32px;margin:8px 0 6px}
.ask-group strong {flex:1;min-width:0;font-weight:600}
.ask-group .minibtn {flex:none}
.ask-head small {color:var(--ink-secondary);font-size:12px}
.ask-list .ask-options+.ask-group {margin-top:20px}
.ask-user-tab>.ask-end {flex:none;padding:8px 12px 12px}
.ask-end .launch-error {margin:0}
.ask-answer .ask-end .launch-error {margin-top:12px}
.reply-block .ask~* .ask-actions {margin-top:12px}
.reply-block .launch-error {margin:12px 0}
/* The chat scrolls below this row. */
.ask-call.view-row {width:100%;margin-bottom:8px;background:linear-gradient(var(--raised-fill) 0 0) var(--bg)}
.ask-call.view-row:hover {background:linear-gradient(var(--raised-hover) 0 0) var(--bg)}
.ask-call.view-row>svg:last-child {color:var(--ink-secondary);stroke:currentColor}
.ask-inbox .page-head h1 {min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ask-inbox .page-head small {flex:none;color:var(--ink-secondary);font-size:12px;font-variant-numeric:tabular-nums}
.ask-inbox .page-head .minibtn {flex:none}
.ask-mark,.ask-mark .harness {display:block;flex:none;width:16px;height:16px}
.ask-inbox .ask-answer {padding:12px 24px 16px}
.ask-inbox .ask-answer>* {box-sizing:border-box;width:100%;max-width:836px;margin-inline:auto}
/* The question follows a short text. With a long one it stays at the bottom, and the text scrolls. */
.ask-inbox .content-split:not(.with-files)>.ask-context {flex:0 1 auto;height:auto}
/* The stage of the viewers does not take the height of its content (container-type:size), so a short text would have none. */
.ask-inbox .content-split:not(.with-files) .review-stage {container-type:inline-size}
.ask-inbox .ask-context .review-page>.md {box-sizing:border-box;max-width:836px;margin-inline:auto;padding-inline:14px}
.ask-user-tab :is(.minibtn,.mainbtn):disabled {opacity:.5;cursor:default}
.ask-empty {display:grid;gap:4px;margin:auto;padding:24px;text-align:center}
.ask-empty span {color:var(--ink-secondary)}
@container (width < 480px) {.ask-inbox .ask-answer {padding-inline:12px}}
`;
