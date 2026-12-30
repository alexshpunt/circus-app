// The wave of a sound. The menu has room over it.
module.exports=`
.sound-page{padding-top:64px}
.sound-frame{position:relative;touch-action:none}
.sound-frame canvas{display:block;width:100%;height:200px;border-radius:6px;box-shadow:0 0 0 1px var(--rule);background:var(--bg)}
.sound-page:focus-visible .sound-frame canvas{box-shadow:0 0 0 2px var(--row-focus)}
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
/* The middle of the thumb is under the same time of the wave. So the slider is wider than its rail by a thumb. */
.sound-bar .film-track::before{content:'';position:absolute;inset:11px 0;border-radius:3px;box-shadow:var(--sunken-edge);
  background:linear-gradient(90deg,color-mix(in srgb,var(--chat-accent,var(--chosen-ink)) 70%,transparent) var(--done),transparent 0),var(--sunken-fill)}
.sound-bar .film-track .slider{width:calc(100% + 16px);margin-inline:-8px}
.sound-bar .film-track .slider::-webkit-slider-runnable-track{background:none;box-shadow:none}
.sound-now{margin-left:10px}
.sound-level{margin-left:auto}
.film-bar.sound-bar .button-plate:last-child{margin-left:4px}
.sound-bar .sound-volume{width:70px;margin-left:6px}
.sound-bar .sound-now button,.sound-bar .sound-level button{min-width:28px;padding:0}
@container (max-width:460px){
  :is(.sound-now,.sound-level,.sound-volume){order:2}
  .sound-now{margin-inline:5px 4px}
  .sound-bar .sound-volume{flex:1 1 40px;min-width:0;max-width:70px}
  .film-bar.sound-bar .button-plate:last-child{margin-left:auto}
}
`;
