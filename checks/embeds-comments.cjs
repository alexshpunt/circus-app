// What stands in an answer takes the same comments and drawings as in Files: a text, a code, a page, a picture, a film and
// a sound. A page keeps the state that the user gave it, and a comment on a file is also in Files.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {waitForPicking} = require('./lib/live-pages.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');

const FOLDER = '/home/ada/shop',shots = process.env.SHOTS,time = '2026-12-27T09:00:00.000Z';
const WIDE = {width:1400,height:900},NARROW = {width:400,height:800};
const picture = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"><rect width="400" height="200" fill="#4678c8"/><circle cx="90" cy="100" r="40" fill="#fff"/></svg>';
const code = Array.from({length:400},(_,i) => i === 3 ? '  charge(order.total);' : `  step${i + 1}();`).join('\n');
const LIVE = `<title>Price calculator</title>
<p id="sum">Choose a plan</p><button id="pro" onclick="document.querySelector('#sum').textContent = 'Pro costs 20 a month'">Pro</button>
<p id="tax">Prices are without tax.</p>`;
const REPLY = ['The plan is short.','![](plan.md)','The middle words stand here.','![](src/pay.js)','![](shop.html)','```html live\n' + LIVE + '\n```',
  '![](lamp.svg)','![](bell.wav)','The last words stand here.'].join('\n\n');

/** One second of silence. */
function sound() {
  const bytes = Buffer.alloc(44 + 8000,128);
  bytes.write('RIFF',0);
  bytes.writeUInt32LE(36 + 8000,4);
  bytes.write('WAVEfmt ',8);
  bytes.writeUInt32LE(16,16);
  bytes.writeUInt16LE(1,20);
  bytes.writeUInt16LE(1,22);
  bytes.writeUInt32LE(8000,24);
  bytes.writeUInt32LE(8000,28);
  bytes.writeUInt16LE(1,32);
  bytes.writeUInt16LE(8,34);
  bytes.write('data',36);
  bytes.writeUInt32LE(8000,40);
  return bytes;
}

let failed;
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH}),errors = [];
  const page = await browser.newPage({viewport:WIDE,reducedMotion:'reduce'});
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.stack));
  const app = appOf(page),find = selector => app.locator(selector),chat = find('#chat'),draft = find('.annotations');
  const shot = async name => {if (shots) await page.screenshot({path:`${shots}/embeds-comments-${name}.png`})};
  failed = async () => {
    await shot('failed');
    console.error(errors.join('\n'));
  };
  await openWithDisks(page,{reply:'Done.',
    talks:{shop:[{from_user:true,text:'Show the plan',time},{from_user:false,text:REPLY,time}]},
    disks:{'':createDisk(FOLDER,{'plan.md':'# The plan\n\nEvery lamp gets a **price tag** today.\n\n- Check the stock\n',
      'src/pay.js':code,'shop.html':'<!doctype html><title>Shop</title><h1>Lamps</h1><p id="lead">Every lamp is made by hand.</p>',
      'lamp.svg':picture,'bell.wav':sound()})}});
  await openChat(page,{title:'Shop',session:'shop',folder:FOLDER});
  await chat.locator('.reply').first().waitFor();

  async function until(what,ready) {
    for (let tries = 0; tries < 100; tries++) {
      if (await ready()) return;
      await page.waitForTimeout(50);
    }
    assert.fail(what);
  }
  const boxOf = async (selector,place = 'center') => {
    const box = chat.locator(`.reply-embed${selector}`);
    await box.evaluate((element,block) => element.scrollIntoView({block}),place);
    await box.locator('.embed-head').waitFor();
    await page.waitForTimeout(300);
    return box;
  };
  const popup = find('.feedback-popup:visible');
  async function comment(text) {
    await popup.waitFor();
    await popup.locator('[data-act=comment]').click();
    await popup.locator('textarea').fill(text);
    await popup.locator('textarea').press('Enter');
    await popup.waitFor({state:'hidden'});
  }
  const waitCount = (box,count) => until(`The bar does not say ${count}`,async () => await box.locator('.review-count').innerText() === String(count));
  /** Draws a line over this place. */
  async function drawOver(target) {
    const {x,y,width,height} = await target.boundingBox();
    await page.mouse.move(x + width * .2,y + height * .5);
    await page.mouse.down();
    await page.mouse.move(x + width * .6,y + height * .6,{steps:6});
    await page.mouse.up();
  }

  // A text: words, an element and the pen.
  const plan = await boxOf('[data-path="plan.md"]');
  await plan.locator('strong').dblclick({position:{x:8,y:8}});
  await comment('Which price?');
  await waitCount(plan,1);
  await plan.locator('.inspect').click();
  await plan.locator('li').click();
  await comment('Who checks it?');
  await waitCount(plan,2);
  await shot('text');

  // The words of the answer around the places take comments as before.
  const middle = chat.getByText('The middle words stand here.');
  await middle.click({clickCount:3});
  await comment('Say more');
  assert.equal(await plan.locator('.review-count').innerText(),'2');

  // A line of a code.
  const pay = await boxOf('[data-path="src/pay.js"]','start');
  await pay.locator('[data-row="3"] .number').click();
  await comment('With the tax?');
  await waitCount(pay,1);
  await shot('code');

  // A page of a file.
  const shop = await boxOf('[data-path="shop.html"]'),site = shop.locator('iframe').contentFrame();
  await site.locator('#lead').click({clickCount:3});
  await comment('By whose hand?');
  await waitCount(shop,1);

  // A page of the answer keeps its state with the comments, the marks and the pen.
  const live = await boxOf('[data-embed=page]:not([data-path])'),mockup = live.locator('iframe').contentFrame(),sum = mockup.locator('#sum');
  const isPro = async () => assert.equal(await sum.innerText(),'Pro costs 20 a month');
  await mockup.locator('#pro').click();
  await isPro();
  await live.locator('.inspect').click();
  await waitForPicking(mockup);
  const pro = await mockup.locator('#pro').boundingBox();
  await page.mouse.move(pro.x + 6,pro.y + 6);
  await page.mouse.click(pro.x + 6,pro.y + 6);
  await comment('Make it green');
  await isPro();
  await sum.click({clickCount:3});
  await comment('Per year too');
  await waitCount(live,2);
  await shot('page');
  await live.locator('.draw-view').click();
  await until('The pen has no picture',() => live.locator('.site-picture:visible').evaluate(image => image.naturalWidth > 100));
  const still = await live.locator('.site-picture:visible').boundingBox(),frame = await live.locator('iframe').boundingBox();
  for (const side of ['x','y','width','height']) assert.ok(Math.abs(still[side] - frame[side]) < 2,`The picture for the pen has another ${side}: ${still[side]}, not ${frame[side]}`);
  await drawOver(live.locator('.site-picture:visible'));
  await comment('Move this up');
  await shot('page-pen');
  await live.locator('.draw-view').click();
  await isPro();
  await waitCount(live,3);

  // A picture and a sound first open and play as usual. Comment gives them the tools of Files.
  const lamp = await boxOf('[data-path="lamp.svg"]'),offer = lamp.locator('.embed-comment');
  assert.equal(await lamp.locator('.draw-view').count(),0);
  await offer.click();
  assert.equal(await offer.getAttribute('aria-pressed'),'true');
  const canvas = lamp.locator('.review-stage .picture-frame');
  await canvas.waitFor();
  await page.waitForTimeout(300);
  await shot('picture');
  await drawOver(canvas);
  await comment('A warmer blue');
  await waitCount(lamp,1);
  await shot('picture-drawn');
  await offer.click();
  await canvas.waitFor({state:'detached'});
  await lamp.locator('.embed-media img').waitFor();
  const bell = await boxOf('[data-path="bell.wav"]');
  await bell.locator('.embed-comment').click();
  await page.waitForTimeout(500);
  await shot('sound');
  await bell.locator('.embed-comment').click();
  await bell.locator('audio').waitFor();

  // A press on a comment in the message goes to its place, and Files has the comment too.
  await draft.getByRole('button').first().click();
  await shot('message');
  await draft.locator('.jump-note').filter({hasText:'Which price?'}).click();
  await popup.waitFor();
  assert.equal(await popup.locator('textarea').inputValue(),'Which price?');
  assert.ok(await plan.locator('strong').isVisible());
  await page.keyboard.press('Escape');
  await popup.waitFor({state:'hidden'});
  await boxOf('[data-path="plan.md"]');
  await plan.locator('.embed-name').click();
  const files = find('#docFiles');
  // Files counts the comments of all its files, so also the one on the picture.
  await waitCount(files,3);
  await files.locator('strong').click();
  await popup.waitFor();
  await popup.locator('textarea').fill('Which price, in euro?');
  await popup.locator('textarea').press('Enter');
  await popup.waitFor({state:'hidden'});
  await shot('files');
  await page.keyboard.press('Control+w');
  await files.waitFor({state:'hidden'});
  await boxOf('[data-path="plan.md"]');
  await waitCount(plan,2);
  await plan.locator('strong').click();
  await popup.waitFor();
  assert.equal(await popup.locator('textarea').inputValue(),'Which price, in euro?');
  await page.keyboard.press('Escape');

  // A narrow chat has the same tools, and no bar is wider than its place.
  await page.setViewportSize(NARROW);
  for (const selector of ['[data-path="plan.md"]','[data-path="src/pay.js"]','[data-embed=page]:not([data-path])','[data-path="lamp.svg"]']) {
    const head = (await boxOf(selector)).locator('.embed-head');
    const over = await head.evaluate(head => head.scrollWidth - head.clientWidth);
    assert.ok(over <= 0,`The bar of ${selector} is ${over}px too wide`);
  }
  await shot('narrow');
  await page.setViewportSize(WIDE);

  // The agent gets each comment with its place.
  await find('#input').press('Enter');
  await page.waitForFunction(() => prompts.length);
  const text = await page.evaluate(() => prompts.join('\n'));
  if (shots) console.log(text);
  for (const words of ['Which price, in euro?','Who checks it?','Say more','With the tax?','By whose hand?','Make it green','Per year too','Move this up','A warmer blue']) {
    assert.equal(text.split(words).length,2,`${words} is not there once`);
  }
  for (const name of ['plan.md','src/pay.js','shop.html','Price calculator','lamp.svg']) assert.ok(text.includes(name),`The agent does not know ${name}`);

  // Without comments the places only show their content.
  await page.keyboard.press('Control+,');
  await find('#sections').getByRole('button',{name:'Extensions'}).click();
  await find('[data-extension=annotations]').uncheck();
  await page.keyboard.press('Escape');
  await boxOf('[data-path="plan.md"]');
  assert.equal(await chat.locator('.reply-embed :is(.inspect,.draw-view,.embed-comment):visible').count(),0);
  await isPro();
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('Everything in an answer takes comments and drawings, and a page keeps its state.');
})().catch(async error => {
  console.error(error);
  await failed?.();
  process.exit(1);
});
