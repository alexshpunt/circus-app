// The panes of a side panel. The layer lies over the views and holds the bars, the lines and the marks of a drag.
module.exports = `
.panel-tiles {display:none;position:relative;grid-area:2/3;z-index:7;min-width:0;min-height:0;pointer-events:none}
#main.split .panel-tiles {display:block}
#main.expanded:not(.compact-pane) .panel-tiles {grid-column:1/-1}
#main.split.compact-pane .panel-tiles {grid-column:1}
.grouped #main.split.compact-pane .panel-tiles {grid-row:3}
.panel-tiles>:is(.pane-bar,.sash) {pointer-events:auto}
.pane-tab {touch-action:none}
#main .pane-bar {position:absolute;padding-inline:calc(2*var(--edge-gap)) calc(var(--edge-gap) - 2px)}
#main .pane-bar.beside:not(.inside) {box-shadow:-1px 0 var(--sidebar-rule)}
#main.own-bars #panelHeader :is(#paneTabs,#addPane) {display:none}
#main.tiled #documents {position:relative;pointer-events:none}
#main.tiled #documents>* {pointer-events:auto;background:var(--paper-fill,var(--bg))}
`;
