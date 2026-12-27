module.exports=`
.color-picker {display:grid;gap:8px}
.color-field,.color-hue {position:relative;touch-action:none;user-select:none;outline:none}
.color-field {
  height:96px;border-radius:6px;cursor:crosshair;
  background:
    linear-gradient(transparent,#000),
    linear-gradient(90deg,#fff,transparent),
    hsl(var(--hue) 100% 50%);
  box-shadow:inset 0 0 0 1px #0000001a;
}
.color-row {display:flex;align-items:center;gap:12px}
/* The rail is inset by half a thumb, so the thumb stays inside at both ends. */
.color-hue {flex:1;min-width:0;height:32px;padding:0 8px;cursor:pointer}
.color-hue::before {
  content:'';position:absolute;inset:10px 0;border-radius:6px;
  background:linear-gradient(90deg,red 8px,#ff0,lime,cyan,blue,#f0f,red calc(100% - 8px));
  box-shadow:inset 0 0 0 1px #0000001a;
}
.color-rail {display:block;position:relative;height:100%}
.color-thumb {
  position:absolute;left:var(--x);top:var(--y);width:16px;height:16px;margin:-8px;
  border:2px solid #fff;border-radius:50%;background:var(--fill);
  box-shadow:0 0 0 1px #0006,0 1px 3px #0005;pointer-events:none;
}
.color-field:focus-visible {outline:2px solid var(--row-focus);outline-offset:2px}
.color-hue:focus-visible::before {outline:2px solid var(--row-focus);outline-offset:2px}
.color-hex {
  flex:none;width:84px;height:32px;padding:0 8px;border:0;border-radius:6px;
  background:var(--sunken-fill);box-shadow:var(--sunken-edge);color:var(--text);
  font:inherit;font-variant-numeric:tabular-nums;outline:none;
}
`;
