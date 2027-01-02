// The side panel is never narrower than the buttons of its header and a whole tab with its cross. The button of an update lies
// over the same header and takes room of it.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative} = require('./lib/native.cjs');
const {openView} = require('./lib/panel.cjs');
const SMALL = 400; // px, what Usage needs without its header

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({viewport:{width:1800,height:900}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.stack));
  await openNative(page);
  const app = appOf(page),at = selector => app.locator(selector),grip = at('#divider'),tabs = at('#paneTabs .pane-tab');
  const shot = name => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/panel-header-${name}.png`});
  const tellUpdate = async ready => {
    await page.evaluate(ready => fromApp({type:'update',version:'0.1.7',commit:'aaaaaaaaaaaa',checkedAt:'2026-12-26T09:00:00Z',work:null,ready,error:null}),ready);
    await page.locator('#updateButton').waitFor({state:ready ? 'visible' : 'hidden'});
  };
  // The page sees another size some frames later.
  const settled = () => at('#main').evaluate(async () => {for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)});
  const size = async () => {
    await settled();
    return Number(await grip.getAttribute('aria-valuenow'));
  };
  const drag = async by => {
    const {x,width,y,height} = await grip.boundingBox(),from = x + width/2;
    await page.mouse.move(from,y + height/2);
    await page.mouse.down();
    await page.mouse.move(from + by,y + height/2,{steps:4});
    await page.mouse.up();
  };
  const closeTab = name => tabs.filter({hasText:name}).locator('.dismiss').click();
  // The buttons that lie under something, and the cross of the chosen tab when a button or a fade is over it.
  const covered = async () => {
    await settled();
    const update = await page.locator('#updateButton').boundingBox();
    return at('#panelHeader').evaluate((header,end) => {
      const row = header.querySelector('#paneTabs'),{left,right} = row.getBoundingClientRect(),css = getComputedStyle(row);
      const fade = side => parseFloat(css.getPropertyValue('--more-' + side)) || 0;
      const limit = end - window.frameElement.getBoundingClientRect().left;
      const isFree = button => {
        const own = button.getBoundingClientRect();
        return own.right <= limit + .5 && button.contains(document.elementFromPoint((own.left + own.right)/2,(own.top + own.bottom)/2));
      };
      const cross = row.querySelector('[aria-selected=true] ~ .dismiss'),box = cross.getBoundingClientRect();
      const isCut = box.left < left + fade('before') - .5 || box.right > right - fade('after') + .5;
      return [...[...header.querySelectorAll(':scope > button')].filter(button => button.checkVisibility() && !isFree(button)).map(({id}) => id),
        ...isCut || !isFree(cross) ? ['the cross of ' + cross.parentElement.innerText.trim()] : []];
    },update?.x ?? Infinity);
  };

  await page.locator('#projects').getByTitle(/^Open Backend( · |$)/).click();
  await at('#chat .turn').first().waitFor();
  await at('#contextChip').click();
  assert.equal(await size(),SMALL,'without an update the header has room enough');
  assert.deepEqual(await covered(),[]);
  await tellUpdate({version:'0.1.8',commit:'bbbbbbbbbbbb'});
  assert.deepEqual(await covered(),[],'next to an update');
  await shot('update');
  const least = await size();
  assert.ok(least > SMALL && least < SMALL + 60,`the panel takes ${least}px, and not more than it needs`);

  // The mouse and the keys stop there too.
  await drag(300);
  assert.equal(await size(),least);
  await grip.press('End');
  await grip.press('ArrowRight');
  assert.equal(await size(),least);
  assert.equal(Number(await grip.getAttribute('aria-valuemin')),least);

  // In a smaller window the chat gives the room, until the panel takes its place.
  const places = [];
  for (const width of [1280,1100,1040,1000,960]) {
    await page.setViewportSize({width,height:900});
    await settled();
    places.push(await at('#main.compact-pane').count() ? 'over' : 'beside');
    assert.deepEqual(await covered(),[],`in a window of ${width}px`);
    await shot(`update-${width}`);
  }
  console.log('The panel stands',places.join(', '));
  await page.setViewportSize({width:1800,height:900});

  // Several tabs scroll, and each one is whole when it is chosen.
  for (const name of ['Files','Changes','History']) await openView(app,name);
  for (const name of ['Usage','Files','Changes','History','Changes','Files']) {
    await openView(app,name);
    assert.deepEqual(await covered(),[],`${name} among several tabs`);
  }
  await openView(app,'Changes');
  await shot('update-tabs');
  for (const name of ['Files','Changes','History']) await closeTab(name);
  assert.equal(await size(),least);

  // A double click gives Usage its own width again, and the panel keeps nothing of the update.
  await grip.dblclick();
  await tellUpdate(null);
  assert.equal(await size(),SMALL);
  await drag(300);
  assert.ok(await size() < least,'the update left no room behind');
  assert.deepEqual(await covered(),[],'in the smallest panel');
  await shot('smallest');

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The side panel has room for all buttons of its header and a whole tab, also next to an update.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
