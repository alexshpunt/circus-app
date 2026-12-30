// The lines between panes, and the marks and the card of a dragged tab. A window of chats and a side panel use them.
module.exports = `
.sash {position:absolute;z-index:2;touch-action:none;user-select:none;outline:none}
.sash::before {content:'';position:absolute;background:var(--sidebar-rule)}
.sash.row {width:calc(var(--grip-room) * 2 + 1px);margin-left:calc(var(--grip-room) * -1);cursor:var(--cursor-column)}
.sash.row::before {inset:0 auto 0 var(--grip-room);width:1px}
.sash.column {height:calc(var(--grip-room) * 2 + 1px);margin-top:calc(var(--grip-room) * -1);cursor:var(--cursor-row)}
.sash.column::before {inset:var(--grip-room) 0 auto;height:1px}
.sash:is(:hover,:focus-visible,.resizing)::before {background:var(--row-focus);outline:1px solid var(--row-focus)}

/* Where the tab lands. */
.drop-preview,.drop-line {position:absolute;z-index:3;pointer-events:none}
.drop-preview {
  border-radius:8px;background:color-mix(in srgb,var(--row-focus) 16%,transparent);
  box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--row-focus) 70%,transparent);
  transition:left .12s ease-out,top .12s ease-out,width .12s ease-out,height .12s ease-out;
}
.drop-line {width:2px;border-radius:1px;background:var(--row-focus)}
.drag-ghost {
  position:fixed;z-index:9;pointer-events:none;display:flex;align-items:center;gap:8px;max-width:min(320px,74vw);
  padding:6px 12px;border-radius:6px;background:var(--composer);color:var(--text);
  box-shadow:var(--raised-edge),0 8px 26px var(--lift),0 2px 6px var(--lift);font:13.2px/18.7px 'Segoe UI',system-ui,sans-serif;
}
.drag-ghost .name {overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
.drag-ghost svg {flex:none;width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:1.35;stroke-linecap:round;stroke-linejoin:round}
.drag-ghost img {flex:none;width:16px;height:16px}
:is(.drop-preview,.drop-line,.drag-ghost)[hidden] {display:none}
.moving-tab,.moving-tab * {cursor:grabbing!important}
@media (prefers-reduced-motion:reduce) {
  .drop-preview {transition:none}
}
`;
