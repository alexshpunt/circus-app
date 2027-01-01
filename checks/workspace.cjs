// Spaces: every chat has its own, or shares the space of its group. Drag, tabs, splits, focus and live reload.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {chooseIn} = require('./lib/projects.cjs');
const {openLook} = require('./lib/app.cjs');
const {openNative,reloadNative} = require('./lib/native.cjs');

async function run(browser, native) {
  const page = await browser.newPage({viewport:{width:1600,height:900}});
  const errors = [];
  page.on('pageerror',error => errors.push(error.stack));
  const shot = name => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/workspace-${name}.png`});
  if (native) await openNative(page);
  else await page.goto(pathToFileURL('prototype.html').href+'#projects');
  const row = name => page.locator('#projects #tree .row.topic').filter({has:page.getByText(name,{exact:true})});
  const tab = name => page.locator('.chat-tab').filter({has:page.getByText(name,{exact:true})});
  const names = () => page.locator('.chat-strip:visible').evaluateAll(strips =>
    strips.map(strip => [...strip.querySelectorAll('bdi')].map(label => label.textContent)));
  const frames = () => page.locator('iframe:visible').evaluateAll(all => all.map(frame => {
    const {x,y,width,height} = frame.getBoundingClientRect();
    return {x:Math.round(x),y:Math.round(y),width:Math.round(width),height:Math.round(height)};
  }).sort((a,b) => a.x-b.x || a.y-b.y));
  const until = async (read,wanted) => {
    let seen;
    for (let left = 40; left; left--) {
      seen = await read();
      if (JSON.stringify(seen) === JSON.stringify(wanted)) return;
      await page.waitForTimeout(50);
    }
    assert.deepEqual(seen,wanted);
  };
  await page.locator('#projects').waitFor();
  const chats = await page.locator('#projects #tree .row.topic:has(.harness):not(#clowns *) .name').allTextContents();
  const drop = async (from,x,y) => {
    await carry(page,from,x,y);
    await page.mouse.up();
  };
  return {page,errors,shot,row,tab,names,frames,until,chats,drop};
}
// Hold the card at a point of the workspace, given in shares of its size.
async function carry(page, from, fx, fy) {
  // The tree can draw its rows anew while a chat loads.
  let start = await from.boundingBox();
  while (!start) start = await from.boundingBox();
  const area = await page.locator('.panes').boundingBox();
  await page.mouse.move(start.x+start.width/3,start.y+start.height/2);
  await page.mouse.down();
  await page.mouse.move(start.x+start.width/3+8,start.y+start.height/2+4);
  await page.mouse.move(area.x+area.width*fx,area.y+area.height*fy,{steps:4});
}

async function group(browser) {
  const {page,errors,shot,row,tab,names,frames,until,chats,drop} = await run(browser);
  const [,website,backend,notes,research] = chats;
  const cards = kind => page.locator('#projects .row.'+kind+' .name').allTextContents();
  // Alone in its space, a chat has its name in the header and nothing to close.
  await row(website).locator('.primary').click();
  await until(names,[[website]]);
  assert.equal(await page.locator('.dismiss:visible').count(),0);
  // A click on another chat opens another space.
  await row(backend).locator('.primary').click();
  await until(names,[[backend]]);

  // A side splits, the middle adds a tab. Escape and a place outside change nothing.
  await carry(page,row(website).locator('.name'),.95,.5);
  assert.equal(await page.locator('.drop-preview').isVisible(),true);
  await shot('drag');
  await page.keyboard.press('Escape');
  await page.mouse.up();
  assert.equal(await page.locator(':is(.drop-preview,.drag-ghost):visible').count(),0);
  await until(names,[[backend]]);
  await drop(row(website).locator('.name'),.95,.5);
  await until(names,[[backend],[website]]);
  await until(async () => (await frames()).length,2);
  const [left,right] = await frames();
  assert.ok(Math.abs(left.width-right.width) < 3,'Two halves');
  await drop(row(notes).locator('.name'),.8,.95);
  await until(names,[[backend],[website],[notes]]);
  await drop(row(research).locator('.name'),.25,.5);
  await until(names,[[backend,research],[website],[notes]]);
  await until(() => cards('current'),[research]);
  await until(() => cards('beside'),[website,backend,notes]);
  await shot('group');

  // A press in a chat makes it the one in use, and the focus stays in the pressed field.
  const field = name => page.frameLocator(`iframe[title^="${name}"]`).locator('#input');
  await field(notes).click();
  await until(() => cards('current'),[notes]);
  assert.equal(await field(notes).evaluate(input => input === document.activeElement && document.hasFocus()),true);
  await page.keyboard.type('Draft of the notes');

  // A click on any member opens the whole group. Another chat has a space of its own.
  await row('Budget').locator('.primary').click();
  await until(names,[['Budget']]);
  await row(website).locator('.primary').click();
  await until(names,[[backend,research],[website],[notes]]);
  await until(() => cards('current'),[website]);
  assert.equal(await field(notes).inputValue(),'Draft of the notes');

  // The menu of the tab opens the name, the icon and the color. A press anywhere else closes them, also on the tab.
  const look = page.frameLocator(`iframe[title^="${website}"]`).locator('#chatLook');
  await openLook(page);
  await look.waitFor();
  await shot('look');
  await tab(website).locator('[role=tab]').click();
  await look.waitFor({state:'hidden'});
  await tab(website).locator('[role=tab]').click();
  assert.ok(await look.isHidden(),'a press on the tab in use opens nothing');
  await openLook(page);
  await look.waitFor();
  await tab(research).locator('[role=tab]').click();
  await look.waitFor({state:'hidden'});
  await until(() => cards('current'),[research]);

  // A tab moves inside its row, to another row and to a side.
  await drop(tab(research),.01,.02);
  await until(names,[[research,backend],[website],[notes]]);
  await drop(tab(research),.75,.02);
  await until(names,[[backend],[website,research],[notes]]);
  await drop(tab(research),.02,.5);
  await until(async () => (await frames()).length,4);
  assert.deepEqual((await names()).flat().sort(),[research,backend,website,notes].sort());
  await shot('four');

  // Our own cursors, and not the white ones of the system.
  const cursor = line => line.evaluate(el => getComputedStyle(el).cursor.replace(/^url\(.*\) 16 16/,'drawn'));
  assert.equal(await cursor(page.locator('.sash.row').nth(1)),'drawn, col-resize');
  assert.equal(await cursor(page.locator('#sidebarEdge')),'drawn, col-resize');
  assert.equal(await cursor(page.locator('.finder input[type=text]')),'drawn, text');
  assert.equal(await cursor(page.frameLocator('iframe:visible').first().locator('#chat .reply p').first()),'drawn, text');

  // The line between two panes: a drag, a key and a double click.
  const sash = page.locator('.sash.row').nth(1),grip = await sash.boundingBox(),before = await frames();
  await page.mouse.move(grip.x+2,grip.y+200);
  await page.mouse.down();
  await page.mouse.move(grip.x+42,grip.y+200,{steps:3});
  await page.mouse.up();
  assert.ok((await frames())[1].width > before[1].width+30,'The second pane grows');
  await sash.dblclick({position:{x:3,y:300}});
  const rows = (await frames()).map(({width}) => width);
  assert.ok(Math.max(...rows)-Math.min(...rows) < 3,'Equal sizes');

  // The tab closes, the agent works on in a space of its own.
  await tab(research).locator('.dismiss').click();
  await until(async () => (await names()).flat().includes(research),false);
  await row(research).locator('.primary').click();
  await until(names,[[research]]);

  // The hidden sidebar leaves room for its button, and the window buttons lie over the last pane only.
  await row(website).locator('.primary').click();
  await page.locator('#sidebarToggle').click();
  await until(async () => (await frames())[0].x,0);
  const button = await page.locator('.shell > #titlebar #sidebarToggle').boundingBox();
  const first = await page.locator('.chat-tab').first().boundingBox();
  assert.ok(first.x >= button.x+button.width-2,'The first tab starts after the button');
  await shot('hidden-sidebar');
  await page.keyboard.press('Control+Alt+KeyB');
  await page.locator('#projects').waitFor();

  // The side panel of a narrow chat takes the place of the chat. The row of tabs stays above it.
  const chat = page.frameLocator(`iframe[title^="${backend}"]`);
  await drop(row(research).locator('.name'),.02,.5);
  await until(async () => (await names()).flat().length,4);
  const place = () => chat.locator('#actToggle').boundingBox(),pressed = await place();
  await chat.locator('#actToggle').click();
  await chat.locator('#docNew').waitFor();
  assert.deepEqual(await place(),pressed,'The button of the panel stays under the pointer');
  assert.ok(await tab(backend).isVisible());
  await shot('narrow-panel');
  await chat.locator('#actToggle').click();
  await chat.locator('#docNew').waitFor({state:'hidden'});
  assert.deepEqual(await place(),pressed);
  await tab(research).locator('.dismiss').click();

  // In a group the panel spreads over its own chat only, and the row of tabs stays.
  await page.locator('#sidebarToggle').click();
  await chat.locator('#actToggle').click();
  const wide = await frames(),spread = chat.locator('#expandPanel'),under = await spread.boundingBox();
  await spread.click();
  await shot('expanded-panel');
  assert.deepEqual([await frames(),await spread.boundingBox()],[wide,under]);
  assert.ok(await chat.locator('#chat').isHidden() && await tab(backend).isVisible());
  const strip = await tab(backend).locator('xpath=..').boundingBox(),beside = await chat.locator('#paneTabs [role=tab]').first().boundingBox();
  assert.ok(beside.x >= strip.x+strip.width && beside.x-strip.x-strip.width < 24,'The side panel starts next to the tabs of the chats');
  await spread.click();
  await chat.locator('#closePane').click();
  await page.keyboard.press('Control+Alt+KeyB');
  await page.locator('#projects').waitFor();

  // In a window that does not fill the screen the chats and the places for a drop stay inside it.
  await page.locator('#maximize').click();
  const window = await page.locator('.window').boundingBox();
  await until(async () => (await frames()).every(({x,y,width,height}) => x >= window.x && y >= window.y-1
    && x+width <= window.x+window.width+1 && y+height <= window.y+window.height+1),true);
  await drop(row(research).locator('.name'),.95,.2);
  await until(async () => (await names()).flat().includes(research),true);
  await shot('restored');
  // A short row scrolls to the shown tab.
  const [inRow,edges] = await tab(research).evaluate(node => [node,node.parentElement].map(el => {
    const {left,right} = el.getBoundingClientRect();
    return {left,right};
  }));
  assert.ok(inRow.left >= edges.left-1 && inRow.right <= edges.right+1,'The shown tab is in view');
  await tab(research).locator('.dismiss').click();
  await page.locator('#maximize').click();

  // Archive takes the chat out of its group. Website has no work in progress, so nothing asks first. A group of one is not a group.
  await chooseIn(row(website),'Archive');
  await until(async () => (await names()).flat().includes(website),false);
  await tab(notes).locator('.dismiss').click();
  await until(names,[[backend]]);
  assert.equal(await page.locator('.dismiss:visible').count(),0);
  assert.deepEqual(await cards('beside'),[]);
  assert.deepEqual(errors,[]);
}

// The groups, their tabs and their sizes come back after a restart.
async function restart(browser) {
  const {page,errors,row,tab,names,frames,until,chats,drop} = await run(browser,true);
  const [,website,backend,notes] = chats;
  await row(website).locator('.primary').click();
  await until(names,[[website]]);
  await drop(row(backend).locator('.name'),.95,.5);
  await until(names,[[website],[backend]]);
  await drop(row(notes).locator('.name'),.25,.5);
  await until(names,[[website,notes],[backend]]);
  await page.locator('.sash.row').press('ArrowRight');
  const before = await frames();
  assert.ok(before[0].width > before[1].width,'The first pane is wider');
  await reloadNative(page);
  await until(names,[[website,notes],[backend]]);
  await until(frames,before);
  assert.equal(await tab(notes).evaluate(node => node.matches('.current')),true);
  assert.deepEqual(errors,[]);
}

async function main() {
  const browser = await chromium.launch();
  try {
    await group(browser);
    await restart(browser);
    console.log('Chats split, join and leave a space, and the groups come back after a restart.');
  } finally {
    await browser.close();
  }
}
main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
