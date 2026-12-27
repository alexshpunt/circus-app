// The view takes all of the panel, with the bar under it.
module.exports=`
.model-page:not([hidden]){display:flex;flex-direction:column;padding:12px 16px 10px;box-sizing:border-box;height:100%;user-select:none}
.model-view{position:relative;flex:1;min-height:0;border-radius:6px;box-shadow:0 0 0 1px var(--rule);overflow:clip}
.model-page:focus-visible{outline:none}
.model-page:focus-visible .model-view{box-shadow:0 0 0 2px var(--row-focus)}
.model-view canvas{position:absolute;inset:0;width:100%;height:100%;cursor:grab;touch-action:none}
.model-view canvas:active{cursor:grabbing}
.model-view p{position:absolute;inset:0;display:grid;place-content:center;margin:0;color:var(--muted)}
.model-view p[hidden]{display:none}
.model-view .picture-pin{touch-action:none}
.model-view .picture-pin.behind:not(.review-current,:hover){opacity:.35}
.review-bar.model-bar{border:0;padding:8px 0 0;gap:4px;flex:none}
.model-bar button{flex:none;min-width:28px}
.model-bar :is([data-run=fit],[data-run=wires],[data-run=grid]){padding:0}
.model-facts{margin-left:auto;color:var(--muted);font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}
.model-page .picture-hint{text-align:center;margin-top:6px}
@container (max-width:420px){
  .model-bar{flex-wrap:wrap}
  .model-facts{flex-basis:100%;text-align:center}
}
`;
