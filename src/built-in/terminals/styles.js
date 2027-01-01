// Only the layout. Every plate, color, icon and button has the styles of Circus.
module.exports = `
.term-tab {outline:none}
.term-tab [hidden] {display:none}
.term-bar .term-names {flex:0 1 auto;--tab-under:var(--term-bg);--tab-ink:var(--term-fg)}
/* The theme Paper has the paper of the panels. A background that a program sets stays. */
.term-names.term-names[data-light=paper] {--tab-under:var(--paper-fill,var(--term-bg))}
.term-bar .icon-button:nth-child(2) {margin-right:auto}
.term-bar .term-ended {font-variant-numeric:tabular-nums}
.term-bar .term-ended>.ico {display:none}
@container (max-width:355px) {
  .term-bar .term-ended>.ico {display:block}
  .term-bar .term-word {display:none}
}
.term-view {display:flex;flex:1;flex-direction:column;min-height:0}
.term-pane {display:flex;flex:1;flex-direction:column;min-width:0;min-height:0}
.term-screen {display:flex;flex:1;flex-direction:column;min-height:0;background:var(--term-bg);color:var(--term-fg)}
.term-screen[data-light=paper] {background:var(--paper-fill,var(--term-bg))}
.term-screen[data-light=paper] .wterm {background:var(--term-app-bg,transparent)}
.term-command {flex:none;max-height:calc(4*var(--term-row-height) + 8px);margin:0;padding:8px 12px 0;overflow:auto;font-family:var(--term-font-family);font-size:var(--term-font-size);line-height:var(--term-row-height);font-variant-ligatures:none;white-space:pre-wrap;overflow-wrap:anywhere;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--term-fg) 25%,transparent) transparent;user-select:text}
.term-command::before {content:'$ ';color:color-mix(in srgb,var(--term-fg) 55%,transparent)}
.term-stage {position:relative;flex:1;min-height:0}
.term-stage>.wterm {position:absolute;inset:0;padding:8px 4px 8px 12px;border-radius:0;box-shadow:none;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--term-fg) 25%,transparent) transparent;user-select:text}
.term-stage>.wterm,.term-stage>.wterm:not(.link-modifier-active) .term-link {cursor:var(--cursor-text)}
.term-early {position:absolute;top:0;left:0;width:1px;height:1px;padding:0;border:0;opacity:0;resize:none}
.term-screen ::selection {background:var(--term-selection-bg)}
.term-screen.reads-only .term-cursor.term-cursor {background:var(--term-cell-bg,transparent);color:var(--term-cell-fg,inherit);box-shadow:none;outline:1px solid var(--term-cursor);animation:none}
.term-latest {position:absolute;left:50%;bottom:10px;z-index:5;translate:-50%;height:28px;padding:0 12px;border:0;border-radius:6px;background:color-mix(in srgb,var(--term-fg) 12%,var(--term-bg));color:var(--term-fg);box-shadow:0 0 0 1px color-mix(in srgb,var(--term-fg) 14%,transparent),0 3px 10px #0003;font:inherit;cursor:pointer}
.term-latest:hover {background:color-mix(in srgb,var(--term-fg) 20%,var(--term-bg))}
.term-foot {display:flex;flex:none;align-items:baseline;min-height:32px;padding:6px 8px 6px 12px;border-top:1px solid var(--divider);color:var(--ink-secondary);font:var(--font-body);white-space:nowrap}
.term-foot>span {flex:1;margin-right:12px;min-width:0;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.term-foot.failed>span {color:var(--err)}
/* The plate of an icon button begins 2px inside its box. */
.term-foot .minibtn {flex:none;align-self:center;margin:-4px 2px -4px 0}
.term-foot .icon-button {flex:none;align-self:center;margin-block:-6px}
.term-foot.refused .minibtn {animation:term-refused .5s}
@keyframes term-refused {30% {background:var(--chosen);color:var(--chosen-ink)}}
.term-empty {display:grid;gap:4px;padding:24px;text-align:center}
.term-empty span {color:var(--ink-secondary)}

.term-call.view-row span:not(.ico) {flex:none}
.term-call.view-row small {flex:1;min-width:0;overflow:hidden;text-align:right;text-overflow:ellipsis;white-space:nowrap}
.settings-page .settings-card>.settings-block:has(>.term-pair) {padding-bottom:12px}
.term-pair {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:12px 16px}
.term-side {display:grid;gap:6px;min-width:0}
.term-side>div:first-child {display:flex;align-items:baseline;justify-content:space-between;gap:8px}
.term-side small {color:var(--muted)}
.term-side .settings-pick {width:100%;max-width:none}
.term-side .settings-value>span:first-child {display:flex;align-items:center;gap:8px}
.term-sample {padding:10px 12px;border-radius:8px;overflow:hidden;box-shadow:0 0 0 1px var(--divider)}
.term-sample pre {margin:0;font:var(--term-sample-font);font-variant-ligatures:none}
.term-sample i {display:inline-block;width:1ch;background:var(--term-cursor)}
.term-swatch.term-swatch {flex:none;display:flex;align-items:center;gap:3px;height:18px;padding:0 5px;border-radius:4px;box-shadow:0 0 0 1px color-mix(in srgb,var(--term-fg) 20%,transparent)}
.term-swatch i {width:6px;height:6px;border-radius:50%}
.term-size .icon-button[hidden] {display:none}
.term-size small {color:var(--muted)}
`;
