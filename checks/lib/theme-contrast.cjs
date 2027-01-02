// Fixed reference: Circus, Paper Light, automatic accent. A change to Paper must not lower the bar.
const assert = require('node:assert/strict');
const {choices,rootWith,isBorrowed} = require('./palettes.cjs');

const reference = {
  text:13.09,secondary:7.83,muted:5.58,field:12.02,send:3.90,sidebar:11.62,composer:12.33,card:12.43,selection:7.30,
  message:13.30,success:4.97,error:5.09,focus:5.56,icon:5.04,primary:4.96
};

// Coding palettes have muted text on purpose. So in them no text needs more than 7:1, the AAA level of WCAG. Paper Dark is Gruvbox.
const isMuted = (palette,mode) => palette === 'Paper' ? mode === 'Dark' : isBorrowed(palette);
const required = (least,palette,mode,most = 7) => isMuted(palette,mode) ? Math.min(least,most) : least;

function measure(root,mascots) {
  // Canvas resolves color-mix, light-dark, OKLCH and alpha in the same sRGB space as hex colors.
  const ctx = document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  function light(...layers) {
    ctx.clearRect(0,0,1,1);
    for (const layer of layers) {
      ctx.fillStyle = layer;
      ctx.fillRect(0,0,1,1);
    }
    const [r,g,b,a] = ctx.getImageData(0,0,1,1).data;
    if (a !== 255) throw Error('Missing background for '+layers);
    const linear = byte => {
      const c = byte/255;
      return c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4;
    };
    return .05 + .2126*linear(r) + .7152*linear(g) + .0722*linear(b);
  }
  function ratio(ink,...paper) {
    const a = light(...paper),b = light(...paper,ink);
    return +(Math.max(a,b)/Math.min(a,b)).toFixed(2);
  }
  const sample = document.createElement('span');
  root.append(sample);
  function color(key) {
    sample.style.backgroundColor = 'var(--'+key+')';
    return getComputedStyle(sample).backgroundColor;
  }
  const pair = (ink,paper = 'bg') => ratio(color(ink),color(paper));
  const style = selector => getComputedStyle(document.querySelector(selector));
  if (mascots) {
    const results = {};
    for (const [name,selector] of Object.entries(mascots)) {
      const parts = [...root.querySelectorAll(selector)];
      results[name] = Math.min(...parts.map(part => {
        const {fill,stroke,color:ink} = getComputedStyle(part);
        // The face of Terminal is text.
        if (!part.ownerSVGElement) return ratio(ink,color('bg'));
        // The outline draws the face of Minimal. Its light fill is only a tint.
        return ratio(stroke === 'none' ? fill : stroke,color('bg'));
      }));
      if (!parts.length) throw Error('Missing '+name);
    }
    sample.remove();
    return results;
  }
  const primary = style('[data-theme-action=apply]'),message = style('#chat .bubble');
  const field = style('#themeName'),card = style('.settings-card:has(#themeName)'),send = style('#send');
  const results = {
    field:ratio(field.color,color('bg'),card.backgroundColor,field.backgroundColor),
    secondary:pair('ink-secondary'),send:ratio(send.color,send.backgroundColor),
    text:pair('text'),muted:pair('muted'),sidebar:pair('text','sidebar-paper'),
    composer:ratio(style('#input').color,style('.draft-shell').backgroundColor),
    card:pair('text','card'),selection:pair('chosen-ink','chosen'),
    message:ratio(message.color,color('bg'),message.backgroundColor),
    success:pair('ok'),error:pair('err'),focus:pair('row-focus'),
    icon:ratio(style('#attach').color,style('.draft-shell').backgroundColor,style('#attach').backgroundColor),
    primary:ratio(primary.color,primary.backgroundColor)
  };
  sample.remove();
  return results;
}

module.exports = async function checkContrast({app,pick,button}) {
  const failures = [];
  for (const style of choices.style) {
    await pick('style',style);
    for (const palette of choices.palette) {
      await pick('palette',palette);
      for (const mode of choices.mode) {
        await pick('mode',mode);
        if (await button('apply').isEnabled()) await button('apply').click();
        await app.locator('h2').filter({hasText:'Themes'}).hover();
        const theme = style+' '+palette+' '+mode;
        const root = app.locator(rootWith({style,palette,mode}));
        const ratios = await root.evaluate(measure);
        const flat = style !== 'Circus';
        const paper = await app.locator('#themeName').evaluate(el => {
          const page = getComputedStyle(el.closest('.window-page'));
          return page.backgroundAttachment === 'fixed' && page.backgroundImage.startsWith('linear-gradient');
        });
        assert.equal(paper,!flat,theme+' Settings paper');
        const selected = app.locator('#sections .current .primary');
        assert.equal(await selected.locator('svg.color-icon > g:visible').evaluate(g =>
          g.getAttribute('stroke')),style === 'Terminal' ? 'currentColor' : 'none',theme);
        assert.equal(await app.locator('#sections').evaluate(el =>
          getComputedStyle(el).backgroundImage === 'none'),flat,theme);
        // In Terminal a button that cannot be pressed is an empty box.
        if (style !== 'Terminal') assert.equal(await button('apply').evaluate(el => getComputedStyle(el).boxShadow === 'none'),flat,theme);
        for (const [part,min] of Object.entries(reference)) {
          const least = required(min,palette,mode);
          if (!(ratios[part] >= least)) failures.push(theme+' '+part+': '+ratios[part]+' < '+least);
        }
      }
    }
  }
  await button('default').click();
  await button('apply').click();
  assert.equal(failures.length,0,failures.join('\n'));
};

// As when another window changes the theme. Only use in a fresh profile.
const change = (page,current) => page.evaluate(current => {
  const key = 'circus.themes';
  if (current) localStorage.setItem(key,JSON.stringify({current}));
  else localStorage.removeItem(key);
  window.dispatchEvent(new StorageEvent('storage',{key}));
},current);
module.exports.change = change;
module.exports.required = required;

// Each icon has one visible drawing, including after a change in another window.
/** icons: the set of the theme. A flat drawing and one with relief both have colors. In a set of characters the lines are clear, and the box is the character. */
module.exports.drawings = async function drawings(locator,icons,minimum = 1) {
  const shown = await locator.evaluateAll(all =>
    all.map(icon => getComputedStyle(icon).maskImage !== 'none' ? [getComputedStyle(icon.querySelector('[stroke=currentColor]')).strokeOpacity === '0' ? 'character' : 'two'] : [...icon.children].filter(part => getComputedStyle(part).display !== 'none')
      .map(part => part.getAttribute('stroke') === 'currentColor' ? 'line' : 'color')));
  assert.ok(shown.length >= minimum,`${locator}: found ${shown.length}, expected at least ${minimum}`);
  for (const parts of shown) assert.deepEqual(parts,[{Line:'line',Nerd:'character',Unicode:'character',Pixel:'character'}[icons] ?? 'color'],String(locator));
};

// Show both scenes in the same chat and switch the theme without remounting the chat.
module.exports.mascots = async function checkMascots(page,app) {
  const wait = app.locator('#restarting');
  await wait.evaluate(el => {el.hidden = false});
  for (const style of choices.style) for (const palette of choices.palette) for (const mode of choices.mode) {
    await change(page,{style,palette,mode});
    const face = {Minimal:'.minimal-face',Terminal:'.terminal-face'}[style],parts = {};
    for (const scene of ['.hello','#restarting']) {
      const stage = scene+' .circus-stage ';
      await app.locator(stage+(face ?? '.tent')).waitFor();
      if (face) parts[scene] = stage+(style === 'Minimal' ? '.minimal-face :is(rect,path)' : face);
      else {
        parts[scene+' tent'] = stage+'.tent > path:first-child';
        parts[scene+' clothes'] = stage+':is(.sleeve,.trousers)';
      }
    }
    const ratios = await app.locator('html').evaluate(measure,parts);
    for (const [name,value] of Object.entries(ratios)) {
      // The face of Minimal has the one vivid color. 3:1 is the limit of WCAG for graphics.
      assert.ok(value >= (face ? 3 : reference.icon),[style,palette,mode,name,value].join(' '));
    }
  }
  await change(page,null);
  await wait.evaluate(el => {el.hidden = true});
};
