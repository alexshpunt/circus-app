// The comment popup is a small window: move it, resize it, paste pictures into it. The same over the chat and in Review.
//   SHOTS=/tmp/shots node checks/comment-window.cjs
const {chromium} = require('./lib/browser.cjs');
const {pathToFileURL} = require('node:url');
const assert = require('node:assert/strict');

// A blue picture of 80 by 60, from the clipboard or dropped.
const give = (field,type = 'paste') => field.evaluate(async (el,type) => {
  const canvas = new OffscreenCanvas(80,60),draw = canvas.getContext('2d');
  draw.fillStyle = '#4a6fe3';
  draw.fillRect(0,0,80,60);
  const data = new DataTransfer();
  data.items.add(new File([await canvas.convertToBlob()],'screen.png',{type:'image/png'}));
  const init = {bubbles:true,cancelable:true};
  el.dispatchEvent(type === 'paste' ? new ClipboardEvent(type,{...init,clipboardData:data}) : new DragEvent(type,{...init,dataTransfer:data}));
},type);

// Size, corners and layout of a tile and its cross.
const tile = shelf => shelf.locator('.thumbnail').first().evaluate(el => [el.firstChild,el.firstChild.firstChild,el.lastChild,el.lastChild.firstChild].map(node => {
  const style = getComputedStyle(node),box = node.getBoundingClientRect(),from = el.getBoundingClientRect();
  return [box.x-from.x,box.y-from.y,box.width,box.height].map(Math.round).join(' ')+' '+style.borderRadius+' '+style.border+' '+style.backgroundColor;
}));

async function selectWord(page,block) {
  await block.scrollIntoViewIfNeeded();
  const box = await block.boundingBox();
  await page.mouse.dblclick(box.x+20,box.y+12);
}

async function drag(page,from,x,y) {
  await page.mouse.move(from.x,from.y);
  await page.mouse.down();
  await page.mouse.move(from.x+x,from.y+y,{steps:8});
  await page.mouse.up();
}

/** Waits until the block kept its place for half a second. */
async function standStill(block) {
  await block.evaluate(el => new Promise(resolve => {
    let last,since;
    (function look() {
      const {y} = el.getBoundingClientRect(),now = performance.now();
      if (y !== last) [last,since] = [y,now];
      if (now - since > 500) resolve(); else requestAnimationFrame(look);
    })();
  }));
}

const near = (value,expected,text) => assert.ok(Math.abs(value-expected) < 2,`${text}: ${value}, expected ${expected}`);

/** The popup follows its words, so it moves until the chat has scrolled to its end. */
async function standsStill(page,box) {
  for (let last = await box(),same = 0,tries = 0; same < 3 && tries < 50; tries++) {
    await page.waitForTimeout(100);
    const now = await box();
    same = now.x === last.x && now.y === last.y ? same + 1 : 0;
    last = now;
  }
}

async function checkWindow(page,popup,composer,name) {
  const field = popup.locator('textarea'),box = () => popup.boundingBox();
  await standsStill(page,box);
  await field.fill('Compare with this');

  // The empty place between the reactions and the close button moves the popup.
  let was = await box();
  const close = await popup.locator('[data-act=close]').boundingBox();
  // The popup of the chat opens at the left edge of the chat, so it has room on the right only.
  const down = was.y < 300 ? 60 : -60,side = name === 'chat' ? 30 : -30;
  await drag(page,{x:close.x-12,y:close.y+14},side,down);
  let now = await box();
  near(now.x,was.x+side,name+' moves sideways');
  near(now.y,was.y+down,name+' moves up or down');
  assert.ok(await field.evaluate(el => el === document.activeElement),'The caret stays in the field');
  await field.fill('Compare with this\nand this\nand this\nand this');
  near((await box()).y,now.y,name+' keeps its place while the text grows');

  // The corner sets the size. The opposite corner stays.
  await field.fill('Compare with this');
  was = await box();
  await drag(page,{x:was.x+was.width-4,y:was.y+was.height-4},50,40);
  now = await box();
  near(now.width,was.width+50,name+' width');
  near(now.height,was.height+40,name+' height');
  near(now.x,was.x,name+' left edge');

  // The sides and the bottom resize it too, and the opposite side stays.
  for (const [edge,x,y] of [['left',-20,0],['left',20,0],['right',-20,0],['right',20,0],['bottom',0,-20],['bottom',0,20]]) {
    was = await box();
    const from = {
      left:{x:was.x+3,y:was.y+60},right:{x:was.x+was.width-3,y:was.y+60},bottom:{x:was.x+was.width/2,y:was.y+was.height-3}
    }[edge];
    await drag(page,from,x,y);
    now = await box();
    near(now.width,was.width+(edge === 'left' ? -x : x),`${name} width by the ${edge} edge`);
    near(now.height,was.height+y,`${name} height by the ${edge} edge`);
    near(now.x,was.x+(edge === 'left' ? x : 0),`${name} left edge by the ${edge} edge`);
  }

  // The shelf is the one of the composer: the same tile, cross and preview.
  await give(field);
  const pictures = popup.locator('.thumbnail');
  await pictures.first().waitFor();
  await give(field,'drop');
  await pictures.nth(1).waitFor();
  await give(field);
  await pictures.nth(2).waitFor();
  assert.equal(await composer.locator('.thumbnail').count(),1,'The composer does not take the files of a comment');
  assert.deepEqual(await tile(popup),await tile(composer));
  await pictures.last().locator('.open-image').click();
  const viewer = popup.page().frameLocator('iframe:visible').locator('#imageViewer');
  await viewer.locator('img').click();
  await page.keyboard.press('Escape');
  await viewer.waitFor({state:'hidden'});
  assert.equal(await field.inputValue(),'Compare with this','The comment stays open after a preview');
  for (const left of [2,1]) {
    await pictures.last().hover();
    await pictures.last().locator('.remove-image').click();
    assert.equal(await pictures.count(),left);
  }
  assert.equal(await pictures.count(),1);
  assert.equal(await field.inputValue(),'Compare with this');
  if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/comment-window-${name}.png`});
  return now.width;
}

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport:{width:1370,height:800}});
    const errors = [];
    page.on('pageerror',error => errors.push(error.message));
    page.setDefaultTimeout(5000);
    const at = selector => page.frameLocator('iframe:visible').locator(selector);
    const sent = at('.u-wrap .bubble');

    await page.goto(pathToFileURL('prototype.html').href+'#review');
    await at('#docFiles').waitFor();
    const composer = at('.draft-shell');
    await give(at('#input'));
    await composer.locator('.thumbnail').waitFor();
    const thread = at('.review-thread');
    await selectWord(page,at('.review-page:visible :is(h1,h2,h3)').first());
    await thread.waitFor();
    await thread.locator('[data-act=comment]').click();
    const width = await checkWindow(page,thread,composer,'review');
    await thread.locator('[data-act=send]').click();
    await sent.last().locator('img').waitFor();
    assert.match(await sent.last().textContent(),/Compare with this/);
    // The answer of the agent makes the chat scroll, and the popup below follows the words. So the answer comes to its end first.
    await at('#send[aria-label^=Stop]').waitFor({state:'detached'});
    // A row about the memory comes before the words, so a first part of the answer is no sign of its end.
    await at('.turn').last().locator('[data-fork]').first().waitFor({state:'attached'});
    await standStill(at('.reply .response p').first());

    // The size stays for the next comment, over the chat too. A double click on the corner resets it.
    const reply = at('.reply .response p').first();
    await selectWord(page,reply);
    const popup = at('.feedback-popup:not(.review-thread)');
    await popup.waitFor();
    await popup.locator('[data-act=comment]').click();
    near((await popup.boundingBox()).width,width,'The size stays');
    // Comment again goes back to the small menu and keeps the text.
    await popup.locator('textarea').fill('Not lost');
    await popup.locator('[data-act=comment]').click();
    assert.equal(await popup.locator('textarea').count(),0);
    await popup.locator('[data-act=comment]').click();
    assert.equal(await popup.locator('textarea').inputValue(),'Not lost');
    await popup.locator('.popup-grip').dblclick();
    near((await popup.boundingBox()).width,330,'The size resets');
    await checkWindow(page,popup,composer,'chat');
    await popup.locator('[data-act=save]').click();
    await at('[data-click=toggle]').click();
    assert.match(await at('.jump-note').last().textContent(),/Compare with this · 1 attachment/);
    assert.deepEqual(errors,[]);
    console.log('The comment popup moves, resizes and takes pictures, over the chat and in Review.');
  } finally {await browser.close();}
})().catch(error => {console.error(error); process.exitCode = 1;});
