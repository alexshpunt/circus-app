// Only the layout of the memory. Cards, buttons and rows have the styles of Circus.
module.exports = `
.memory-tab {outline:none;flex-direction:column;min-height:0}
.memory-tab:not([hidden]) {display:flex}
.memory-tab [hidden][hidden] {display:none}
.memory-tab .files-toggle {margin-left:auto}
.memory-tab .memory-page {display:grid;grid-template-columns:minmax(0,1fr);align-content:start;gap:8px;box-sizing:border-box;height:100%;padding:12px;overflow:auto;outline:none}
.memory-tab .memory-page:focus-visible {box-shadow:inset 0 0 0 1px var(--accent)}
.memory-tab .memory-row,.memory-tab .memory-row *,.memory-tab small {font:var(--font-body)}
.memory-tab p {margin:0;overflow-wrap:anywhere}
#documents .memory-tab .memory-title {font:var(--font-title);display:flex;align-items:center;gap:8px;margin:0}
.memory-lead {display:grid;flex:none;place-items:center;width:16px;height:20px}
.memory-lead>*,.memory-row>.ico>* {display:block;width:16px;height:16px}
.memory-row>.ico {flex:none;width:16px;height:16px;margin-top:1px}
.memory-quiet {color:var(--ink-secondary)}
.memory-summary {font-weight:var(--strong,600);user-select:text}
.memory-tab .memory-text>*+* {margin-top:8px}
.memory-text.md {margin:0;padding:0;user-select:text}
.memory-row.view-row {align-items:flex-start;width:100%;height:auto;min-height:36px;padding-block:8px;text-align:left}
.memory-tab .memory-row.view-row>span:not(.ico) {display:grid;flex:1;gap:2px;min-width:0;white-space:normal;overflow-wrap:anywhere}
.memory-tab .memory-row.view-row>span:not(.ico)>* {white-space:normal;overflow:visible}
.memory-row.view-row.is-plain {background:none;box-shadow:none;cursor:default}
.memory-row>span>span {color:var(--ink-secondary)}
.memory-row.view-row>small {flex:none}
.memory-tab .memory-row strong {font-weight:var(--strong,600)}
.memory-link {padding:0;border:0;background:none;color:var(--panel-accent);font:inherit;text-align:left;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.memory-actions {display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px}
.memory-actions :disabled {opacity:.5;cursor:default}
.memory-problem {margin:0;color:var(--err);overflow-wrap:anywhere}
.memory-problem:empty {display:none}
.memory-state {display:grid;justify-items:start;gap:8px;padding:8px;color:var(--ink-secondary)}
#main .change-row .call-content p {white-space:pre-line}
#main .change-row .call-content .memory-problem {color:var(--err)}
.change-row .memory-actions {justify-content:flex-start;gap:4px;margin-block:8px 2.4px}
.memory-got {margin:8px 0 0;padding-left:20px}
`;
