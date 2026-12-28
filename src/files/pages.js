// The pages of a PDF, a Word document or slides: the picture of a page with its text above it, transparent
// and in the same place, so that the text can be selected. All sizes are parts of the width of the page.
const MEASURE = 100;
const context = document.createElement('canvas').getContext('2d');

// Runs next to each other are one line. Lines right below each other are one paragraph, unless a list item starts.
function partsOf(runs) {
  const parts = [];
  for (const [text,x,y,w,h] of runs) {
    const part = parts.at(-1), line = part?.at(-1), last = line?.at(-1);
    const run = {text,x,y,w,h};
    if (last && Math.abs(last.y - y) < h / 2 && x > last.x && x - last.x - last.w < .02) line.push(run);
    else if (last && Math.abs(line[0].x - x) < .002 && Math.abs(last.h - h) < h * .05 && Math.abs(y - last.y - last.h) < h * .2 && !/^(•|\d+\.)/.test(text)) part.push([run]);
    else parts.push([[run]]);
  }
  return parts;
}
const width = value => `${(value * 100).toFixed(3)}cqw`;
function box(items) {
  const left = Math.min(...items.map(({x}) => x)), top = Math.min(...items.map(({y}) => y));
  const right = Math.max(...items.map(({x,w}) => x + w)), bottom = Math.max(...items.map(({y,h}) => y + h));
  return {left,top,style:`left:${width(left)};top:${width(top)};width:${width(right - left)};height:${width(bottom - top)}`};
}

module.exports = function drawPages(doc,esc) {
  const {pages,unit} = doc.file;
  function partHtml(lines) {
    const {left,top,style} = box(lines.flat());
    const html = lines.map((line,index) => {
      const runs = line.map(({text,x,y,w,h},at) => {
        const last = line[at - 1], gap = last && x - last.x - last.w > .004 ? ' ' : '';
        // The font of the page can differ from this one, so each run is fitted to its width.
        const size = h * .75;
        context.font = `${MEASURE}px 'Segoe UI',sans-serif`;
        const fit = w / (context.measureText(text).width / MEASURE * size);
        return `${gap}<span style="left:${width(x - left)};top:${width(y - top)};font-size:${width(size)};line-height:${width(h)};scale:${fit.toFixed(4)} 1">${esc(text)}</span>`;
      }).join('');
      return runs + (index < lines.length - 1 ? ' ' : '');
    });
    return `<p class="page-part" style="${style}">${html.join('')}</p>`;
  }
  doc.parts = '.page-figure';
  doc.page.classList.add('paper-pages');
  doc.page.innerHTML = pages.map(({ratio,image,runs,figures},index) => `<section class="paper" data-scope="${unit} ${index + 1}" aria-label="${unit} ${index + 1}" style="aspect-ratio:1 / ${ratio}">
    <img src="${image}" alt="" draggable="false">
    ${figures.map(([name,x,y,w,h]) => `<div class="page-figure" role="img" aria-label="${esc(name)}" data-quote="${esc(name)}" style="${box([{x,y,w,h}]).style}"></div>`).join('')}
    ${partsOf(runs).map(partHtml).join('')}</section>`).join('');
  // The text of a range has a line for each paragraph, not for each line of the page.
  doc.textOf = target => {
    const parts = target instanceof Range ? [...doc.page.querySelectorAll('.page-part')].filter(part => target.intersectsNode(part)) : [target.closest('.page-part')];
    return parts.map(part => {
      const range = new Range();
      range.selectNodeContents(part);
      if (target instanceof Range && part.contains(target.startContainer)) range.setStart(target.startContainer,target.startOffset);
      if (target instanceof Range && part.contains(target.endContainer)) range.setEnd(target.endContainer,target.endOffset);
      return range.toString().replace(/\s+/g,' ').trim();
    }).filter(Boolean).join('\n');
  };
};
