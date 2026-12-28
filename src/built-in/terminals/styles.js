// Only the layout. Every plate, color, icon and button has the styles of Circus.
module.exports = `
.term-tab {outline:none}
.term-tab [hidden] {display:none}
.term-bar .term-names {display:flex;flex:1;min-width:0;overflow-x:auto;scrollbar-width:none;margin-block:-3px;padding-block:3px}
.term-bar .term-names button {flex:0 1 auto;min-width:60px;max-width:220px;padding-inline:8px}
.term-bar .term-names button[aria-pressed=true] {flex-shrink:0}
.term-bar .term-names span {overflow:hidden;text-overflow:ellipsis}
.term-bar .term-names .over {color:var(--ink-secondary)}
.term-bar .term-ended {flex:none;font-variant-numeric:tabular-nums}
.term-view {display:flex;flex:1;flex-direction:column;min-height:0}
.term-pane {display:flex;flex:1;flex-direction:column;min-width:0;min-height:0}
.term-head {display:none}
.term-screen {--term-line-height:1.5;position:relative;flex:1;min-height:0;background:var(--term-bg);color:var(--term-fg)}
.term-screen>.wterm {position:absolute;inset:0;padding:8px 4px 8px 12px;border-radius:0;box-shadow:none;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--term-fg) 25%,transparent) transparent;user-select:text}
.term-screen ::selection {background:var(--term-selection-bg)}
.term-screen.reads-only .term-cursor.term-cursor {background:var(--term-cell-bg,transparent);color:var(--term-cell-fg,inherit);box-shadow:none;outline:1px solid var(--term-cursor);animation:none}
.term-latest {position:absolute;left:50%;bottom:10px;z-index:5;translate:-50%;height:28px;padding:0 12px;border:0;border-radius:6px;background:color-mix(in srgb,var(--term-fg) 12%,var(--term-bg));color:var(--term-fg);box-shadow:0 0 0 1px color-mix(in srgb,var(--term-fg) 14%,transparent),0 3px 10px #0003;font:inherit;cursor:pointer}
.term-latest:hover {background:color-mix(in srgb,var(--term-fg) 20%,var(--term-bg))}
.term-foot {display:flex;flex:none;align-items:center;gap:12px;min-height:32px;padding:3px 8px 3px 12px;border-top:1px solid var(--divider);color:var(--ink-secondary);font-size:12px;line-height:18px;white-space:nowrap}
.term-foot code {flex:1 1 60px;min-width:0;overflow:hidden;font:12px/18px var(--mono);text-overflow:ellipsis}
.term-foot span {flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.term-foot.failed span {color:var(--err)}
.term-foot .minibtn {flex:none}
.term-foot.refused .minibtn {animation:term-refused .5s}
@keyframes term-refused {30% {background:var(--chosen);color:var(--chosen-ink)}}
.term-empty {display:grid;gap:4px;padding:24px;text-align:center}
.term-empty span {color:var(--ink-secondary)}

/* All that run: each terminal on a card of its own. */
.term-view.tiled {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,380px),1fr));grid-auto-rows:minmax(200px,1fr);gap:8px;padding:8px;overflow-y:auto}
.term-view.tiled .term-pane {overflow:clip;border-radius:8px;box-shadow:0 0 0 1px var(--divider)}
.term-view.tiled .term-pane.current {box-shadow:0 0 0 1.5px var(--row-focus)}
.term-view.tiled .term-head {display:flex;flex:none;align-items:center;gap:8px;height:32px;padding:0 4px 0 10px;border-bottom:1px solid var(--divider)}
.term-head>.ico {width:16px;height:16px}
.term-head strong {flex:1;min-width:0;overflow:hidden;font-weight:600;text-overflow:ellipsis;white-space:nowrap}
.term-view.tiled .term-foot {min-height:26px;padding-block:1px}
.term-tab:has(.tiled) .term-bar>.icon-button {display:none}

.term-call.view-row span:not(.ico) {flex:none}
.term-call.view-row small {flex:1;min-width:0;overflow:hidden;text-align:right;text-overflow:ellipsis;white-space:nowrap}
.term-sample.term-sample {padding:12px 14px;border-radius:8px;overflow:hidden;box-shadow:0 0 0 1px var(--divider)}
.term-sample pre {margin:0;font:inherit;font-variant-ligatures:none}
.term-sample i {display:inline-block;width:1ch;background:var(--term-cursor)}
.term-choices {display:flex;flex-wrap:wrap;gap:8px}
.term-choices [aria-checked=true] {background:var(--chosen);color:var(--chosen-ink)}
`;
