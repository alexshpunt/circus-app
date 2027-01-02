// Pick a custom color by mouse, keyboard and a value in each format on a page with only the picker.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {chromium} = require('./lib/browser.cjs');
const source = file => readFileSync(join(__dirname,'../src',file),'utf8');
const modules = {'color-picker':'panels/color-picker.js','color-picker/styles':'panels/color-picker-styles.js','color-formats':'panels/color-formats.js',
  'row-menu':'row-menu.js','phone/index':'phone/index.js','phone/sheet':'phone/sheet.js','phone/sheet-styles':'phone/sheet-styles.js',chevron:'chevron.js'};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({viewport:{width:640,height:360},deviceScaleFactor:2});
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on('pageerror',e => errors.push(e.stack));
  try {
    await page.setContent(`<html data-theme="paper"><style>${source('kit.css')}
      #panel {width:320px;margin:20px;padding:12px;border-radius:11px;background:var(--composer);box-shadow:var(--shadow);font:13.2px/19px 'Segoe UI',system-ui,sans-serif}
      </style><body><div id="panel"><div id="root"></div></div></body></html>`);
    await page.evaluate(sources => {
      const loaded = {};
      const load = name => {
        if (loaded[name]) return loaded[name].exports;
        const module = loaded[name] = {exports:{}};
        new Function('module','exports','require',sources[name])(module,module.exports,load);
        return module.exports;
      };
      window.calls = [];
      window.keys = [];
      document.getElementById('panel').onkeydown = event => window.keys.push(event.key);
      document.head.append(Object.assign(document.createElement('style'),{textContent:load('row-menu').css}));
      const create = load('color-picker');
      // The panel sends every change back through set, as chat settings does.
      window.picker = create(document.getElementById('root'),hex => {window.calls.push(hex); window.picker.set(hex);});
    },Object.fromEntries(Object.entries(modules).map(([name,file]) => [name,source(file)])));

    const field = page.getByRole('slider',{name:'Saturation and brightness'});
    const hue = page.getByRole('slider',{name:'Hue'});
    const hex = page.getByRole('textbox',{name:'Color value'});
    const calls = () => page.evaluate(() => window.calls.splice(0));
    const set = value => page.evaluate(v => window.picker.set(v),value);
    const hueNow = async () => Number(await hue.getAttribute('aria-valuenow'));
    const drag = async (target,from,to) => {
      const box = await target.boundingBox();
      await page.mouse.move(box.x+box.width*from[0],box.y+box.height*from[1]);
      await page.mouse.down();
      await page.mouse.move(box.x+box.width*to[0],box.y+box.height*to[1],{steps:4});
      await page.mouse.up();
    };

    // Colors survive the conversion both ways, and set stays silent.
    for (const color of ['#728037','#3e72bc','#c45936','#ba5076','#208579','#ffffff','#000000','#010203']) {
      await set(color);
      assert.equal(await hex.inputValue(),color);
    }
    assert.deepEqual(await calls(),[]);

    // Drag outside the field. The capture keeps the drag going and clamps it.
    await set('#3e72bc');
    const blue = await hueNow();
    await drag(field,[.5,.5],[1.4,-.5]);
    const dragged = await calls();
    assert.ok(dragged.length > 2 && dragged.every(c => /^#[0-9a-f]{6}$/.test(c)));
    assert.equal(await field.getAttribute('aria-valuetext'),'Saturation 100%, brightness 100%');
    await page.mouse.move(100,100);
    assert.deepEqual(await calls(),[]);

    // White and black keep the hue for the way back.
    await drag(field,[.5,.5],[-.2,-.2]);
    assert.equal((await calls()).at(-1),'#ffffff');
    assert.equal(await hueNow(),blue);
    await drag(field,[.5,.5],[.5,1.4]);
    assert.equal((await calls()).at(-1),'#000000');
    assert.equal(await hueNow(),blue);
    await drag(field,[.5,.5],[1.1,-.1]);
    assert.equal(await hueNow(),blue);
    await calls();

    // The thumb follows the pointer at another page zoom.
    await page.evaluate(() => {document.body.style.zoom = 1.5;});
    await drag(field,[.2,.2],[.75,.25]);
    assert.equal(await field.getAttribute('aria-valuetext'),'Saturation 75%, brightness 75%');
    const box = await field.boundingBox(), thumb = await field.locator('.color-thumb').boundingBox();
    assert.ok(Math.abs(thumb.x+thumb.width/2-box.x-box.width*.75) < 1);
    await page.evaluate(() => {document.body.style.zoom = 1;});

    await drag(hue,[.2,.5],[1.2,.5]);
    assert.equal(await hueNow(),360);
    await drag(hue,[.2,.5],[.5,.5]);
    assert.equal(await hueNow(),180);

    // Arrows move by one, Shift+arrows by ten.
    await hue.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Shift+ArrowUp');
    assert.equal(await hueNow(),191);
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+ArrowLeft');
    await page.keyboard.press('ArrowDown');
    assert.equal(await field.getAttribute('aria-valuetext'),'Saturation 65%, brightness 74%');
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/color-picker.png'});

    // Hex accepts a short value and no '#'. An incomplete value reverts on blur.
    await calls();
    await hex.fill('1A8');
    assert.deepEqual(await calls(),['#11aa88']);
    assert.equal(await hex.inputValue(),'1A8');
    await hex.fill('#C459');
    assert.deepEqual(await calls(),[]);
    await hex.blur();
    assert.equal(await hex.inputValue(),'#11aa88');
    assert.deepEqual(await calls(),[]);
    await hex.fill('C45936');
    assert.deepEqual(await calls(),['#c45936']);

    // The menu writes the same color in another format and does not change it.
    const format = page.locator('.color-format'),menu = page.getByRole('menu');
    const use = async name => {
      await format.click();
      await menu.getByRole('menuitemradio',{name,exact:true}).click();
      assert.equal(await menu.count(),0);
      assert.equal(await format.innerText(),name);
    };
    await set('#3e72bc');
    await calls();
    for (const [name,value] of [['RGB','rgb(62 114 188)'],['HSL','hsl(215 50% 49%)'],['HSB','hsb(215 67% 74%)'],['OKLCH','oklch(55.2% 0.129 257)'],['HEX','#3e72bc']]) {
      await use(name);
      assert.equal(await hex.inputValue(),value);
    }
    assert.deepEqual(await calls(),[]);
    // The value of each format is the same color again, apart from the rounding.
    for (const name of ['RGB','HSL','HSB','OKLCH']) {
      await set('#c45936');
      await use(name);
      const [written] = [await hex.inputValue(),await hex.fill('')];
      await hex.fill(written);
      const read = (await calls()).at(-1) ?? '#c45936';
      for (const i of [1,3,5]) assert.ok(Math.abs(parseInt(read.slice(i,i+2),16) - parseInt('#c45936'.slice(i,i+2),16)) <= 4,name+' '+read);
    }
    await set('#3e72bc');
    await use('HEX');
    await format.click();
    assert.equal(await menu.getByRole('menuitemradio',{name:'HEX'}).getAttribute('aria-checked'),'true');
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/color-formats.png'});
    await page.evaluate(() => {window.keys = [];});
    await page.keyboard.press('Escape');
    assert.equal(await menu.count(),0);
    assert.deepEqual(await page.evaluate(() => window.keys),[],'Escape closes only the menu');

    // A pasted value stays as it is, and its format becomes the one in use.
    for (const [value,color,name] of [
      ['rgb(196, 89, 54)','#c45936','RGB'],['rgba(196 89 54 / 50%)','#c45936','RGB'],['62, 114, 188','#3e72bc','RGB'],
      ['hsl(120deg 100% 25%)','#008000','HSL'],['hsv(0, 100%, 100%)','#ff0000','HSB'],['120 100 100','#00ff00','HSB'],
      ['oklch(100% 0 0)','#ffffff','OKLCH'],['rebeccapurple','#663399','OKLCH'],['#C45936FF;','#c45936','HEX']]) {
      await hex.fill(value);
      assert.deepEqual(await calls(),[color],value);
      assert.equal(await hex.inputValue(),value);
      assert.equal(await format.innerText(),name,value);
    }
    for (const value of ['rgb(1 2','transparent','currentcolor','blurple','hsl()','']) {
      await hex.fill(value);
      assert.deepEqual(await calls(),[],value);
    }
    await hex.blur();
    assert.equal(await hex.inputValue(),'#c45936');

    // The panel saves on Enter and cancels on Escape.
    for (const target of [field,hue,hex]) {
      await page.evaluate(() => {window.keys = [];});
      await target.press('Enter');
      await target.press('Escape');
      assert.deepEqual(await page.evaluate(() => window.keys),['Enter','Escape']);
    }
    assert.deepEqual(errors,[]);
    console.log('Custom color by mouse, keyboard and value passed.');
  } finally {await browser.close();}
})().catch(error => {console.error(error); process.exitCode = 1;});
