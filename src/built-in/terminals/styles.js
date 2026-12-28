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
.term-screen {position:relative;flex:1;min-height:0;background:var(--term-bg);color:var(--term-fg)}
.term-screen>.wterm {position:absolute;inset:0;padding:8px 4px 8px 12px;border-radius:0;box-shadow:none;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--term-fg) 25%,transparent) transparent;user-select:text}
.term-screen ::selection {background:var(--term-selection-bg)}
.term-screen.reads-only .term-cursor.term-cursor {background:var(--term-cell-bg,transparent);color:var(--term-cell-fg,inherit);box-shadow:none;outline:1px solid var(--term-cursor);animation:none}
.term-latest {position:absolute;left:50%;bottom:10px;z-index:5;translate:-50%;height:28px;padding:0 12px;border:0;border-radius:6px;background:color-mix(in srgb,var(--term-fg) 12%,var(--term-bg));color:var(--term-fg);box-shadow:0 0 0 1px color-mix(in srgb,var(--term-fg) 14%,transparent),0 3px 10px #0003;font:inherit;cursor:pointer}
.term-latest:hover {background:color-mix(in srgb,var(--term-fg) 20%,var(--term-bg))}
.term-foot {display:flex;flex:none;align-items:center;gap:12px;min-height:32px;padding:3px 8px 3px 12px;border-top:1px solid var(--divider);color:var(--ink-secondary);font-size:13.2px;line-height:18.7px;white-space:nowrap}
.term-foot code {flex:1 1 60px;min-width:0;overflow:hidden;font:var(--mono-size,11.5px)/18.7px var(--mono);text-overflow:ellipsis;translate:0 1px}
.term-foot span {flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.term-foot.failed span {color:var(--err)}
.term-foot .minibtn {flex:none}
.term-foot .icon-button {flex:none;margin-block:-3px}
.term-foot .icon-button+.icon-button {margin-left:-8px}
.term-foot.refused .minibtn {animation:term-refused .5s}
@keyframes term-refused {30% {background:var(--chosen);color:var(--chosen-ink)}}
.term-empty {display:grid;gap:4px;padding:24px;text-align:center}
.term-empty span {color:var(--ink-secondary)}

.term-call.view-row span:not(.ico) {flex:none}
.term-call.view-row small {flex:1;min-width:0;overflow:hidden;text-align:right;text-overflow:ellipsis;white-space:nowrap}
.term-sample.term-sample {position:sticky;top:0;z-index:1;padding:12px 14px;border-radius:8px;overflow:hidden;box-shadow:0 0 0 1px var(--divider)}
.term-sample pre {margin:0;font:var(--term-sample-font);font-variant-ligatures:none}
.term-sample i {display:inline-block;width:1ch;background:var(--term-cursor)}
.term-choices {display:flex;flex-wrap:wrap;gap:8px}
.term-choices [aria-checked=true] {background:var(--chosen);color:var(--chosen-ink)}
.term-themes {display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px}
.term-theme {display:grid;gap:4px;padding:4px 4px 6px;border-radius:8px;text-align:left;box-shadow:0 0 0 1px var(--divider)}
.term-theme:hover {background:var(--raised-hover)}
.term-theme[aria-checked=true] {background:var(--chosen);color:var(--chosen-ink);box-shadow:none}
.term-theme>.term-screen {display:grid;padding:8px 10px;border-radius:5px;overflow:hidden;font:var(--term-sample-font);font-size:var(--mono-size,11.5px);line-height:18.7px;white-space:nowrap}
.term-theme>:last-child {padding-inline:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.term-font {display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.term-font input {flex:1;min-width:160px;max-width:260px;height:32px;padding:0 10px;border:1px solid var(--hairline);border-radius:8px;background:none;color:var(--text);font:inherit}
.term-settings p:empty {display:none}
`;
