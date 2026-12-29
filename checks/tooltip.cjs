// Every button names itself soon after the pointer rests on it, and never in two ways at once.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openView} = require('./lib/panel.cjs');

(async () => {
  const browser = await chromium.launch(),page = await browser.newPage({viewport:{width:1600,height:900}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  await page.goto(pathToFileURL('prototype.html').href + '#projects');
  const app = appOf(page),at = selector => app.locator(selector),tip = at('.tooltip:popover-open');
  await at('#projects').getByTitle('Open Backend',{exact:true}).click();
  await openView(app,'Browser');
  await page.keyboard.type('localhost:3000/checkout');
  await page.keyboard.press('Enter');
  await at('.browser input[name=card]').waitFor();

  const arrow = at('.browser [data-tool=arrow]');
  await arrow.hover();
  await tip.waitFor();
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/tooltip.png'});
  assert.equal(await tip.innerText(),'Arrow, start where it points (A)');
  assert.equal(await arrow.getAttribute('title'),'','the tooltip of the system comes too');
  const [box,button] = [await tip.boundingBox(),await arrow.boundingBox()];
  assert.ok(box.y >= button.y + button.height && box.y < button.y + button.height + 12,'the tooltip is not next to its button');

  // The next button answers in the same moment, also one that is disabled. The first one has its title again.
  const forward = at('.browser [data-go=forward]');
  // The page listens before the pointer moves.
  const answer = await forward.evaluateHandle(el => ({text:new Promise(done => el.addEventListener('pointerover',() => queueMicrotask(() =>
    done(el.ownerDocument.querySelector('.tooltip:popover-open')?.textContent)),{once:true}))}));
  await forward.hover({force:true});
  assert.equal(await answer.evaluate(({text}) => text),'Forward (Alt+→)');
  assert.equal(await arrow.getAttribute('title'),'Arrow, start where it points (A)');

  // A press takes it away. It does not come back over what the press opened.
  await arrow.hover();
  await tip.waitFor();
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForTimeout(700);
  assert.equal(await tip.count(),0);
  assert.equal(await arrow.getAttribute('title'),'Stop drawing (Esc)');

  // The buttons around the chats have it too, in the title bar and in the sidebar.
  const outer = page.locator('.shell .tooltip:popover-open');
  async function named(button) {
    const name = await button.getAttribute('title');
    await button.hover();
    await outer.filter({hasText:name}).waitFor();
    assert.equal(await tip.count(),0,'two tooltips show');
    assert.ok(await outer.evaluate(el => {
      const box = el.getBoundingClientRect();
      return box.left >= 0 && box.right <= innerWidth && box.top >= 0 && getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)';
    }),'the tooltip leaves the window or has no style');
  }
  const create = at('.sidebar-head .create button').first();
  await named(at('#maximize'));
  await named(create);

  // A click can draw the rows again under the pointer. No row names itself until the pointer moves, and then the next button does.
  await at('#projects').getByTitle('Open Website',{exact:true}).click();
  await page.waitForTimeout(700);
  assert.equal(await outer.count(),0,'a tooltip shows without a move of the pointer');
  await named(create);
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('Every button names itself next to the pointer, once.');
})().catch(error => {console.error(error);process.exit(1)});
