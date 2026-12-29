// Quoted drawings: the number in the message is the number on the picture. And the menu of the right button on a picture.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative} = require('./lib/native.cjs');
const {openView,openFile} = require('./lib/panel.cjs');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const context = await browser.newContext({viewport:{width:1600,height:900},permissions:['clipboard-read','clipboard-write'],acceptDownloads:true});
  const page = await context.newPage(),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  await openNative(page);
  const app = appOf(page),at = selector => app.locator(selector);
  const shot = async name => {if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/quoted-${name}.png`})};
  const thread = at('.review-thread:visible'),message = at('#composer .ProseMirror:visible, #input:visible').first();
  const pins = at('.picture-pin').filter({visible:true}),attached = at('#composer .ProseMirror img:visible:not(.ProseMirror-separator)');
  const drawAt = async (view,from,to) => {
    const box = await at(view).boundingBox(),point = ([x,y]) => [box.x + box.width * x,box.y + box.height * y];
    await page.mouse.move(...point(from));
    await page.mouse.down();
    await page.mouse.move(...point(to),{steps:6});
    await page.mouse.up();
    await thread.waitFor();
  };
  const quote = () => thread.locator('[data-act=quote]').click();
  const words = async () => (await message.innerText()).replace(/\s+/g,' ');
  const labels = () => pins.allInnerTexts();

  await at('#projects').getByTitle('Open Website',{exact:true}).click();
  await at('#chat .bubble').first().waitFor();
  await openView(app,'Files');

  // Each quoted drawing on a snapshot keeps a number of its own, and the message has one picture with all of them.
  await openFile(app,'docs');
  await openFile(app,'checkout-review.pptx');
  const slides = '#docFiles .review-page:visible';
  await at('#docFiles .draw-view').click();
  await drawAt(slides,[.1,.2],[.5,.2]);
  await quote();
  assert.match(await words(),/checkout-review\.pptx · Mark 1 Line, x \d+/);
  await drawAt(slides,[.1,.5],[.1,.8]);
  await quote();
  assert.match(await words(),/pptx · Mark 1 Line.*pptx · Mark 2 Line/);
  assert.deepEqual(await labels(),['1','2']);
  await shot('two');
  await attached.first().waitFor();
  assert.equal(await attached.count(),1);
  assert.equal(await at('.annotations:visible').count(),0,'A quoted drawing is not in the draft a second time');

  // The drawing with its quote goes with Undo in the view. Redo returns the drawing.
  await at(slides).focus();
  await page.keyboard.press('Control+z');
  assert.doesNotMatch(await words(),/Mark 2/);
  assert.deepEqual(await labels(),['1']);
  assert.equal(await at('.snapshot .hit').count(),1);
  await page.keyboard.press('Control+y');
  assert.equal(await at('.snapshot .hit').count(),2);
  // A new quote of the same drawing. The number is new, because Undo in the message can return the old one.
  const box = await at(slides).boundingBox();
  await page.mouse.click(box.x + box.width * .1,box.y + box.height * .65);
  await shot('again');
  await quote();
  assert.match(await words(),/Mark 1 Line.*Mark 3 Line/);
  assert.deepEqual(await labels(),['1','3']);

  // The preview has the menu of a picture. A press outside closes the menu first, then the preview.
  await attached.first().click();
  const viewer = at('#imageViewer'),menu = at('.picture-menu'),photo = viewer.locator('img');
  await photo.click({button:'right'});
  await menu.waitFor();
  assert.deepEqual(await menu.getByRole('menuitem').allInnerTexts(),['Copy','Save']);
  await shot('menu');
  await menu.getByText('Copy',{exact:true}).click();
  await menu.getByText('Copied').waitFor();
  const size = await photo.evaluate(async image => {
    const [item] = await navigator.clipboard.read(),bitmap = await createImageBitmap(await item.getType('image/png'));
    return [bitmap.width === image.naturalWidth,bitmap.height === image.naturalHeight];
  });
  assert.deepEqual(size,[true,true]);
  await menu.waitFor({state:'hidden'});
  await photo.click({button:'right'});
  await page.keyboard.press('Escape');
  await menu.waitFor({state:'hidden'});
  assert.ok(await viewer.isVisible(),'Esc closes only the menu');
  await photo.click({button:'right'});
  await page.mouse.click(4,450);
  assert.ok(await viewer.isVisible() && !await menu.isVisible(),'A press outside closes only the menu');
  await photo.click({button:'right'});
  const [file] = await Promise.all([page.waitForEvent('download'),menu.getByText('Save',{exact:true}).click()]);
  assert.match(file.suggestedFilename(),/checkout-review.*\.png$/);
  await viewer.getByLabel('Close preview').click();
  // The picture next to the message has the same menu.
  await attached.first().click({button:'right'});
  await menu.waitFor();
  await page.keyboard.press('Escape');

  // A drawing on a picture works the same: its number, and the picture with the drawing.
  await openFile(app,'Mobile.png');
  await at('#docFiles [data-tool=box]:visible').click();
  await drawAt('.picture-frame:visible img',[.2,.3],[.7,.5]);
  await quote();
  assert.match(await words(),/Mobile\.png · Mark 1 Box, x/);
  assert.equal(await attached.count(),2);
  await at('.picture-frame:visible img').click({button:'right',position:{x:5,y:5},force:true});
  await menu.waitFor();
  await page.keyboard.press('Escape');
  await shot('picture');

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('Quoted drawings have the numbers of their picture, and a picture has a menu to copy and save it.');
})().catch(error => {console.error(error);process.exit(1)});
