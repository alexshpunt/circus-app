// Only the layout. Every plate, color, icon and button has the styles of Circus.
module.exports = `
.term-tab {outline:none}
.term-tab [hidden] {display:none}
.term-tab .review-bar strong {flex:1;min-width:0;margin-inline:6px;overflow:hidden;font-weight:600;text-overflow:ellipsis;white-space:nowrap}
.term-list {flex:1;min-height:0;overflow:auto;padding:12px}
.term-list>strong {display:block;margin-bottom:6px;font-weight:600}
.term-rows {display:grid;gap:6px;margin-bottom:20px}
.term-rows .view-row {width:100%}
.term-rows .view-row small {font-variant-numeric:tabular-nums}
.term-rows .view-row.failed small {color:var(--err)}
.term-empty {display:grid;gap:4px;padding:24px;text-align:center}
.term-empty span,.term-about small,.term-output>small {color:var(--ink-secondary)}
.term-view {display:flex;flex:1;flex-direction:column;min-height:0}
.term-about {display:grid;flex:none;gap:4px;max-height:40%;padding:8px 12px;overflow:auto;user-select:text}
.term-about :is(code,small) {overflow-wrap:anywhere}
.term-about code {font:13px/19px var(--mono);white-space:pre-wrap}
.term-about small {font-size:12px;font-variant-numeric:tabular-nums}
.term-about .launch-error {margin:8px 0 4px}
.term-output {display:flex;flex:1;flex-direction:column;min-height:0}
.term-log {flex:1;min-height:0;margin:0;padding:8px 12px;overflow:auto;font:13px/19px var(--mono);white-space:pre-wrap;overflow-wrap:anywhere;user-select:text;scrollbar-gutter:stable}
.term-output>small {flex:none;padding:8px 12px}
.term-output>.minibtn {flex:none;align-self:center;margin:8px}
.term-call.view-row span:not(.ico) {flex:none}
.term-call.view-row small {flex:1;min-width:0;overflow:hidden;text-align:right;text-overflow:ellipsis;white-space:nowrap}
`;
