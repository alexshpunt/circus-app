module.exports = require('find-field')+`
.finder {flex:none;position:relative;padding:var(--edge-gap);border-bottom:1px solid var(--rule)}
nav.on-page #found,nav.on-page:not(.searches) .finder,nav:not(.finding) #found,nav.finding :is(#tree,#shelf) {display:none!important}
/* A page has rows of one kind, so there is nothing to choose. */
nav.on-page :is(.find-options,.find-note,.find-settings) {display:none!important}
.finder[data-text=yes] kbd,.finder:not([data-text=yes]) .clear,.find-field:has(input:focus) kbd {display:none}
.find-settings:not([hidden]) {top:calc(100% - 4px);left:var(--edge-gap);right:var(--edge-gap)}
#found {flex:auto;overflow:auto;scrollbar-gutter:stable both-edges;padding:var(--edge-gap) calc(var(--edge-gap) - 4px);--indent:22px;
  background:repeating-linear-gradient(135deg,transparent 0 44.4444%,var(--grain) 44.4444% 50%) 0 0 / 6px 6px}
#found .row {border-radius:var(--radius)}
#found .row.topic:hover {background-color:var(--hover)}
#found .row .word {margin-left:auto;flex:none;font-size:12px;color:var(--muted)}
#found .row.plain {gap:6px;padding:0 var(--step)}
#found .primary {gap:6px}
#found .lines .name {font-weight:400}
.hits {display:grid;margin:2px 0 6px 11px;padding-left:9px;border-left:1px solid var(--rule)}
.hits button,.rest {min-height:0;padding:3px 6px;border-radius:5px;text-align:left;font-size:12px;line-height:16px;color:var(--fg)}
.hits button:not(.rest) {display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;max-height:38px}
.hits b {font-weight:600;color:var(--muted)}
.rest {color:var(--muted)!important}
/* A quick answer shows no word about the wait. */
.asking {animation:asking 0s .5s both}
@keyframes asking {from {visibility:hidden}}
mark {background:#ffe39a;color:#393530;border-radius:2px}
`;
