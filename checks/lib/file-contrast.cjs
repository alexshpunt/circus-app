// An open Markdown file has a fixed header, a transparent face and controls of its own.
const assert = require('node:assert/strict');
const {choices,rootWith,isBorrowed} = require('./palettes.cjs');
const {change,required} = require('./theme-contrast.cjs');
const {appOf} = require('./app.cjs');
const {createDisk,openWithDisks,openChat} = require('./disk-app.cjs');

const markdown = `# The plan

Use \`store\` for the order.

## Payment

- Check the total.
- Confirm the order.

| Method | Amount |
|---|---|
| Card | 10 |

> The amount includes tax.

\`\`\`
order()
\`\`\`
` + '\nMore details.\n'.repeat(7);

// The file on Circus Paper Light. The gradient starts at 14% and ends at the sidebar color.
const reference = {
  'draft fill':1.05,'bubble fill':1.02,'bubble text':13.30,reply:12.34,action:1.59,
  '#attach fill':1.04,'#attach':5.04,'#send fill':1.20,'#send':4.39,placeholder:5.26,
  'paper .embed-head':1.05,'paper h1':1.05,'paper td':1.05,'paper pre':1.05,
  '.embed-name':12.23,small:5.21,'header rule':1.25,'embed-grow':11.12,'embed-grow plate':1.10,
  h1:12.20,p:12.12,h2:12.11,li:12.01,th:11.92,td:11.89,blockquote:5.03,'.copy-table button':1.61,
  bullet:5.12,'table rule':1.22,'quote rule':1.32,'p code fill':1.07,'p code':11.30,
  'pre fill':1.04,pre:12.12,'copy code':1.60,hover:13.21,'hover plate':1.08
};
for (const name of ['main-cell','menu-cell','draw-view','inspect','review-count','embed-copy']) {
  reference[name] = 12.84;
  reference[name+' plate'] = 1.05;
}

async function measure(main,png) {
  const shot = new Image();
  shot.src = 'data:image/png;base64,'+png;
  await shot.decode();
  const canvas = document.createElement('canvas');
  canvas.width = shot.width;
  canvas.height = shot.height;
  const ctx = canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(shot,0,0);
  const pixel = (x,y) => 'rgb('+ctx.getImageData(x,y,1,1).data.slice(0,3).join(',')+')';
  function light(...layers) {
    for (const layer of layers) {
      ctx.fillStyle = layer;
      ctx.fillRect(0,0,1,1);
    }
    function linear(byte) {
      const c = byte/255;
      return c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4;
    }
    const [r,g,b] = ctx.getImageData(0,0,1,1).data;
    return .05 + .2126*linear(r) + .7152*linear(g) + .0722*linear(b);
  }
  const ratios = {};
  function compare(name,ink,...paper) {
    const a = light(...paper),b = light(...paper,ink);
    ratios[name] = +(Math.max(a,b)/Math.min(a,b)).toFixed(2);
  }
  const box = main.querySelector('.reply-embed');
  const get = selector => box.querySelector(selector);
  const style = (selector,part) => getComputedStyle(get(selector),part);
  const {left,top} = main.getBoundingClientRect();
  // Check the message, reply and composer on the same gradient as the file.
  const part = selector => main.querySelector(selector);
  const css = selector => getComputedStyle(part(selector));
  const behind = selector => {
    const rect = part(selector).getBoundingClientRect();
    return pixel(16,rect.top-top+rect.height/2);
  };
  const draft = css('.draft-shell').backgroundColor, bubble = css('.bubble').backgroundColor;
  compare('draft fill',draft,behind('.draft-shell'));
  compare('bubble fill',bubble,behind('.bubble'));
  compare('bubble text',css('.bubble').color,bubble);
  compare('reply',css('.reply-wrap').color,behind('.reply-wrap'));
  compare('action',css('.acts button').color,behind('.acts button'));
  for (const selector of ['#attach','#send']) {
    const {backgroundColor,color} = css(selector);
    compare(selector+' fill',backgroundColor,draft);
    compare(selector,color,draft,backgroundColor);
  }
  compare('placeholder',getComputedStyle(part('#input'),'::placeholder').color,draft);

  const x = box.getBoundingClientRect().left-left;
  const y = selector => get(selector).getBoundingClientRect().top-top+10;
  // Read empty pixels on both sides of the edge, at the same height on the gradient.
  const face = selector => pixel(x+6,y(selector));
  const head = face('.embed-head');
  for (const selector of ['.embed-head','h1','td','pre']) {
    compare('paper '+selector,face(selector),pixel(x-6,y(selector)));
  }
  for (const selector of ['.embed-name','small']) compare(selector,style(selector).color,head);
  compare('header rule',style('.embed-head').borderBottomColor,head);
  for (const button of box.querySelectorAll('.embed-head button:enabled')) {
    if (!button.offsetWidth) continue;
    const plate = getComputedStyle(button,'::before').backgroundColor;
    const name = button.matches(':hover') ? 'hover' : [...button.classList].find(name => name !== 'icon-button');
    compare(name,getComputedStyle(button).color,head,plate);
    compare(name+' plate',plate,head);
  }
  for (const selector of ['h1','p','h2','li','th','td','blockquote','.copy-table button']) {
    compare(selector,style(selector).color,face(selector));
  }
  compare('bullet',style('li','::marker').color,face('li'));
  compare('table rule',style('td').borderLeftColor,face('td'));
  compare('quote rule',style('blockquote').borderLeftColor,face('blockquote'));
  for (const selector of ['p code','pre']) {
    const paper = style(selector).backgroundColor;
    compare(selector+' fill',paper,face(selector));
    compare(selector,style(selector).color,face(selector),paper);
  }
  compare('copy code',style('pre button').color,face('pre'),style('pre').backgroundColor);
  const {backgroundAttachment,backgroundImage} = getComputedStyle(main);
  if (backgroundAttachment === 'fixed' && backgroundImage.includes('14%')) {
    compare('gradient',pixel(16,60),pixel(16,shot.height*.75));
  }
  return ratios;
}

module.exports = async function fileContrast(page) {
  const folder = '/home/ada/shop',time = new Date().toISOString();
  const talks = {plan:[{from_user:true,text:'Compare',time},{from_user:false,text:'Text before\n\n![Payment](plan.md)\n\nAfter',time}]};
  await openWithDisks(page,{talks,disks:{'':createDisk(folder,{'plan.md':markdown})}});
  await openChat(page,{title:'Plan',session:'plan',folder});
  const app = appOf(page),main = app.locator('#main'),grow = main.locator('.embed-grow');
  await grow.click();
  await page.mouse.move(1,1);
  const failures = [];
  for (const style of choices.style) for (const palette of choices.palette) for (const mode of choices.mode) {
    await change(page,{style,palette,mode});
    await app.locator(rootWith({style,palette,mode})).waitFor();
    await main.locator('.reply-embed.is-open').evaluate(el => el.scrollIntoView({block:'center'}));
    const shot = await main.screenshot({animations:'disabled',scale:'css'});
    const values = await main.evaluate(measure,shot.toString('base64'));
    await main.locator('.embed-copy').hover();
    const hover = await main.evaluate(measure,shot.toString('base64'));
    values.hover = hover.hover;
    values['hover plate'] = hover['hover plate'];
    await page.mouse.move(1,1);
    const targets = {...reference};
    if (style === 'Circus') targets.gradient = 1.09;
    else {
      delete targets['#attach fill'];
      // The message field is as white as the page of Paper. Its edge shows it.
      if (palette === 'Paper') delete targets['draft fill'];
      // A plate is a fill without an edge, so it takes some contrast from its text. 7:1 is the limit of WCAG for AAA.
      for (const part of Object.keys(targets)) if (targets[part+' plate']) targets[part] = Math.min(targets[part],7);
      assert.equal(await main.locator('#attach').evaluate(el => getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
    }
    // Terminal draws a line around these and no fill.
    if (style === 'Terminal') {
      for (const part of ['draft','bubble','#attach','p code','pre']) delete targets[part+' fill'];
      // Code in a text has the color of a call there, as in a block of code, and no plate. 4.5:1 is the limit of WCAG for text.
      targets['p code'] = 4.5;
    }
    for (const [part,least] of Object.entries(targets)) {
      // A surface only has to differ where another project chose the page and the sidebar. Text and rules keep their limits.
      // The button that sends has the limit of the contrast check for controls.
      const min = !isBorrowed(palette) ? required(least,palette,mode)
        : least < 1.15 ? 1.01 : part === '#send' ? 3.9 : required(least,palette,mode);
      if (!(values[part] >= min)) failures.push([style,palette,mode,part,values[part],'<',min].join(' '));
    }
  }
  await grow.press('Enter');
  assert.equal(await grow.getAttribute('aria-expanded'),'false');
  assert.equal(failures.length,0,failures.join('\n'));
};
