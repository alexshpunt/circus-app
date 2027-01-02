// The tabs of a side panel stand next to each other and below each other, and each pane works on its own.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative} = require('./lib/native.cjs');
const {openView} = require('./lib/panel.cjs');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1600,height:900},reducedMotion:'reduce'}),errors = [];
  page.on('pageerror',error => errors.push(error.message));
  await openNative(page);
  const app = appOf(page),at = selector => app.locator(selector);
  const shot = async name => {if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/tiles-${name}.png`})};
  const tab = name => at('.pane-tab').filter({hasText:name});
  const box = selector => at(selector).boundingBox();
  // The rows of tabs from left to right and from top to bottom. The shown tab has a star, the one in use has two.
  const rows = () => at('#paneTabs:visible,.pane-tabs:visible').evaluateAll(all => all.map(row => {
    const {x,y} = row.getBoundingClientRect();
    return {x,y,text:[...row.children].map(each => each.innerText.trim() + (each.querySelector('[aria-selected=true]') ? each.matches('.current') ? '**' : '*' : '')).join(' ')};
  }).sort((a,b) => Math.abs(a.y - b.y) > 9 ? a.y - b.y : a.x - b.x).map(({text}) => text));
  const drag = async (name,x,y,{drop = true} = {}) => {
    const from = await tab(name).boundingBox();
    await page.mouse.move(from.x + 14,from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(x - 10,y - 10,{steps:4});
    await page.mouse.move(x,y,{steps:3});
    if (drop) await page.mouse.up();
  };
  const side = async (selector,fx,fy) => {
    const {x,y,width,height} = await box(selector);
    return [x + width * fx,y + height * fy];
  };
  await at('#projects').getByTitle(/^Open Backend( · |$)/).click();
  await at('#chat .bubble').first().waitFor();
  for (const name of ['Changes','Files','shell']) await openView(app,name);
  await at('.term-pane:visible').waitFor();
  assert.deepEqual(await rows(),['Changes Files shell**']);

  // The lower side of the panel takes the tab. Esc leaves all as it was.
  await drag('shell',...await side('.panel-tiles',.5,.9),{drop:false});
  await at('.drop-preview:visible').waitFor();
  await page.keyboard.press('Escape');
  await page.mouse.up();
  assert.deepEqual(await rows(),['Changes Files shell**']);
  await drag('shell',...await side('.panel-tiles',.5,.9));
  assert.deepEqual(await rows(),['Changes Files*','shell**']);
  const upper = await box('#docFiles'),lower = await box('.term-pane:visible');
  assert(upper.height > 200 && upper.y + upper.height < lower.y,'Files stands over the terminal');

  // A pane at the side makes the panel wide enough, and the chat stays next to it.
  await at('#divider').press('End');
  // The header sets the least width, see panel-header.cjs.
  const before = (await box('.panel-tiles')).width;
  assert.equal(before,Number(await at('#divider').getAttribute('aria-valuemin')));
  await drag('Files',...await side('#docFiles',.95,.5));
  assert.deepEqual(await rows(),['Changes*','Files**','shell*']);
  assert((await box('.panel-tiles')).width > before);
  assert((await box('#chat')).width >= 360);
  const label = at('#tab-docFiles');
  assert(await label.evaluate(button => button.scrollWidth <= button.clientWidth),'The name of the tab fits next to the buttons');
  await shot('three');

  // A line takes the pointer 5px on each side, whatever lies there.
  const lost = await at('#divider,.panel-tiles .sash').evaluateAll(lines => lines.flatMap(line => {
    const {left,top,width,height} = line.getBoundingClientRect(),upright = height > width;
    const middle = line.id ? left + width/2 : upright ? left + 5.5 : top + 5.5,found = [];
    for (let along = 12; along < (upright ? height : width) - 12; along += 12) for (const off of [-5,0,5]) {
      const hit = upright ? document.elementFromPoint(middle + off,top + along) : document.elementFromPoint(left + along,middle + off);
      if (!hit?.matches('#divider,.sash')) found.push((line.id || line.className) + ' ' + off + ' at ' + along + ': ' + (hit?.id || hit?.className));
    }
    return found;
  }));
  assert.deepEqual(lost,[]);

  // The pane that the user works in gets the keys, the new tabs and the settings.
  // A press on the name of a file would open it, and the middle of the screen can have one.
  await at('.term-pane:visible .term-row').filter({hasText:'On branch'}).click({position:{x:5,y:5}});
  assert.deepEqual(await rows(),['Changes*','Files*','shell**']);
  await page.keyboard.type('ls');
  await page.keyboard.press('Enter');
  await at('.term-pane:visible .term-row').filter({hasText:'package.json'}).first().waitFor();
  await at('.pane-bar').filter({hasText:'shell'}).getByTitle('New tab').click();
  assert.deepEqual(await rows(),['Changes*','Files*','shell New tab**']);
  await at('#docNew .view-row').filter({hasText:'History'}).click();
  assert.deepEqual(await rows(),['Changes*','Files*','shell History**']);
  const history = await box('#activity'),files = await box('#docFiles');
  assert(history.y > files.y + files.height && history.height > 200,'History stands in the lower pane');
  await shot('history');

  // The line between the panes shares the room anew.
  const line = await at('.panel-tiles .sash.column').boundingBox();
  await page.mouse.move(line.x + 50,line.y + line.height / 2);
  await page.mouse.down();
  await page.mouse.move(line.x + 50,line.y - 80,{steps:4});
  await page.mouse.up();
  assert(Math.abs((await box('#activity')).y - history.y + 84) < 8);

  // Over the whole chat each pane has a bar of its own.
  await at('#expandPanel').click();
  assert.deepEqual(await rows(),['Changes*','Files*','shell History**']);
  assert((await box('#docChanges')).x < (await box('#chatHeader')).x + 5);
  await shot('expanded');
  await at('#expandPanel').click();

  // Closed and opened again, the panel has the same panes.
  await page.keyboard.press('Control+j');
  await at('#docFiles').waitFor({state:'hidden'});
  await page.keyboard.press('Control+j');
  await at('#docFiles').waitFor({timeout:5000});
  assert.deepEqual(await rows(),['Changes*','Files*','shell History**']);

  // A message that moves into the panel takes a tab, and the others stay.
  await page.keyboard.press('Control+Shift+P');
  await at('.pop-row').filter({hasText:'Move Draft to Side Panel'}).click();
  assert.deepEqual(await rows(),['Changes*','Files*','shell History Draft**']);
  const draft = await box('#composer');
  assert(draft.y > files.y && draft.y + draft.height < 870,'The draft stands in its pane');
  await shot('draft');
  await page.keyboard.press('Escape');
  assert.deepEqual(await rows(),['Changes*','Files*','shell History**']);

  // The neighbor takes the room of the last tab that goes. A tab goes back between the others.
  await tab('History').locator('.dismiss').click();
  const changes = await tab('Changes').boundingBox();
  await drag('shell',changes.x + 5,changes.y + 15);
  assert.deepEqual(await rows(),['shell** Changes','Files*']);
  await tab('Files').locator('.dismiss').click();
  assert.deepEqual(await rows(),['shell** Changes']);
  assert.equal(await at('.panel-tiles .sash').count(),0);
  assert.equal(Math.round((await box('.panel-tiles')).width),Math.round(before),'The panel gets its width back');

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The tabs of a side panel split it, move, resize and close, and each pane works on its own.');
})().catch(error => {console.error(error);process.exit(1)});
