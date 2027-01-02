// Open the UI kit, use its main controls and check that nothing breaks or sticks out.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {mkdtempSync,writeFileSync,rmSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const {chromium} = require('./lib/browser.cjs');

async function check(browser,url,width) {
  const page = await browser.newPage({viewport:{width,height:900}});
  const errors = [];
  page.on('pageerror',error => errors.push(String(error)));
  await page.goto(url);
  assert.deepEqual(errors,[]);
  assert.ok(await page.locator('.kit-block').count() > 40);

  // A decorative icon must not add text to the label or count next to it.
  const icons = page.locator('#ui-icons .icons svg');
  assert.ok(await icons.count());
  assert.equal((await icons.allTextContents()).find(text => text !== ''),undefined);

  const wide = await page.evaluate(() => [...document.querySelectorAll('.kit-block')]
    .filter(el => el.scrollWidth > el.clientWidth+1).map(el => el.id));
  assert.deepEqual(wide,[],'Blocks wider than the page at '+width);

  // A picture that the browser cannot draw would bring the cursor of the system back without an error.
  const cursors = await page.locator('#cursors i').evaluateAll(all => Promise.all(all.map(async el => {
    const [,address] = getComputedStyle(el).cursor.match(/^url\("(.+)"\) 16 16, [a-z-]+$/) ?? [];
    const picture = Object.assign(new Image(),{src:address ?? ''});
    return picture.decode().then(() => picture.width,() => 0);
  })));
  assert.deepEqual(cursors,[32,32,32,32,32]);

  // A menu that is always open shows its rows.
  for (const id of ['context-menu','menu-rows','app-menu','tab-menu'])
    assert.ok(await page.locator(`#${id} .kit-shown .pop-row`).first().isVisible(),id);

  // The menus of the product work in the kit: the right button on a card and the dropdown of a button.
  const live = page.locator('#menu-live .sidebar-menu.show');
  await page.locator('#menu-live [data-kind=chat]').click({button:'right'});
  assert.equal(await live.locator('.title').innerText(),'Backend');
  await page.keyboard.press('Escape');
  assert.equal(await live.count(),0);
  const dropdown = page.locator('#menu-dropdown .open'),list = page.locator('#menu-dropdown .sort-menu.show');
  await dropdown.click();
  await list.waitFor();
  await dropdown.click();
  assert.equal(await list.count(),0);

  // Real list: open, filter, choose with the keyboard.
  const value = page.locator('#select .settings-pick');
  await value.click();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  assert.equal((await value.innerText()).trim(),'workstation');

  // A second press on the button closes its menu.
  const model = page.locator('#picker-button .demo');
  await model.click();
  await page.locator('body > .pop.show').waitFor();
  await model.click();
  assert.equal(await page.locator('body > .pop.show').count(),0);

  // A list keeps its search, and an unknown word shows the empty state.
  await page.locator('#search-list input').fill('zzz');
  await page.locator('#search-list').getByText('Nothing found').waitFor();

  // The icon of an agent that works performs, the icon of a finished one does not.
  const moving = name => page.locator('#chat-states .topic').filter({hasText:name}).locator('.harness')
    .evaluate(el => el.getAnimations().length);
  const worker = page.locator('#chat-states .topic').filter({hasText:'Working too'});
  await page.evaluate(() => scrollTo(0,0));
  await until(async () => await moving('Working too') === 0,'an icon out of sight stands still');
  await worker.scrollIntoViewIfNeeded();
  await until(async () => await moving('Working too') === 1,'the icon of an agent that works performs');
  assert.equal(await moving('Waits for a message'),0);

  await page.locator('.kit-filter').getByText('Proposals').click();
  assert.equal(await page.locator('.kit-block[data-status=live]:visible').count(),0);
  await page.locator('.kit-filter').getByText('All').click();

  if (process.env.SHOTS) {
    for (const section of await page.locator('.kit-section').all())
      await section.screenshot({path:`${process.env.SHOTS}/kit-${width}-${await section.getAttribute('id')}.png`});
  }
  assert.deepEqual(errors,[]);
  await page.close();
}

/** The browser tells a moment later what is on the screen. */
async function until(isTrue,what) {
  for (let i = 0; i < 60; i++) {
    if (await isTrue()) return;
    await new Promise(done => setTimeout(done,50));
  }
  assert.fail(what);
}

// 40 seconds of all acts, on a clock of the check. One motion has the acts of half a minute, so it is looked at every 60 ms. No act carries an icon away from its place, and in the second line of a
// folded card, close below the name, none turns over.
async function checkActs(browser,url) {
  // Only an icon on the screen performs, so all of them are on it.
  const page = await browser.newPage({viewport:{width:1280,height:5000}});
  await page.clock.install();
  await page.addInitScript(() => {
    window.acts = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function(frames,options) {
      const rest = this.getBoundingClientRect().top,motion = animate.call(this,frames,options);
      if (!this.matches('.harness') || !this.checkVisibility()) return motion;
      let rise = 0,isOver = false;
      for (let at = 0; at < options.duration; at += 60) {
        motion.currentTime = at;
        rise = Math.max(rise,rest - this.getBoundingClientRect().top);
        isOver ||= new DOMMatrix(getComputedStyle(this).transform).d < 0;
      }
      const dot = this.closest('.crew .dot');
      window.acts.push({rise,isOver,line:!!dot,waits:!!dot?.matches('.s-waiting')});
      return motion;
    };
  });
  await page.goto(url);
  // A measurement in the whole kit takes minutes.
  await page.addStyleTag({content:'.kit-block:not(#chat-states,#folded-helpers,#folded-project) {display:none!important}'});
  await until(() => page.evaluate(() => window.acts.some(act => act.waits)),'the icons of the second line are on the screen');
  await page.clock.runFor(40000);
  const acts = await page.evaluate(() => window.acts),line = acts.filter(act => act.line);
  assert.ok(line.length > 8 && line.some(act => act.waits),'the icons of the second line perform');
  assert.ok(acts.some(act => act.isOver),'an icon with room turns over');
  assert.equal(line.filter(act => act.isOver).length,0,'an icon of the second line turns over');
  const highest = list => Math.max(...list.map(act => act.rise));
  assert.ok(highest(line) < 6,'an icon of the second line rises by '+highest(line)+' px');
  assert.ok(highest(acts) < 10,'an icon rises by '+highest(acts)+' px');
  await page.close();
}

async function main() {
  const folder = mkdtempSync(join(tmpdir(),'ui-kit-'));
  const file = join(folder,'ui-kit.html');
  const {buildKit} = await import(pathToFileURL('kit/build.mjs').href);
  writeFileSync(file,buildKit());
  const browser = await chromium.launch();
  try {
    for (const width of [1280,360]) await check(browser,pathToFileURL(file).href,width);
    await checkActs(browser,pathToFileURL(file).href);
    console.log('The UI kit opens, and its controls work in wide and narrow windows.');
  } finally {
    await browser.close();
    rmSync(folder,{recursive:true});
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
