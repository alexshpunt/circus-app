// The two searches of the side panel: the bar over one tab and the list over all of them.
module.exports = require('find-field')+`
.panel-find:not([hidden]) {position:absolute;z-index:1;box-sizing:border-box;padding:var(--edge-gap);border-bottom:1px solid var(--rule);background:var(--paper-fill,var(--bg));pointer-events:auto}
.panel-search:not([hidden]) {position:absolute;z-index:3;inset:0;display:flex;flex-direction:column;background:var(--paper-fill,var(--bg));pointer-events:auto}
.panel-search-head {padding:var(--edge-gap)}
.panel-search-list {flex:1;min-height:0;overflow:auto;padding:0 var(--edge-gap) var(--edge-gap);outline:none}
.panel-search-list>.fold-card {margin-bottom:8px}
.panel-search .card-name {font:var(--font-body);font-weight:var(--strong,600)}
.panel-search-list>.find-note {padding:4px 8px}
.panel-search-list>.find-note span {white-space:normal}
.panel-search .card-body {display:grid;gap:4px;padding:0 4px 4px 32px}
.panel-search .view-row {box-sizing:border-box;width:100%;min-width:0;text-decoration:none;color:inherit}
.panel-search .view-row>span {flex:none;max-width:60%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.panel-search .view-row>small {flex:1;min-width:0;overflow:hidden;text-align:right;text-overflow:ellipsis;white-space:nowrap}
.panel-search :is(.view-row,.panel-search-lead) svg {flex:none;width:16px;height:16px}
.panel-search-lead {display:flex}
.panel-search mark {border-radius:2px;background:#ffe39a;color:#393530}
::highlight(panel-found) {background:#ffe39a;color:#393530}
::highlight(panel-found-now) {background:#ff9d3c;color:#2b2118}
`;
