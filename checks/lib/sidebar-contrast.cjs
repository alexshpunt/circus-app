const assert = require('node:assert/strict');
const {choices,isBorrowed} = require('./palettes.cjs');
const {change,required} = require('./theme-contrast.cjs');

// Read the painted face between the left edge and the icon. It includes the
// parent tint, the relief of the card and the light of a call or failure.
async function measure(nav,png) {
  const image = new Image();
  image.src = 'data:image/png;base64,'+png;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0);
  function light(x,y) {
    const [r,g,b] = ctx.getImageData(x,y,1,1).data;
    function linear(byte) {
      const c = byte/255;
      return c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4;
    }
    return .05 + .2126*linear(r) + .7152*linear(g) + .0722*linear(b);
  }
  const ratios = {};
  const rows = [...nav.querySelectorAll('.row')];
  for (const name of ['Product launch','Development','Website','Release notes','Competitor research','Budget','Invoices','Tax return','New chat','Settings']) {
    const row = rows.find(row => row.querySelector('.name').textContent === name);
    const {x,y,height} = row.querySelector('.primary').getBoundingClientRect();
    // In Terminal a line of the tree meets the middle of the row.
    const middle = y+height/(nav.closest('[data-style=Terminal]') || nav.getRootNode().host?.closest('[data-style=Terminal]') ? 4 : 2);
    const paper = light(x+5,middle);
    function check(part,color,icon) {
      ctx.putImageData(ctx.getImageData(x+5,middle,1,1),0,0);
      ctx.save();
      if (icon) {
        const {opacity,filter} = getComputedStyle(icon);
        ctx.globalAlpha = Number(opacity);
        ctx.filter = filter;
      }
      ctx.fillStyle = color;
      ctx.fillRect(0,0,1,1);
      ctx.restore();
      const ink = light(0,0);
      ratios[name+part] = +(Math.max(ink,paper)/Math.min(ink,paper)).toFixed(2);
    }
    check('',getComputedStyle(row.querySelector('.name')).color);
    const word = row.querySelector('.word');
    if (word) check(' status',getComputedStyle(word).color);
    const arrow = row.querySelector('.chevron i');
    if (arrow) {
      // A shape in its color, or in Terminal a letter.
      const {backgroundColor,color} = getComputedStyle(arrow);
      check(' arrow',backgroundColor === 'rgba(0, 0, 0, 0)' ? color : backgroundColor);
    }
    const line = row.querySelector('.primary svg g[stroke=currentColor]');
    if (line && getComputedStyle(line).display !== 'none') check(' icon',getComputedStyle(line).stroke,line.closest('svg'));
    if (row.matches(':has(.primary:focus-visible)')) check(' focus',getComputedStyle(row).outlineColor);
  }
  return ratios;
}

async function sample(page) {
  const nav = page.locator('.shell #projects nav');
  const capture = async () => nav.evaluate(measure,(await page.screenshot({animations:'disabled'})).toString('base64'));
  await page.mouse.move(900,400);
  const website = nav.locator('.row.topic .primary').filter({hasText:'Website'});
  await website.focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  const ratios = await capture();
  await website.hover();
  const hover = await capture();
  return {...ratios,hover:hover.Website};
}

// The painted rows of Circus Paper Light. Use its nested chevron for
// monochrome drawings that have no equivalent in the color artwork.
const reference = {
  'Product launch':10.22,'Product launch arrow':3.23,Development:10.90,'Development arrow':3.44,
  Website:7.45,'Website focus':5.29,hover:6.92,'Release notes':7.45,
  'Competitor research':7.45,'Competitor research status':4.92,
  Budget:6.07,'Budget status':5.82,Invoices:5.90,'Invoices status':5.14,
  'Tax return':4.71,'New chat':7.30,Settings:7.14
};

module.exports = async function sidebarContrast(page) {
  const size = page.viewportSize();
  // Keep the last chat above the fixed footer.
  await page.setViewportSize({...size,height:1020});
  const failures = [];
  for (const style of choices.style) for (const palette of choices.palette) {
    await change(page,{style,palette,mode:'Dark'});
    const values = await sample(page);
    for (const [part,light] of Object.entries(reference)) {
      // A chat on the third card has the second color of text, on a lighter ground.
      // The gray icon of an old chat has 3:1 there, the limit of WCAG for graphics.
      const min = part.endsWith(' icon') && isBorrowed(palette) ? 3 : required(light,palette,'Dark',5.5);
      if (!(values[part] >= min)) failures.push([style,palette,part,values[part],'<',min].join(' '));
    }
  }
  await change(page,null);
  await page.setViewportSize(size);
  assert.equal(failures.length,0,failures.join('\n'));
};
