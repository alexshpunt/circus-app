// Only the layout. Every plate, color, icon and button has the styles of Circus.
module.exports = `
.term-tab {outline:none}
.term-tab [hidden] {display:none}
.term-bar .term-names {display:flex;flex:1;min-width:0;overflow-x:auto;scrollbar-width:none;margin-block:-3px;padding-block:3px}
.term-bar .term-names button {flex:0 1 auto;min-width:60px;max-width:220px;padding-inline:8px}
.term-bar .term-names button[aria-pressed=true] {flex-shrink:0}
.term-bar .term-names span {overflow:hidden;text-overflow:ellipsis}
.term-bar .term-names .over {color:var(--ink-secondary)}
.term-bar .term-names .ico {flex:none;width:16px;height:16px;margin-right:6px}
.term-bar .term-ended {flex:none;font-variant-numeric:tabular-nums}
.term-view {display:flex;flex:1;flex-direction:column;min-height:0}
.term-pane {display:flex;flex:1;flex-direction:column;min-width:0;min-height:0}
.term-screen {display:flex;flex:1;flex-direction:column;min-height:0;background:var(--term-bg);color:var(--term-fg)}
.term-command {flex:none;max-height:calc(4*var(--term-row-height) + 8px);margin:0;padding:8px 12px 0;overflow:auto;font-family:var(--term-font-family);font-size:var(--term-font-size);line-height:var(--term-row-height);font-variant-ligatures:none;white-space:pre-wrap;overflow-wrap:anywhere;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--term-fg) 25%,transparent) transparent;user-select:text}
.term-command::before {content:'$ ';color:color-mix(in srgb,var(--term-fg) 55%,transparent)}
.term-stage {position:relative;flex:1;min-height:0}
.term-stage>.wterm {position:absolute;inset:0;padding:8px 4px 8px 12px;border-radius:0;box-shadow:none;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--term-fg) 25%,transparent) transparent;user-select:text}
.term-screen ::selection {background:var(--term-selection-bg)}
.term-screen.reads-only .term-cursor.term-cursor {background:var(--term-cell-bg,transparent);color:var(--term-cell-fg,inherit);box-shadow:none;outline:1px solid var(--term-cursor);animation:none}
.term-latest {position:absolute;left:50%;bottom:10px;z-index:5;translate:-50%;height:28px;padding:0 12px;border:0;border-radius:6px;background:color-mix(in srgb,var(--term-fg) 12%,var(--term-bg));color:var(--term-fg);box-shadow:0 0 0 1px color-mix(in srgb,var(--term-fg) 14%,transparent),0 3px 10px #0003;font:inherit;cursor:pointer}
.term-latest:hover {background:color-mix(in srgb,var(--term-fg) 20%,var(--term-bg))}
.term-foot {display:flex;flex:none;align-items:baseline;gap:12px;min-height:32px;padding:6px 8px 6px 12px;border-top:1px solid var(--divider);color:var(--ink-secondary);font-size:13.2px;line-height:18.7px;white-space:nowrap}
.term-foot span {flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.term-foot.failed span {color:var(--err)}
.term-foot .minibtn {flex:none;align-self:center;margin-block:-4px}
.term-foot .icon-button {flex:none;align-self:center;margin-block:-6px}
.term-foot .icon-button+.icon-button {margin-left:-12px}
.term-foot.refused .minibtn {animation:term-refused .5s}
@keyframes term-refused {30% {background:var(--chosen);color:var(--chosen-ink)}}
.term-empty .minibtn {justify-self:center;margin-top:8px}
.term-empty {display:grid;gap:4px;padding:24px;text-align:center}
.term-empty span {color:var(--ink-secondary)}

.term-call.view-row span:not(.ico) {flex:none}
.term-call.view-row small {flex:1;min-width:0;overflow:hidden;text-align:right;text-overflow:ellipsis;white-space:nowrap}
.term-pair {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:12px 16px}
.term-side {display:grid;gap:6px;min-width:0}
.term-side>div:first-child {display:flex;align-items:baseline;justify-content:space-between;gap:8px}
.term-side small {color:var(--muted);font-size:13px}
.term-side .settings-pick {width:100%;max-width:none}
.term-side .settings-value>span:first-child {display:flex;align-items:center;gap:8px}
.term-sample {padding:10px 12px;border-radius:8px;overflow:hidden;box-shadow:0 0 0 1px var(--divider)}
.term-sample pre {margin:0;font:var(--term-sample-font);font-variant-ligatures:none}
.term-sample i {display:inline-block;width:1ch;background:var(--term-cursor)}
.term-swatch.term-swatch {flex:none;display:flex;align-items:center;gap:3px;height:18px;padding:0 5px;border-radius:4px;box-shadow:0 0 0 1px color-mix(in srgb,var(--term-fg) 20%,transparent)}
.term-swatch i {width:6px;height:6px;border-radius:50%}
.term-size .icon-button[hidden] {display:none}
.term-size small {color:var(--muted);font-size:13px}
`;
