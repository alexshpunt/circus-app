module.exports=`
.color-picker:not([hidden]) {display:grid;gap:8px}
.color-field,.color-hue {position:relative;touch-action:none;user-select:none;outline:none}
.color-field {
  height:96px;border-radius:6px;cursor:crosshair;
  background:
    linear-gradient(transparent,#000),
    linear-gradient(90deg,#fff,transparent),
    hsl(var(--hue) 100% 50%);
  box-shadow:inset 0 0 0 1px #0000001a;
}
.color-row {display:flex;gap:4px}
/* The rail is inset by half a thumb, so the thumb stays inside at both ends. */
.color-hue {height:32px;padding:0 8px;cursor:pointer}
.color-hue::before {
  content:'';position:absolute;inset:10px 0;border-radius:6px;
  background:linear-gradient(90deg,red 8px,#ff0,lime,cyan,blue,#f0f,red calc(100% - 8px));
  box-shadow:inset 0 0 0 1px #0000001a;
}
.color-rail {display:block;position:relative;height:100%}
.color-thumb {
  position:absolute;left:var(--x);top:var(--y);width:16px;height:16px;margin:-8px;
  border:2px solid #fff;border-radius:50%;background:var(--fill);
  box-shadow:0 0 0 1px #0006,0 1px 3px var(--flat-shade,#0005);pointer-events:none;
}
.color-field:focus-visible {outline:1px solid var(--row-focus);outline-offset:2px}
.color-hue:focus-visible::before {outline:1px solid var(--row-focus);outline-offset:2px}
.color-picker .color-value {
  flex:1;width:auto;min-width:0;height:32px;margin:0;padding:0 8px;border:0;border-radius:6px;
  background:var(--sunken-fill);box-shadow:var(--sunken-edge);color:var(--text);
  font:inherit;font-variant-numeric:tabular-nums;outline:none;
}
/* As wide as its longest name, so it keeps its size with each format. */
.color-picker .color-format {
  display:flex;flex:none;align-items:center;justify-content:space-between;gap:4px;width:76px;height:32px;min-height:0;margin:0;padding:0 8px;border:0;border-radius:6px;
  background:var(--raised-fill);box-shadow:var(--raised-edge);color:var(--text);font:inherit;cursor:pointer;
}
.color-picker .color-format:hover {background:var(--raised-hover)}
.color-picker .color-format:is(:active,[aria-expanded=true]) {background:var(--sunken-fill);box-shadow:var(--sunken-edge)}
.color-formats {inset:auto;min-width:112px;margin:0;border:0}
`;
