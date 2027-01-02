// Draws the marks of the agents. They come from the pack in agents/marks, where each one is an SVG file.
const harnessMarks = require('agents/marks');
const {withGlyph} = require('themes/glyphs');
// The shapes of the agents that the user added. A page without agents/icon.js has none.
let harnessShapes = new Map();
// Each color drawing is an image of its own, so the IDs of its masks and gradients cannot collide.
const markImages = new Map();
function markImage(set,id) {
  const key = set + '/' + id,svg = harnessMarks[set][id];
  if (svg && !markImages.has(key)) markImages.set(key,'data:image/svg+xml,' + encodeURIComponent(svg));
  return markImages.get(key);
}
/**
 * The box of a mark. An agent at work moves the box and not the drawing: the browser moves a box without the page, but for an
 * SVG element it draws the whole window again at each picture of the screen.
 */
const boxed = (label,drawing) => `<span class="harness" ${label}>${drawing}</span>`;
// The usual weight of a line. A mark with another one is bold on purpose and keeps it.
const LINE = '1.35';
/** A line drawing in the 16 px box. It takes the color of the text, and its usual lines take the weight of the other icons. */
function markLine(id) {
  const [,root,body] = harnessMarks.line[id].match(/^<svg([^>]*)>(.*)<\/svg>$/s);
  const [x,y,width,height] = root.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number),scale = 16 / Math.max(width,height);
  const own = Object.fromEntries([...root.matchAll(/ (fill|fill-rule|stroke|stroke-width|stroke-linecap|stroke-linejoin)="([^"]+)"/g)].map(([,name,value]) => [name,value]));
  const {'stroke-width':weight,...rest} = {fill:'none',stroke:'none',...own};
  return `<g transform="translate(8 8) scale(${+scale.toFixed(5)}) translate(${-x - width / 2} ${-y - height / 2})" ${Object.entries(rest).map(([name,value]) => `${name}="${value}"`).join(' ')}${weight ? ` style="stroke-width:${weight === LINE ? `var(--line-weight,${LINE})` : weight}"` : ''}>${body}</g>`;
}
/**
 * A single animation target for all sets. src: the color drawing, or nothing for a mark that has only its shape. flat: the one in plain
 * colors, if the color drawing has a gradient. line: the line drawing.
 */
function pairedMark(src,line,name,flat) {
  const label = name ? `role="img" aria-label="${name}" title="${name}"` : 'aria-hidden="true"';
  const image = (href,shown) => `<image style="display:${shown}" href="${esc(href)}" width="16" height="16"/>`;
  return boxed(label,'<svg viewBox="0 0 16 16" aria-hidden="true">' +
    (src ? image(src,flat ? 'var(--relief-drawing,inline)' : 'var(--color-drawing,inline)') : '') + (flat ? image(flat,'var(--flat-drawing,none)') : '') +
    `<g style="${src ? 'display:var(--line-drawing,none);' : ''}stroke-width:var(--line-weight,1.35)" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${line}</g></svg>`);
}
function harnessIcon(id) {
  if (id == null) return boxed('role="img" aria-label="Agent" title="Agent"',withGlyph(`<svg viewBox="0 0 16 16" aria-hidden="true">
    <path d="M6.5 3.6Q7.35 8.25 11.95 9.1Q7.35 9.95 6.5 14.6Q5.65 9.95 1.05 9.1Q5.65 8.25 6.5 3.6Z"/>
    <path d="M12.5 1.2v4.2m-2.1-2.1h4.2"/></svg>`,'agent'));
  const name = esc(harnessNames.get(id) || id);
  if (Object.hasOwn(harnessMarks.line,id)) return withGlyph(pairedMark(markImage('color',id),markLine(id),name,markImage('flat',id)),'agent ' + id);
  const shape = harnessShapes.get(id);
  if (shape) return shapeMark(shape,name);
  return boxed(`role="img" aria-label="${name}"`,'<svg viewBox="0 0 13 13" aria-hidden="true"><path d="M2 3L6 6.5L2 10M7 10H11"/></svg>');
}
