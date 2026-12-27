// Pick a custom color by mouse, keyboard and hex value on a page with only the picker.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {chromium} = require('./lib/browser.cjs');
const source = file => readFileSync(join(__dirname,'../src',file),'utf8');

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
    await page.evaluate(([styles,code]) => {
      const load = (text,require) => {
        const module = {};
        new Function('module','require',text)(module,require);
        return module.exports;
      };
      window.calls = [];
      window.keys = [];
      document.getElementById('panel').onkeydown = event => window.keys.push(event.key);
      const create = load(code,() => load(styles));
      // The panel sends every change back through set, as chat settings does.
      window.picker = create(document.getElementById('root'),hex => {window.calls.push(hex); window.picker.set(hex);});
    },[source('panels/color-picker-styles.js'),source('panels/color-picker.js')]);

    const field = page.getByRole('slider',{name:'Saturation and brightness'});
    const hue = page.getByRole('slider',{name:'Hue'});
    const hex = page.getByRole('textbox',{name:'Hex color'});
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

    // The panel saves on Enter and cancels on Escape.
    for (const target of [field,hue,hex]) {
      await page.evaluate(() => {window.keys = [];});
      await target.press('Enter');
      await target.press('Escape');
      assert.deepEqual(await page.evaluate(() => window.keys),['Enter','Escape']);
    }
    assert.deepEqual(errors,[]);
    console.log('Custom color by mouse, keyboard and hex passed.');
  } finally {await browser.close();}
})().catch(error => {console.error(error); process.exitCode = 1;});
