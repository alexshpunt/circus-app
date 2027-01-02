// Only the layout. Every plate, color, icon, field and button has the styles of Circus.
module.exports = `
.ask-user-tab {outline:none}
/* The files bring their own buttons for comments, and the list needs none. */
.review-frame:has(>.changes-view .ask-user-tab)>.review-head {display:none}
.ask-user-tab [hidden] {display:none}
.ask-context {display:flex;flex-direction:column;min-height:0}
.ask-context>.review-frame {flex:1;min-height:0}
body>.ask-context {position:fixed;left:-900px;width:800px;height:600px;visibility:hidden}
.reply-block .ask {margin:0;animation:none}
.ask.later {background:color-mix(in srgb,var(--ink-secondary) 5%,var(--bg))}
.ask .annotations {margin:0 0 4px}
.ask-head {display:flex;align-items:flex-start;gap:8px}
.ask-head strong {flex:1;min-width:0;white-space:pre-line}
.ask-prompt {flex:1;min-width:0;font-weight:var(--strong,600)}
.ask-head :is(.ask-prompt,.ask-prompt>p):first-child {margin-top:0}
.ask>.reply-embed {margin:0}
.ask-row .md>p {margin:0}
.ask-row .reply-embed {margin-block:4px}
.ask-row .reply-embed img {max-height:200px;cursor:inherit}
.ask-row .embed-page {pointer-events:none}
.ask-head .minibtn {flex:none;margin-block:-4px}
.ask .ask-fact.ask-fact {margin:0;color:var(--ink-secondary)}
.ask-fact strong {font-weight:var(--strong,600);color:var(--text)}
.ask-link {padding:0;border:0;background:none;color:var(--panel-accent);font:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.ask-options {display:grid;gap:6px}
.ask-head .ask-close {--plate-x:0px;--plate-y:0px;margin:-3px -5px -3px 0}
.ask-call>.field-row-content {padding:4px}
.ask-open {display:grid;grid-template-columns:minmax(0,1fr);gap:4px}
.ask-row.view-row {width:100%;height:auto;min-height:36px;padding-block:7px}
.ask-row.view-row span:not(.ico) {white-space:normal;overflow-wrap:anywhere}
.ask-row.view-row small {flex:0 1 auto;max-width:60%;text-align:right;overflow-wrap:anywhere}
.ask-row.view-row .ask-key {flex:none;width:16px;text-align:center}
.ask-list {display:grid;flex:1;grid-template-columns:minmax(0,1fr);gap:8px;align-content:start;min-height:0;padding:8px;overflow:auto}
.ask-found {position:relative}
.ask-goto {position:absolute;top:2px;right:3px}
.ask-found>.view-row:not(:last-child) {padding-right:38px}
.ask-found>.view-row {width:100%;color:inherit;text-decoration:none}
.ask-found>.view-row>span:not(.ico) {min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ask-found>.view-row>small {flex:0 1 auto;max-width:55%;min-width:0;overflow:hidden;text-align:right;text-overflow:ellipsis;white-space:nowrap}
.ask-found>.is-open>small {color:var(--text);font-weight:var(--strong,600)}
.fold-card.carrier.ask-of-picture>.card-body {grid-template-columns:repeat(auto-fill,minmax(128px,1fr));gap:8px}
.ask-of-picture .ask-found {border-radius:6px;background:var(--raised-fill);box-shadow:var(--raised-edge)}
.ask-of-picture .ask-found:hover {background:var(--raised-hover)}
.ask-of-picture .ask-goto {top:auto;bottom:2px}
.ask-picture {display:grid;gap:4px;width:100%;padding:5px;border:0;border-radius:6px;background:none;color:var(--ink-secondary);font:inherit;text-align:left;cursor:pointer}
.ask-picture .reply-embed {display:grid;place-items:center;height:96px;min-height:0!important;margin:0;overflow:hidden}
.ask-picture .reply-embed :is(img,picture) {max-width:100%;max-height:96px;margin:0;object-fit:contain;cursor:inherit}
.ask-picture small {padding:0 30px 0 3px;overflow:hidden;line-height:26px;text-overflow:ellipsis;white-space:nowrap}
.ask-all {display:flex;align-items:center;gap:8px;padding-inline:8px}
.ask-all>strong {flex:1;font:var(--font-title)}
.ask-older {display:flex;align-items:center;gap:8px;padding:0 4px}
.ask-older:empty {display:none}
.ask-goes {flex:none;padding:6px 12px;overflow:hidden;color:var(--ink-secondary);text-overflow:ellipsis;white-space:nowrap}
.ask-goes~.review-frame {flex:1;min-height:0}
.ask-lead {display:grid;flex:none;place-items:center;width:16px;height:20px}
.ask-head small {color:var(--ink-secondary)}
.reply-block .ask~* .ask-actions {margin-top:12px}
.reply-block .launch-error {margin:12px 0}
`;
