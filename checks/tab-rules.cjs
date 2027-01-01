// The same rules for every row of tabs, as in browsers and VS Code: the chats of the window and the side panel.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative} = require('./lib/native.cjs');
const {openView} = require('./lib/panel.cjs');

async function open(browser) {
  const page = await browser.newPage({viewport:{width:1600,height:900}}),errors = [];
  page.on('pageerror',error => errors.push(error.stack));
  // The engine of a terminal comes late, so the first keys are there before it.
  await page.addInitScript(() => {
    const {instantiate} = WebAssembly;
    WebAssembly.instantiate = async (...parts) => {
      await new Promise(resolve => setTimeout(resolve,400));
      return instantiate(...parts);
    };
  });
  await openNative(page);
  const until = async (read,wanted,message) => {
    let seen;
    for (let left = 40; left; left--) {
      seen = await read();
      if (JSON.stringify(seen) === JSON.stringify(wanted)) return;
      await page.waitForTimeout(50);
    }
    assert.deepEqual(seen,wanted,message);
  };
  const shot = async name => {if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/tab-rules-${name}.png`})};
  return {page,errors,until,shot,app:appOf(page)};
}
const press = async (page,...keys) => {for (const key of keys) await page.keyboard.press(key)};

// A name is whole while its row has room, and the window keeps the room for the buttons.
async function longName(browser) {
  const {page,errors,until,shot,app} = await open(browser),title = app.locator('#paneTitle'),name = 'Epic: Circus shows everything that an agent sends to it';
  await app.locator('#projects').getByTitle(/^Open Backend( · |$)/).click();
  await title.filter({hasText:'Backend'}).waitFor();
  await page.locator('.shell .chat-tab.current [role=tab]').press('F2');
  await page.keyboard.type(name);
  await page.keyboard.press('Enter');
  const isCut = () => title.locator('bdi').evaluate(label => label.scrollWidth > label.clientWidth);
  await title.filter({hasText:name}).waitFor();
  await until(isCut,false,'the name is cut in a wide window');
  await shot('long-name');
  await page.setViewportSize({width:480,height:900});
  await until(isCut,true,'the name is whole in a narrow window');
  const [end,button] = [await title.boundingBox(),await app.locator('#findChat').boundingBox()];
  assert.ok(end.x + end.width <= button.x,'the name lies over the buttons');
  await shot('long-name-narrow');
  assert.deepEqual(errors,[]);
  await page.close();
}

async function panel(browser) {
  const {page,errors,until,shot,app} = await open(browser);
  const at = selector => app.locator(selector),tab = name => at('.pane-tab').filter({hasText:name});
  // The tab in use has a star. A number after Terminals counts those that run.
  const tabs = () => at('.pane-tab').evaluateAll(all => all.map(one => one.innerText.trim().replace(/^Terminals \d+$/,'Terminals') + (one.querySelector('[aria-selected=true]') ? '*' : '')));
  const menu = name => at('.tab-menu').getByRole('menuitem',{name});
  await at('#projects').getByTitle(/^Open Backend( · |$)/).click();
  await at('#chat .bubble').first().waitFor();
  await page.keyboard.press('Control+j');
  await at('.view-row').filter({hasText:'23 files'}).click();
  for (const name of ['Changes','Terminals','History']) await openView(app,name);
  await until(tabs,['Files','Changes','Terminals','History*']);

  // The keys follow the user into the panel. They go around, and a digit goes to a place.
  await press(page,'Control+Tab');
  await until(tabs,['Files*','Changes','Terminals','History']);
  await press(page,'Control+Shift+Tab','Control+PageUp','Control+PageDown','Control+2');
  await until(tabs,['Files','Changes*','Terminals','History']);
  await press(page,'Control+9');
  await until(tabs,['Files','Changes','Terminals','History*']);
  await press(page,'Control+Shift+PageUp','Control+Shift+PageUp');
  await until(tabs,['Files','History*','Changes','Terminals'],'The tab moves');
  await press(page,'Control+Shift+PageDown','Control+Shift+PageDown','Control+Shift+PageDown');
  await until(tabs,['Files','Changes','Terminals','History*'],'It stops at the end');

  // The middle button closes any tab without a look at it. The closed tab comes back to its place.
  await tab('Changes').click({button:'middle'});
  await until(tabs,['Files','Terminals','History*']);
  await tab('History').click({button:'middle'});
  await until(tabs,['Files','Terminals*']);
  await press(page,'Control+Shift+T');
  await until(tabs,['Files','Terminals','History*']);
  await press(page,'Control+Shift+T');
  await until(tabs,['Files','Changes*','Terminals','History']);

  // A closed terminal runs on, and comes back with its text. Its engine loads after the press, and keeps the keys from before.
  await tab('Terminal').locator('[role=tab]').click();
  await at('.term-names').getByRole('tab',{name:'shell'}).click();
  await press(page,'p','w','d','Enter');
  const printed = () => at('.term-pane:visible .term-row').filter({hasText:'/work/shop'}).first().waitFor();
  await printed();
  await press(page,'Control+w');
  await until(tabs,['Files','Changes*','History']);
  // The panel lets its screens go within a second. The tab must fill itself again after that.
  await page.waitForTimeout(1300);
  // Keys work in another keyboard layout too.
  await at('body').evaluate(() => document.activeElement.dispatchEvent(new KeyboardEvent('keydown',
    {key:'Е',code:'KeyT',ctrlKey:true,shiftKey:true,bubbles:true,cancelable:true})));
  await until(tabs,['Files','Changes','Terminals*','History']);
  await printed();
  await press(page,'Control+t');
  await until(tabs,['Files','Changes','Terminals','History','New tab*']);
  await press(page,'Control+F4');

  // The menu opens at the pointer. The kept tab comes to the front before the shown one goes.
  await tab('Changes').click({button:'right'});
  const box = await at('.tab-menu').boundingBox(),place = await tab('Changes').boundingBox();
  assert.ok(Math.abs(box.x - place.x - place.width / 2) < 2 && Math.abs(box.y - place.y - place.height / 2) < 2,'At the pointer');
  await shot('panel-menu');
  await page.keyboard.press('Escape');
  assert.ok(await at('.tab-menu').isHidden());
  await tab('Changes').click({button:'right'});
  await menu('Close to the Right').click();
  await until(tabs,['Files','Changes*']);
  await tab('Files').click({button:'right'});
  assert.ok(await menu('Close to the Right').isEnabled());
  await menu('Close Others').click();
  await until(tabs,['Files*']);
  await tab('Files').click({button:'right'});
  assert.ok(await menu('Close Others').isDisabled() && await menu('Close to the Right').isDisabled());
  await page.keyboard.press('Escape');

  // A press in the chat takes the keys away from the panel, and a chat alone in its space stays.
  await at('#chat').click({position:{x:5,y:300}});
  await press(page,'Control+w');
  await until(tabs,['Files*']);
  assert.ok(await at('#chat .bubble').first().isVisible());
  // The last tab closes the panel. It comes back with its panel.
  await tab('Files').locator('[role=tab]').click();
  await press(page,'Control+w');
  await until(() => at('#panelHeader').isHidden(),true);
  await press(page,'Control+Shift+T');
  await until(tabs,['Files*']);
  // The settings hide the tabs, so the keys do nothing.
  await press(page,'Control+,','Control+w','Control+Shift+T','Escape');
  await until(tabs,['Files*']);
  assert.deepEqual(errors,[]);
  await page.close();
}

async function chats(browser) {
  const {page,errors,until,shot} = await open(browser);
  const strips = () => page.locator('.chat-strip:visible').evaluateAll(all => all.map(strip =>
    [...strip.querySelectorAll('.chat-tab')].map(tab => tab.querySelector('bdi').textContent + (tab.matches('.current') ? '*' : ''))));
  const tab = name => page.locator('.chat-tab').filter({has:page.getByText(name,{exact:true})});
  await page.locator('#projects').getByTitle(/^Open Backend( · |$)/).click();
  await until(strips,[['Backend*']]);
  // A new tab is an empty chat next to the others. The text can come before the chat is there.
  await press(page,'Control+t');
  await page.keyboard.type('draft');
  await until(strips,[['Backend','New chat*']]);
  await until(() => appOf(page).locator('#input').inputValue(),'draft');
  await press(page,'Control+Tab');
  await until(strips,[['Backend*','New chat']]);
  await press(page,'Control+Shift+PageDown');
  await until(strips,[['New chat','Backend*']]);
  await press(page,'Control+1');
  await until(strips,[['New chat*','Backend']]);
  await shot('chats');
  await tab('New chat').click({button:'middle'});
  await until(strips,[['Backend*']]);
  await press(page,'Control+w');
  await until(strips,[['Backend*']],'A chat alone stays');
  await press(page,'Control+Shift+T');
  await until(strips,[['New chat*','Backend']],'Back at its place');
  await tab('Backend').click({button:'right'});
  await shot('chats-menu');
  await page.locator('.tab-menu:visible').getByRole('menuitem',{name:'Close Others'}).click();
  await until(strips,[['Backend*']]);
  // From another space the closed chat goes back to the chats that it was with.
  await page.locator('#projects .row.topic:not(.current) .primary').first().click();
  await until(async () => (await strips()).flat().includes('Backend*'),false);
  await press(page,'Control+Shift+T');
  await until(strips,[['New chat*','Backend']]);
  // The keys also work while the sidebar has the focus.
  await page.locator('#projects .row.current .primary').focus();
  await press(page,'Control+w');
  await until(strips,[['Backend*']]);
  assert.deepEqual(errors,[]);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  await longName(browser);
  await panel(browser);
  await chats(browser);
  await browser.close();
  console.log('Tab rules: middle button, keys, menu and reopening are the same for chats and the side panel');
})().catch(error => {console.error(error);process.exit(1)});
