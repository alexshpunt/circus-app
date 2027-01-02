const assert = require('node:assert/strict');
const {choices} = require('./palettes.cjs');
const {change} = require('./theme-contrast.cjs');

// Give one row each state in turn. Compare its sign and its word with the painted ground of a plain row and of the chosen one.
async function measure(nav,{png,states}) {
  const image = new Image();
  image.src = 'data:image/png;base64,'+png;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0);
  const pixel = (x,y) => [...ctx.getImageData(x,y,1,1).data].slice(0,3);
  function light(color) {
    const [r,g,b] = color.map(byte => {
      const c = byte/255;
      return c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4;
    });
    return .05 + .2126*r + .7152*g + .0722*b;
  }
  const grounds = ['.row.topic:not(.current)','.row.current'].map(row => {
    const {x,y,height} = nav.querySelector(row+' .primary').getBoundingClientRect();
    return pixel(x+5,y+height/4);
  });
  /** A sign is a shape in the color of its ground, or in Terminal a letter without a ground. */
  function inkOf(sign) {
    const {backgroundColor,color} = getComputedStyle(sign);
    return backgroundColor === 'rgba(0, 0, 0, 0)' ? color : backgroundColor;
  }
  const ratios = {};
  ['.row.topic:not(.current)','.row.current'].forEach((selector,i) => {
    const row = nav.querySelector(selector),before = row.className;
    const lamp = row.querySelector('.light') || row.appendChild(Object.assign(document.createElement('span'),{className:'light'}));
    const word = row.appendChild(Object.assign(document.createElement('span'),{className:'word'}));
    for (const state of states) {
      row.className = before.replace(/\bs-\w+/g,'')+' s-'+state;
      for (const [part,color] of [['sign',inkOf(lamp)],['word',getComputedStyle(word).color]]) {
        for (const fill of ['rgb('+grounds[i]+')',color]) {
          ctx.fillStyle = fill;
          ctx.fillRect(0,0,1,1);
        }
        const [ink,ground] = [light(pixel(0,0)),light(grounds[i])];
        ratios[[part,state,i ? 'chosen' : 'plain'].join(' ')] = +(Math.max(ink,ground)/Math.min(ink,ground)).toFixed(2);
      }
    }
    row.className = before;
    word.remove();
  });
  return ratios;
}

/** The signs of the styles without relief have 3:1, the limit of WCAG for graphics, and their words 4.5:1. */
module.exports = async function signContrast(page) {
  const nav = page.locator('.shell #projects nav'),failures = [];
  await nav.locator('.row.current .primary').waitFor();
  await page.mouse.move(900,400);
  for (const style of ['Minimal','Terminal']) for (const palette of choices.palette) for (const mode of choices.mode) {
    await change(page,{style,palette,mode});
    const png = (await page.screenshot({animations:'disabled'})).toString('base64');
    const ratios = await nav.evaluate(measure,{png,states:['working','waiting','frozen','needs','failed','done']});
    for (const [part,ratio] of Object.entries(ratios)) {
      const min = part.startsWith('word') ? 4.5 : 3;
      if (!(ratio >= min)) failures.push([style,palette,mode,part,ratio,'<',min].join(' '));
    }
  }
  await change(page,null);
  assert.equal(failures.length,0,failures.join('\n'));
};
