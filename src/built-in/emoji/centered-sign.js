// An emoji in the exact middle of its line. The font has its own idea of the middle: in Windows the emoji hangs 1 px too
// low, on other systems 2 px too high, and a small one such as 🤝 even more. So the drawing itself is measured.
const SIZE = 17,FAMILY = "'Segoe UI Emoji','Noto Color Emoji',sans-serif";
let pen;

/** Returns the HTML. sign: an emoji without signs of HTML. */
module.exports = function centeredSign(sign) {
  pen ??= document.createElement('canvas').getContext('2d');
  pen.font = `${SIZE}px ${FAMILY}`;
  const {fontBoundingBoxAscent:above,fontBoundingBoxDescent:below,actualBoundingBoxAscent:top,actualBoundingBoxDescent:bottom} = pen.measureText(sign);
  return `<span class="centered-sign ui-emoji" style="--native-offset:${(top - bottom - above + below) / 2}px">${sign}</span>`;
};
module.exports.css = `.centered-sign {display:block;font:${SIZE}px/20px ${FAMILY};translate:0 var(--native-offset)}
[data-style=Minimal] .centered-sign {translate:none}`;
