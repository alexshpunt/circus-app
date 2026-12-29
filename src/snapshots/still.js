// Draws the visible part of a view as a picture. A page cannot take a screenshot of itself,
// so this puts each box and each line of text at its place in an SVG. The product takes a real screenshot.
const {visit} = require('snapshots/content');

const LOOK = ['background-color','background-image','background-size','background-position','background-repeat','border-radius','box-shadow',
  'border-top','border-right','border-bottom','border-left'];
const TYPE = ['font-family','font-weight','font-style','letter-spacing','font-variant-numeric','text-transform','text-decoration-line','color'];
const SHAPE = ['fill','stroke','stroke-width','stroke-dasharray','opacity'];
const escape = text => text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"]/g,sign => '&#' + sign.charCodeAt() + ';');
const copy = (style,names) => names.map(name => name + ':' + style.getPropertyValue(name)).join(';');
const at = ({x,y,width,height}) => `left:${x}px;top:${y}px;width:${width}px;height:${height}px`;

function clipOf(rect,clip) {
  const sides = [clip.y - rect.y,rect.x + rect.width - clip.x - clip.width,rect.y + rect.height - clip.y - clip.height,clip.x - rect.x];
  return sides.some(side => side > 0) ? ';clip-path:inset(' + sides.map(side => Math.max(0,side) + 'px').join(' ') + ')' : '';
}
// The lines of a text as the browser broke them.
function linesOf(node,place) {
  const range = new Range(), lines = [];
  for (const {0:word,index} of node.data.matchAll(/\S+[^\S\n]*|[^\S\n]+/g)) {
    range.setStart(node,index);
    range.setEnd(node,index + word.length);
    const rect = range.getClientRects()[0];
    if (!rect) continue;
    const line = lines.at(-1), {x,y,width,height} = place(rect);
    if (line && Math.abs(line.y - y) < 3) {
      line.text += word;
      line.width = x + width - line.x;
    } else lines.push({text:word,x,y,width,height});
  }
  return lines;
}
function paperOf(element) {
  // The color of a page comes from its body.
  for (let node = element === document.documentElement ? document.body : element; node; node = node.parentElement) {
    const color = getComputedStyle(node).backgroundColor;
    if (!/^(transparent|rgba\(0, 0, 0, 0\))$/.test(color)) return color;
  }
  return getComputedStyle(document.documentElement).getPropertyValue('--ground') || '#fff';
}
function drawingOf(svg) {
  const clone = svg.cloneNode(true), parts = clone.querySelectorAll('*');
  svg.querySelectorAll('*').forEach((part,i) => parts[i].setAttribute('style',copy(getComputedStyle(part),SHAPE)));
  clone.setAttribute('xmlns','http://www.w3.org/2000/svg');
  return clone;
}

module.exports = function still(scroller,box) {
  const parts = [], base = scroller.currentCSSZoom || 1;
  const put = (layer,html) => parts.push({layer,html});
  const words = (text,{x,y,width,height},style,{zoom,layer,opacity},extra = '') => put(layer,
    `<div style="${escape(`left:${x}px;top:${y}px;min-width:${width}px;height:${height}px;line-height:${height}px;font-size:${parseFloat(style.fontSize) * zoom}px;white-space:pre;opacity:${opacity};${copy(style,TYPE)}${extra}`)}">${escape(text)}</div>`);

  visit(scroller,box,{
    state:{layer:0,opacity:1,zoom:1,style:getComputedStyle(scroller)},
    onElement(element,{style,rect,clip,state}) {
      const layer = state.layer + (style.position !== 'static' && Number(style.zIndex) || 0), opacity = state.opacity * style.opacity;
      const next = {layer,opacity,style,zoom:(element.currentCSSZoom || 1) / base}, cut = clipOf(rect,clip);
      if (element.localName === 'svg') {
        const drawing = drawingOf(element);
        drawing.setAttribute('style',`${at(rect)};opacity:${opacity};color:${style.color};${copy(style,SHAPE.slice(0,3))}${cut}`);
        put(layer,new XMLSerializer().serializeToString(drawing));
        return null;
      }
      put(layer,`<div style="${escape(`${at(rect)};opacity:${opacity};${copy(style,LOOK)}${cut}`)}"></div>`);
      const source = element.localName === 'canvas' ? element.toDataURL() : element.localName === 'img' ? element.currentSrc : '';
      if (source.startsWith('data:')) put(layer,`<img src="${escape(source)}" style="${escape(`${at(rect)};opacity:${opacity};border-radius:${style.borderRadius}${cut}`)}"/>`);
      for (const name of ['::before','::after']) {
        const extra = getComputedStyle(element,name);
        if (['none','normal'].includes(extra.content) || extra.position !== 'absolute') continue;
        const inner = {x:rect.x + element.clientLeft + (parseFloat(extra.left) || 0),y:rect.y + element.clientTop + (parseFloat(extra.top) || 0),
          width:parseFloat(extra.width) || 0,height:parseFloat(extra.height) || 0};
        put(layer,`<div style="${escape(`${at(inner)};opacity:${opacity * extra.opacity};${copy(extra,LOOK)}${clipOf(inner,clip)}`)}"></div>`);
      }
      if (element.matches('input,textarea,select')) {
        const start = parseFloat(style.paddingLeft) + element.clientLeft;
        words(element.value || element.placeholder || '',{...rect,x:rect.x + start,width:rect.width - start},style,next,
          element.value || !element.placeholder ? '' : ';color:' + getComputedStyle(element,'::placeholder').color);
        return null;
      }
      if (style.display === 'list-item' && style.listStyleType !== 'none') {
        const number = style.listStyleType === 'decimal' && [...element.parentElement.children].indexOf(element) + 1;
        words(number ? number + '.' : '•',{x:rect.x - 18,y:rect.y,width:12,height:parseFloat(style.lineHeight) || 20},style,next);
      }
      return next;
    },
    onText(node,{clip,state,place}) {
      for (const line of linesOf(node,place)) if (line.y < clip.y + clip.height && line.y + line.height > clip.y) words(line.text,line,state.style,state,clipOf(line,clip));
    }
  });
  const scale = Math.min(2,Math.max(1,devicePixelRatio)), {width,height} = box;
  const html = parts.toSorted((a,b) => a.layer - b.layer).map(part => part.html).join('');
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width * scale}" height="${height * scale}" viewBox="0 0 ${width} ${height}"><foreignObject width="${width}" height="${height}"><div xmlns="http://www.w3.org/1999/xhtml"><style>*{box-sizing:border-box;margin:0} div>*{position:absolute}</style><div style="position:relative;width:${width}px;height:${height}px;overflow:hidden;background:${paperOf(scroller)}">${html}</div></div></foreignObject></svg>`);
};
