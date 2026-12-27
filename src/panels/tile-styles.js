// The panes of a side panel. The layer lies over the views and holds the bars, the lines and the marks of a drag.
module.exports = `
.panel-tiles {display:none;position:relative;grid-area:2/3;z-index:7;min-width:0;min-height:0;pointer-events:none}
#main.split .panel-tiles {display:block}
#main.expanded:not(.compact-pane) .panel-tiles {grid-column:1/-1}
#main.split.compact-pane .panel-tiles {grid-column:1}
.grouped #main.split.compact-pane .panel-tiles {grid-row:3}
.panel-tiles>:is(.pane-bar,.sash) {pointer-events:auto}
.pane-tabs {min-width:0;align-self:stretch;display:flex;align-items:stretch;gap:4px;overflow-x:auto;scrollbar-width:none}
.pane-tab {touch-action:none;user-select:none}
.pane-tab.dragged {opacity:.45}
#main .pane-bar {position:absolute;padding-inline:calc(var(--edge-gap) - 2px)}
#main .pane-bar.beside:not(.inside) {box-shadow:-1px 0 var(--sidebar-rule)}
#main .pane-bar.inside {background-color:var(--bg)}
#main.own-bars #panelHeader :is(#paneTabs,#addPane) {display:none}
/* The views of the other panes stay visible. Only the pane in use has the accent. */
#main.tiled .pane-tab:not(.current):has([aria-selected=true]) {box-shadow:inset 0 -2px color-mix(in srgb,var(--text) 25%,transparent)}
#main.tiled #documents {position:relative;background:none;pointer-events:none}
#main.tiled #documents>* {pointer-events:auto;background-color:var(--bg)}
`;
