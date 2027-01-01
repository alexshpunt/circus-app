// The wave of a sound. The menu has room over it.
module.exports=`
.sound-page{padding-top:64px}
.sound-frame{position:relative;touch-action:none}
.sound-frame canvas{display:block;width:100%;height:200px;border-radius:6px;box-shadow:0 0 0 1px var(--rule);background:var(--bg)}
.sound-page:focus-visible .sound-frame canvas{box-shadow:0 0 0 1px var(--row-focus)}
.sound-head{position:absolute;top:0;height:180px;width:2px;margin-left:-1px;background:var(--text);pointer-events:none}
.sound-frame .picture-pin{top:26px}
/* The line of a comment goes down from its number. A part has a band and two edges to drag. */
.sound-part{position:absolute;top:0;height:180px;background:#2b6fd62e;border-inline:2px solid #2b6fd6;box-sizing:border-box;pointer-events:none}
.sound-part.moment{border-right:0}
.sound-part.sent{border-color:#6f7682;background:#6f76822e}
.no-comments .sound-now{display:none}
.sound-part i{position:absolute;top:0;bottom:0;width:10px;cursor:var(--cursor-column);pointer-events:auto}
.sound-part [data-edge=from]{left:-6px}
.sound-part [data-edge=to]{right:-6px}
.sound-part:is(.moment,.sent) i,.sound-part i:only-child{display:none}
.sound-frame .remove-line{top:26px;margin:-24px 0 0 -26px}
.sound-frame .remove-line.past{margin-left:30px}
.sound-frame .remove-line.flip{margin-left:-54px}
.sound-frame .remove-line[hidden]{display:none}
.sound-bar{margin-top:8px}
.sound-now{margin-left:10px}
.sound-bar .sound-now button{min-width:28px;padding:0}
@container (max-width:460px){
  .sound-now{order:2;margin-inline:5px 4px}
}
`;
