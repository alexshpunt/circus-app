// The emoji under the messages: those of the user under an answer with their notice for the agent, and those of the agent.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const {reload} = require('./lib/native.cjs');
const FOLDER = '/home/ada/shop',TYPE = 'emoji-reaction',NOTICE_MS = 3000;
const ANSWER = 'The **shop** of `my_shop` is ready, see #12. Do I [publish](https://example.com) it?';
const NOTICE = '<circus from="Reaction">The user reacted with 👍 to your message: “The shop of my_shop is ready, see #12. Do I [publish](https://example.com) it?”</circus>';

/** How far the emoji is from the middle of its round end of the plate in px, from the pixels on the screen. The mark of who
    put it is in the middle of the other end. */
async function offCenter(page, plate) {
  const box = await plate.boundingBox(),sign = await plate.locator('.centered-sign').boundingBox(),who = await plate.locator('.reaction-who').boundingBox();
  const picture = await page.screenshot({clip:{x:sign.x,y:box.y,width:sign.width,height:box.height},scale:'css'});
  const middle = await page.evaluate(async data => {
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob());
    const canvas = new OffscreenCanvas(image.width,image.height),pen = canvas.getContext('2d');
    pen.drawImage(image,0,0);
    const {data:pixels} = pen.getImageData(0,0,image.width,image.height),rows = [],columns = [];
    // The plate is one color, so a pixel with another one belongs to the emoji. Above its middle is only the plate.
    const plain = (image.width + (image.width >> 1)) * 4;
    for (let at = 0; at < pixels.length; at += 4) if ([0,1,2].some(part => Math.abs(pixels[at + part] - pixels[plain + part]) > 40)) {
      rows.push(Math.floor(at / 4 / image.width));
      columns.push(at / 4 % image.width);
    }
    const of = all => (Math.min(...all) + Math.max(...all) + 1) / 2;
    return {x:of(columns),y:of(rows)};
  },picture.toString('base64'));
  return {x:sign.x + middle.x - box.x - (box.x + box.width - who.x - who.width / 2),y:middle.y - box.height / 2};
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1200,height:800}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  const shot = async name => {if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/reactions-${name}.png`})};
  const paint = theme => Promise.all(page.frames().map(frame => frame.evaluate(theme => {document.documentElement.dataset.theme = theme},theme)));
  const said = (from_user,text) => ({from_user,text,time:'2026-12-28T10:00:00Z'});
  await openWithDisks(page,{disks:{'':createDisk(FOLDER,{})},talks:{talk:[said(true,'Build the shop'),said(false,ANSWER)]}});
  const open = () => openChat(page,{title:'Talk',session:'talk',folder:FOLDER});
  await open();
  const app = appOf(page),at = selector => app.locator(selector),popup = at('.emoji-picker'),field = popup.locator('.find-field input');
  const answer = at('#chat .acts.left').first(),question = at('#chat .acts:not(.left)').first();
  const react = answer.getByRole('button',{name:'React',exact:true}),own = answer.locator('.reaction'),theirs = question.locator('.reaction');
  const style = value => at('html').evaluate((root,value) => {root.dataset.style = value},value);
  async function checkEmoji(sign) {
    const face = await sign.evaluate(async element => {
      const {fontFamily,filter} = getComputedStyle(element);
      const loaded = await document.fonts.load('22px ' + fontFamily,element.textContent);
      return {family:loaded[0]?.family.replace(/['"]/g,''),filter};
    });
    assert.deepEqual(face,{family:'Noto Emoji',filter:'grayscale(1)'});
  }
  const prompts = () => page.evaluate(() => window.prompts);
  const entries = () => page.evaluate(() => (JSON.parse(sessionStorage.getItem('entries'))?.talk ?? []).map(({data}) => data));
  const isFocused = locator => locator.evaluate(element => element === document.activeElement);
  const choose = async sign => {
    await react.click();
    await popup.getByRole('button',{name:'People'}).click();
    await popup.locator(`[data-sign="${sign}"]`).first().click();
    await popup.waitFor({state:'hidden'});
  };

  // The button stands after Copy and Fork, and the three dots are the last. The popup has no GIFs and stays in the window.
  await react.waitFor();
  assert.equal(await question.getByRole('button',{name:'React',exact:true}).count(),0,'the user can react to an own message');
  for (const width of [1200,560,380]) {
    await page.setViewportSize({width,height:width < 500 ? 560 : 800});
    const [copy,fork,button,read,more] = await Promise.all([answer.getByRole('button',{name:'Copy'}),answer.locator('[data-fork]'),react,answer.getByRole('button',{name:'Read aloud'}),answer.locator('[data-more]')].map(one => one.boundingBox()));
    assert.deepEqual([button.width,button.height],[copy.width,copy.height],`another size than Copy at ${width}px`);
    for (const [left,right] of [[copy,fork],[fork,button],[button,read],[read,more]]) {
      assert.ok(Math.abs(right.y - left.y) < 1 && Math.abs(right.x - left.x - left.width) < 6,`not in line with the other buttons at ${width}px`);
    }
    await react.click();
    const box = await popup.boundingBox(),{height} = page.viewportSize();
    assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height,`the popup leaves the window at ${width}px: ${JSON.stringify(box)}`);
    assert.equal(await popup.getByRole('tab').count(),0,'the reactions have GIFs');
    if (width === 380) {
      const sign = popup.locator('[data-sign="😀"] .ui-emoji').first();
      await style('Minimal');
      await checkEmoji(sign);
      await shot('minimal-picker');
      await style('Circus');
      assert.doesNotMatch(await sign.evaluate(el => getComputedStyle(el).fontFamily),/Noto Emoji/);
    }
    await shot('open-' + width);
    await page.keyboard.press('Escape');
    await popup.waitFor({state:'hidden'});
  }
  await page.setViewportSize({width:1200,height:800});

  // A press by mistake costs nothing: the agent hears nothing of it.
  await choose('👍');
  assert.equal(await own.textContent(),'👍');
  assert.equal(await react.count(),0,'a second emoji is possible');
  await own.click();
  await react.waitFor();
  // The button is back before the host has the new entry.
  await page.waitForFunction(() => JSON.parse(sessionStorage.getItem('entries')).talk.length === 2);
  assert.deepEqual((await entries()).map(({emoji}) => emoji),['👍','']);
  await page.waitForTimeout(NOTICE_MS + 500);
  assert.deepEqual(await prompts(),[],'the agent heard of a reaction that is gone');

  // The same with the keyboard. The focus stays at the place.
  await react.focus();
  await page.keyboard.press('Enter');
  await popup.waitFor();
  assert.ok(await isFocused(field),'the search has no focus');
  await field.fill('thumbs up');
  await page.keyboard.press('Enter');
  await own.waitFor();
  assert.ok(await isFocused(own),'the focus is lost after the choice');
  await shot('chosen');
  assert.deepEqual(await prompts(),[],'the notice did not wait');
  await page.waitForFunction(() => window.prompts.length);
  assert.deepEqual(await prompts(),[NOTICE]);
  // The notice is a step, and not something that the user wrote.
  const step = at('#chat .call.hc');
  await step.waitFor();
  assert.equal(await step.locator('strong').textContent(),'Reaction');
  assert.equal(await at('#chat .u-wrap').filter({hasText:'The user reacted'}).filter({visible:true}).count(),0,'the notice is in a bubble of the user');
  await shot('notice');
  await page.evaluate(() => say('talk','Published.'));
  await at('#chat .reply').filter({hasText:'Published.'}).waitFor();
  assert.equal(await own.textContent(),'👍','the reaction moved to another answer');
  await paint('ink');
  await shot('answered-dark');
  await paint('paper');

  // The agent reacts, and another window changes what the user has.
  await page.evaluate(type => {
    addEntry('talk',type,{message:'m0',from:'agent',emoji:'🎉'});
    addEntry('talk',type,{message:'m1',from:'user',emoji:'🚀'});
  },TYPE);
  await theirs.waitFor();
  assert.equal(await theirs.getAttribute('title'),'The agent reacted with 🎉');
  await own.filter({hasText:'🚀'}).waitFor();
  // Each plate says who put it, is as high as the buttons and holds its emoji in the middle.
  for (const [plate,row] of [[own,answer],[theirs,question]]) {
    assert.equal(await plate.locator('.reaction-who').locator('svg,img').count(),1,'nobody knows who reacted');
    const [box,copy] = await Promise.all([plate,row.getByRole('button',{name:'Copy'})].map(one => one.boundingBox()));
    assert.ok(Math.abs(box.height - copy.height) < .1 && Math.abs(box.y - copy.y) < .5,'the plate is not in line with Copy');
    const off = await offCenter(page,plate);
    assert.ok(Math.abs(off.x) <= 1 && Math.abs(off.y) <= 1,`the emoji is off the middle: ${JSON.stringify(off)}`);
  }
  await shot('both');
  await page.setViewportSize({width:380,height:560});
  await shot('both-380');
  await style('Minimal');
  for (const plate of [own,theirs]) await checkEmoji(plate.locator('.centered-sign'));
  assert.equal(await theirs.locator('.centered-sign').textContent(),'🎉');
  await shot('minimal-reactions');
  await style('Circus');
  await page.setViewportSize({width:1200,height:800});
  await page.waitForTimeout(NOTICE_MS + 500);
  assert.equal((await prompts()).length,1,'this window told the agent of a reaction in another one');

  // They are there again after a restart.
  await reload(page);
  await open();
  await theirs.filter({hasText:'🎉'}).waitFor();
  await own.filter({hasText:'🚀'}).waitFor();

  // To take it back later is silent. A failure puts it back.
  await page.evaluate(() => {window.entryFails = 'The disk is full'});
  await own.click();
  await app.getByText('The reaction is not saved: The disk is full').waitFor();
  assert.equal(await own.textContent(),'🚀');
  await shot('not-saved');
  await page.evaluate(() => {window.entryFails = undefined});
  await own.click();
  await react.waitFor();
  await page.waitForTimeout(NOTICE_MS + 500);
  assert.deepEqual(await prompts(),[]);

  // The notice has the words of a question, but no code.
  await page.evaluate(() => say('talk','```sh\nls\n```\n\n```question\nDo I order the mugs?\n```'));
  await at('#chat .reply').filter({hasText:'Do I order the mugs?'}).waitFor();
  const last = at('#chat .acts.left').last();
  await last.getByRole('button',{name:'React',exact:true}).click();
  await field.fill('thumbs up');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.prompts.length);
  assert.deepEqual(await prompts(),['<circus from="Reaction">The user reacted with 👍 to your message: “Published. Do I order the mugs?”</circus>']);

  // The switch takes away both halves and brings them back.
  async function turn(isOn) {
    await page.keyboard.press('Control+,');
    await app.locator('#sections').getByRole('button',{name:'Extensions'}).click();
    await app.locator('[data-extension=emoji]').setChecked(isOn);
    await app.locator('.back').click();
  }
  await turn(false);
  await react.waitFor({state:'detached'});
  assert.equal(await at('#chat .reaction').count(),0);
  await turn(true);
  await theirs.waitFor();
  await react.waitFor();
  assert.deepEqual(errors,[]);

  await browser.close();
})().catch(error => {
  console.error(error);
  process.exit(1);
});
