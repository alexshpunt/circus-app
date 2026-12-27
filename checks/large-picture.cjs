// Comments and drawings on a picture of the chat, in its large preview.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');

const shots = process.env.SHOTS;
let failed;

(async () => {
  const browser = await chromium.launch(),errors = [];
  const page = await browser.newPage({viewport:{width:1500,height:900},reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  page.on('pageerror',error => errors.push(error.stack));
  await page.goto(pathToFileURL('prototype.html').href+'#projects');
  const app = appOf(page),at = selector => app.locator(selector);
  const shot = async name => {if (shots) await page.screenshot({path:`${shots}/large-${name}.png`})};
  failed = async () => {
    console.error(errors.join('\n'));
    await shot('failed');
  };
  await at('#projects').getByTitle('Open Backend',{exact:true}).click();
  await at('#paneTitle:enabled').waitFor();

  // Two pictures next to the message: one plain color each.
  const files = await page.evaluate(() => ['#cfe3d4','#d9d2ee'].map((color,i) => {
    const canvas = Object.assign(document.createElement('canvas'),{width:800,height:500}),paint = canvas.getContext('2d');
    paint.fillStyle = color;
    paint.fillRect(0,0,800,500);
    return {name:`Plan ${i + 1}.png`,data:canvas.toDataURL('image/png').split(',')[1]};
  }));
  await at('#file').setInputFiles(files.map(({name,data}) => ({name,mimeType:'image/png',buffer:Buffer.from(data,'base64')})));
  const attached = at('#shelf img');
  await attached.nth(1).waitFor();

  const viewer = at('#imageViewer'),toggle = viewer.getByRole('button',{name:'Comment',exact:true}).first();
  const photo = viewer.locator('.picture-frame:visible img'),popup = viewer.locator('.review-thread'),pins = viewer.locator('.picture-pin:visible');
  const words = popup.locator('textarea'),list = at('.annotations');
  const spot = async (x,y) => {
    const box = await photo.boundingBox();
    return [box.x + box.width * x,box.y + box.height * y];
  };

  // The plain preview comes first, with its zoom.
  await attached.first().click();
  await viewer.locator('.photo-stage img').click();
  assert.equal(await viewer.locator('.photo-stage.zoomed').count(),1);
  assert.equal(await photo.count(),0);

  // A comment on a place.
  await toggle.click();
  await photo.waitFor();
  await page.mouse.click(...await spot(.25,.4));
  await popup.locator('[data-act=comment]').click();
  await words.fill('Put the menu here');
  // The arrows move in the words, not to the next picture.
  await words.press('ArrowLeft');
  assert.match(await viewer.locator('header').innerText(),/Plan 1\.png/);
  await shot('comment');
  await words.press('Enter');
  await popup.waitFor({state:'hidden'});
  assert.deepEqual(await pins.allInnerTexts(),['1']);

  // The next picture has no comments yet, and the user goes on with it. A drawing with words.
  await viewer.getByLabel('Next image').click();
  await viewer.getByText('Plan 2.png').waitFor();
  await photo.waitFor();
  assert.equal(await pins.count(),0);
  await viewer.locator('[data-tool=box]').click();
  await page.mouse.move(...await spot(.5,.3));
  await page.mouse.down();
  await page.mouse.move(...await spot(.8,.7),{steps:6});
  await page.mouse.up();
  await popup.locator('[data-act=comment]').click();
  await words.fill('Too large');
  await words.press('Enter');
  await popup.waitFor({state:'hidden'});
  await shot('drawing');

  // Esc closes an open comment first, then it leaves the selected drawing, as in Files, then it closes the preview.
  await pins.first().click();
  await words.waitFor();
  await page.keyboard.press('Escape');
  await popup.waitFor({state:'hidden'});
  await page.keyboard.press('Escape');
  assert.ok(await viewer.isVisible());
  await page.keyboard.press('Escape');
  await viewer.waitFor({state:'hidden'});
  assert.equal(await list.innerText(),'2 annotations');

  // The list opens the picture with the comment. A picture with comments shows them at once.
  await list.locator('header button').first().click();
  await list.locator('.jump-note').filter({hasText:'Put the menu here'}).click();
  await words.waitFor();
  assert.equal(await words.inputValue(),'Put the menu here');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await viewer.waitFor({state:'hidden'});
  await attached.nth(1).click();
  await photo.waitFor();
  assert.equal(await pins.count(),1);

  // A quote goes into the message, which the preview covers.
  await page.mouse.click(...await spot(.1,.9));
  await popup.locator('[data-act=quote]').click();
  await viewer.waitFor({state:'hidden'});
  await at('#composer').getByText('Plan 2.png in the chat').waitFor();

  // The agent gets each picture with its marks.
  await page.keyboard.type('Please change it');
  await at('#composer [data-act=send], #send').first().click();
  const last = at('#chat .turn > .u-wrap .bubble').last();
  await last.getByText('Put the menu here').waitFor();
  const text = await last.innerText();
  for (const part of ['Plan 1.png in the chat · Comment 1','Plan 2.png in the chat · Comment 1','Too large','Please change it']) assert.ok(text.includes(part),part + ' is missing in ' + text);
  const names = await last.locator('img').evaluateAll(images => images.map(image => image.alt));
  const marked = await last.locator('img').evaluateAll(async images => Promise.all(images.map(async image => {
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'),{width:image.naturalWidth,height:image.naturalHeight}),paint = canvas.getContext('2d');
    paint.drawImage(image,0,0);
    const {data} = paint.getImageData(0,0,canvas.width,canvas.height),first = data.slice(0,3).join();
    for (let i = 0; i < data.length; i += 4) if (data.slice(i,i + 3).join() !== first) return true;
    return false;
  })));
  // The two plain files, then the picture of the quote, then the two pictures with comments.
  assert.deepEqual(marked,[false,false,true,true,true],JSON.stringify({names,marked}));
  await shot('sent');

  // A sent picture opens with the comments that the agent has.
  await last.locator('img').first().click();
  await photo.waitFor();
  await viewer.locator('.picture-pin.sent:visible').first().waitFor();
  await shot('again');
  assert.deepEqual(errors,[]);

  await browser.close();
  console.log('A picture of the chat takes comments and drawings in its large preview.');
})().catch(async error => {
  console.error(error);
  await failed?.();
  process.exit(1);
});
