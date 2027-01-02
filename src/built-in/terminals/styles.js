// Only the layout. Every plate, color, icon and button has the styles of Circus.
module.exports = `
.term-tab {outline:none}
.term-tab [hidden] {display:none}
.term-pane {display:flex;flex:1;flex-direction:column;min-width:0;min-height:0}
.term-screen {display:flex;flex:1;flex-direction:column;min-height:0;background:var(--term-bg);color:var(--term-fg)}
[data-terminals=panel] .term-screen {background:var(--paper-fill,var(--term-bg))}
[data-terminals=panel] .term-screen .wterm {background:var(--term-app-bg,transparent)}
.term-command {flex:none;max-height:calc(4*var(--term-row-height) + 8px);margin:0;padding:8px 12px 0;overflow:auto;font-family:var(--term-font-family);font-size:var(--term-font-size);line-height:var(--term-row-height);letter-spacing:var(--term-letter-space);font-variant-ligatures:none;white-space:pre-wrap;overflow-wrap:anywhere;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--term-fg) 25%,transparent) transparent;user-select:text}
.term-command::before {content:'$ ';color:color-mix(in srgb,var(--term-fg) 55%,transparent)}
.term-stage {position:relative;flex:1;min-height:0}
.term-stage>.wterm {position:absolute;inset:0;padding:8px 4px 8px 12px;border-radius:0;box-shadow:none;letter-spacing:var(--term-letter-space);scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--term-fg) 25%,transparent) transparent;user-select:text}
.term-stage>.wterm,.term-stage>.wterm:not(.link-modifier-active) .term-link {cursor:var(--cursor-text)}
.term-stage>.wterm.over-link,.term-stage>.wterm.over-link .term-link {cursor:pointer}
.term-stage>.wterm.over-link .term-link>span {text-decoration:none}
.term-link-line {position:absolute;z-index:1;border-bottom:1px solid var(--term-fg);box-sizing:border-box;pointer-events:none}
.term-early {position:absolute;top:0;left:0;width:1px;height:1px;padding:0;border:0;opacity:0;resize:none}
.term-screen ::selection {background:var(--term-selection-bg)}
.term-screen.reads-only .term-cursor.term-cursor {background:var(--term-cell-bg,transparent);color:var(--term-cell-fg,inherit);box-shadow:none;outline:1px solid var(--term-cursor);animation:none}
.term-latest {position:absolute;left:50%;bottom:10px;z-index:5;translate:-50%;height:28px;padding:0 12px;border:0;border-radius:6px;background:color-mix(in srgb,var(--term-fg) 12%,var(--term-bg));color:var(--term-fg);box-shadow:0 0 0 1px color-mix(in srgb,var(--term-fg) 14%,transparent),0 3px 10px #0003;font:inherit;cursor:pointer}
.term-latest:hover {background:color-mix(in srgb,var(--term-fg) 20%,var(--term-bg))}
.term-foot.term-foot {box-sizing:border-box;min-height:38px;padding-block:3px;border-top:1px solid var(--divider);border-bottom:0;color:var(--ink-secondary);font:var(--font-body)}
.term-foot>span {flex:1;margin:0 12px 0 6px;min-width:0;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.term-foot.failed>span {color:var(--err)}
/* A narrow tab has no room for the reason next to the buttons. */
@container (max-width:460px) {
  .term-foot.has-fault {flex-wrap:wrap;justify-content:flex-end;height:auto;row-gap:2px}
  .term-foot.has-fault>span {flex:1 0 calc(100% - 18px)}
}
.term-foot .inspect-name {display:none}
.term-foot.refused .term-action {animation:term-refused .5s}
@keyframes term-refused {30% {background:var(--chosen);color:var(--chosen-ink)}}
.term-empty {display:grid;gap:4px;justify-items:center;padding:24px;text-align:center}
.term-empty span {color:var(--ink-secondary)}

.term-call.view-row span:not(.ico) {flex:none}
.term-call.view-row small {flex:1;min-width:0;overflow:hidden;text-align:right;text-overflow:ellipsis;white-space:nowrap}
.term-sample {padding:10px 12px;border-radius:8px;overflow:hidden;box-shadow:0 0 0 1px var(--divider)}
.term-sample pre {margin:0;font:var(--term-sample-font);letter-spacing:var(--term-letter-space);font-variant-ligatures:none}
.term-sample i {display:inline-block;width:1ch;background:var(--term-cursor)}
.term-size .icon-button[hidden] {display:none}
.term-size small {color:var(--muted)}
`;
