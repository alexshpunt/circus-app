// The button to the left of the microphone: emoji for the text, GIFs for the message, and the key and the switches in Settings.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const createHc = require('./lib/hc.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const {reload} = require('./lib/native.cjs');
const FOLDER = '/home/ada/shop',KEY = 'good-key';
const GIF = Buffer.from(/base64,([^']+)/.exec(readFileSync(require.resolve('../src/built-in/emoji/samples.js'),'utf8'))[1],'base64');

// The addresses that the Windows app opens for its page. It answers all others with 403, and so does this check.
const OPEN = readFileSync(require.resolve('../windows/WebServices.cs'),'utf8').match(/"https:[^"]+"/g).map(address => JSON.parse(address));
const isOpen = request => request.method() === 'GET' && OPEN.some(address => request.url().startsWith(address));

/**
 * Plays the service. The search runs in the real commands of circus, and the page loads only the GIFs. asked has the words of
 * each search, keys has the keys of Circus Core, and state.fails breaks the network.
 */
async function playKlipy(page) {
  const asked = [],state = {fails:false};
  const media = {gif:{url:'https://static.klipy.com/one.gif',width:150,height:120,size:GIF.length}};
  const named = title => ({slug:title.replace(/ /g,'-'),title,file:{md:media,sm:media,xs:media}});
  await page.route('https://static.klipy.com/**',route => isOpen(route.request())
    ? route.fulfill({body:GIF,contentType:'image/gif',headers:{'access-control-allow-origin':'*'}}) : route.fulfill({status:403}));
  await page.route('https://api.klipy.com/**',route => {
    asked.push(['by the page']);
    return route.fulfill({status:403});
  });
  globalThis.fetch = async address => {
    const url = new URL(address),words = url.searchParams.get('q') ?? '',number = Number(url.searchParams.get('page'));
    asked.push([words,number]);
    if (state.fails) throw new TypeError('fetch failed');
    if (!url.pathname.startsWith(`/api/v1/${KEY}/gifs/`)) return Response.json({result:false,errors:{message:['The provided API key is invalid']}},{status:404});
    // The first search is slow, so a later one is there before it.
    if (words === 'slow') await new Promise(resolve => setTimeout(resolve,1200));
    if (words === 'nothing') return Response.json({result:true,data:{data:[],has_next:false}});
    return Response.json({result:true,data:{data:Array.from({length:12},(_,index) => named(`${words || 'popular'} ${number}-${index}`)),has_next:number < 2}});
  };
  const {run,keys} = createHc((await import('../src/built-in/emoji/core.ts')).default);
  await page.exposeFunction('runCommand',run);
  return {asked,state,keys};
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1200,height:800}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  const shot = async name => {if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/emoji-${name}.png`})};
  const paint = theme => Promise.all(page.frames().map(frame => frame.evaluate(theme => {document.documentElement.dataset.theme = theme},theme)));
  const klipy = await playKlipy(page);
  await openWithDisks(page,{disks:{'':createDisk(FOLDER,{})},talks:{talk:[{from_user:true,text:'Hello'},{from_user:false,text:'Hi'}]}});
  const open = () => openChat(page,{title:'Talk',session:'talk',folder:FOLDER});
  await open();
  const app = appOf(page),at = selector => app.locator(selector),input = at('#input'),popup = at('.emoji-picker');
  const button = at('#composer').getByRole('button',{name:'Emoji and GIFs'}),field = popup.locator('.find-field input');
  const tab = name => popup.getByRole('tab',{name});
  const hears = () => page.evaluate(() => tell('talk',{sessionUpdate:'session_info_update',_meta:{'app.circus/audio':true}}));
  const closed = () => popup.waitFor({state:'hidden'});
  await at('#chat .reply').first().waitFor();
  await hears();
  await at('#dictate').waitFor();

  // The place of the button, and room for the popup in each width of the window.
  for (const width of [1200,560,380]) {
    await page.setViewportSize({width,height:width < 500 ? 560 : 800});
    const [own,mic,send] = await Promise.all([button,at('#dictate'),at('#send')].map(one => one.boundingBox()));
    assert.ok(own.x + own.width <= mic.x && mic.x + mic.width <= send.x,`wrong order at ${width}px`);
    assert.ok(Math.abs(own.y + own.height / 2 - mic.y - mic.height / 2) < 1,`the button is not in line at ${width}px`);
    await button.click();
    const box = await popup.boundingBox(),{height} = page.viewportSize();
    assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height,`the popup leaves the window at ${width}px: ${JSON.stringify(box)}`);
    await shot('open-' + width);
    await page.keyboard.press('Escape');
    await closed();
  }
  await page.setViewportSize({width:1200,height:800});

  // An emoji goes to the cursor. With Shift the popup stays for the next one.
  await input.fill('ab');
  await input.press('ArrowLeft');
  await button.click();
  assert.equal(await field.evaluate(element => element === document.activeElement),true,'the search has no focus');
  await popup.locator('[data-sign="😀"]').first().click({modifiers:['Shift']});
  assert.equal(await popup.isVisible(),true);
  await field.fill('ракета');
  await page.keyboard.press('Enter');
  await closed();
  assert.equal(await input.inputValue(),'a😀🚀b');
  assert.equal(await input.evaluate(element => element === document.activeElement),true,'the message field has no focus');
  await button.click();
  const signsIn = name => popup.locator(`[data-name="${name}"] [data-sign]`).evaluateAll(all => all.map(one => one.dataset.sign));
  assert.deepEqual(await popup.locator('[data-name="Last used"]').locator('[data-sign]').evaluateAll(all => all.map(one => one.dataset.sign)),['🚀','😀']);
  assert.equal(await field.inputValue(),'','the old search came back');
  await field.fill('zzzz');
  await popup.getByText('No emoji for “zzzz”').waitFor();
  await page.keyboard.press('Enter');
  assert.equal(await popup.isVisible(),true);

  // The arrows go through the rows and back to the search.
  await field.fill('heart');
  await field.press('ArrowDown');
  const focused = () => popup.evaluate(box => {
    const tiles = [...box.querySelectorAll('[data-sign]')];
    return tiles.indexOf(document.activeElement);
  });
  assert.equal(await focused(),0);
  await page.keyboard.press('ArrowRight');
  assert.equal(await focused(),1);
  await page.keyboard.press('ArrowDown');
  const {top,next} = await popup.evaluate(box => {
    const tiles = [...box.querySelectorAll('[data-sign]')].map(tile => tile.getBoundingClientRect());
    return {top:tiles[1].x,next:document.activeElement.getBoundingClientRect().x};
  });
  assert.ok(Math.abs(top - next) < 1,'Down leaves the column');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  assert.equal(await field.evaluate(element => element === document.activeElement),true);
  await shot('search');

  // Only the emoji near the visible part are drawn, because all of them make the popup slow.
  const drawn = () => popup.locator('[data-sign]').count(),group = name => popup.getByRole('button',{name,exact:true});
  const isChosen = async name => assert.equal(await group(name).getAttribute('aria-pressed'),'true',`${name} is not the group in sight`);
  await field.fill('');
  assert.ok(await drawn() < 250,`${await drawn()} emoji at the start`);
  await isChosen('Favorites');
  const inSight = name => popup.evaluate((box,name) => {
    const list = box.querySelector('.emoji-scroll').getBoundingClientRect(),section = box.querySelector(`[data-name="${name}"]`);
    const tile = section.querySelector('[data-sign]')?.getBoundingClientRect();
    return !!tile && tile.top >= list.top && tile.bottom <= list.bottom;
  },name);
  for (const name of ['Objects','Flags','Smileys','Travel and places']) {
    await group(name).click();
    assert.ok(await inSight(name),`${name} is not in sight`);
    await page.waitForTimeout(50);
    await isChosen(name);
  }
  assert.ok(await drawn() < 700,'the jumps drew all emoji');
  assert.equal(await field.evaluate(element => element === document.activeElement),true,'a group took the focus from the search');
  // The wheel draws the next rows and moves the choice. No place stays empty.
  await popup.locator('.emoji-scroll').hover();
  for (let turn = 0; turn < 12; turn++) {
    await page.mouse.wheel(0,250);
    await page.waitForTimeout(40);
  }
  assert.equal(await popup.evaluate(box => {
    const {top,bottom} = box.querySelector('.emoji-scroll').getBoundingClientRect();
    return [...box.querySelectorAll('.look-choices:empty')].some(one => one.getBoundingClientRect().bottom > top && one.getBoundingClientRect().top < bottom);
  }),false,'rows in sight are empty');
  assert.equal(await group('Travel and places').getAttribute('aria-pressed'),'false','the choice did not follow the wheel');
  // The keyboard: Tab from the search to the groups, the arrows between them, and Down into the group.
  await field.press('Tab');
  await page.keyboard.press('ArrowLeft');
  await group('Animals and nature').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  assert.equal(await popup.evaluate(() => document.activeElement.dataset.sign),(await signsIn('Animals and nature'))[0]);
  for (let turn = 0; turn < 9; turn++) await page.keyboard.press('ArrowDown');
  assert.ok(await popup.evaluate(() => !!document.activeElement.dataset.sign),'the arrows lost their way at the end of the drawn rows');
  // A press on a group ends the search.
  await field.fill('heart');
  await group('Food and drink').click();
  assert.equal(await field.inputValue(),'');
  assert.ok(await inSight('Food and drink'));

  // The right button keeps a favorite, here and in the other popup. The list under the pointer does not move.
  await popup.locator('[data-name="Food and drink"] [data-sign]').nth(2).scrollIntoViewIfNeeded();
  const food = popup.locator('[data-name="Food and drink"] [data-sign]').nth(2),sign = await food.getAttribute('data-sign'),before = await food.boundingBox();
  await food.click({button:'right'});
  assert.ok(await popup.isVisible());
  assert.ok(Math.abs((await food.boundingBox()).y - before.y) < 1,'the list moved');
  await field.fill('rocket');
  await field.press('ArrowDown');
  await page.keyboard.press('Shift+F10');
  await page.keyboard.press('Escape');
  await closed();
  await at('#chat').getByRole('button',{name:'React',exact:true}).first().click();
  assert.deepEqual(await signsIn('Favorites'),[sign,'🚀']);
  await shot('favorites');
  await popup.locator('[data-name=Favorites] [data-sign]').first().click({button:'right'});
  assert.deepEqual(await signsIn('Favorites'),['🚀']);
  await popup.locator('[data-name=Favorites] [data-sign]').first().click({button:'right'});
  await popup.getByText('Right-click an emoji to keep it here.').waitFor();
  await page.keyboard.press('Escape');
  await closed();
  await button.click();

  // GIFs ask for a key once. A wrong one says so.
  await field.fill('');
  await tab('Emoji').focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await tab('GIFs').getAttribute('aria-selected'),'true');
  await popup.locator('.gif-key').waitFor();
  assert.deepEqual(klipy.asked,[],'a search ran without a key');
  await shot('key');
  await paint('ink');
  await shot('key-dark');
  await paint('paper');
  await popup.getByLabel('Key').fill('bad-key');
  await popup.getByRole('button',{name:'Save'}).click();
  await popup.getByText('KLIPY does not know this key.').waitFor();
  await popup.getByLabel('Key').fill(KEY);
  await page.keyboard.press('Enter');
  await popup.locator('.gif-tile[title="popular 1-0"]').waitFor();
  assert.equal(await field.getAttribute('placeholder'),'Search KLIPY…');
  await shot('gifs');
  await popup.locator('.gif-list').evaluate(list => {list.scrollTop = list.scrollHeight});
  await popup.locator('.gif-tile[title="popular 2-0"]').waitFor();

  // The last search wins. A failure has Try again.
  await field.fill('slow');
  await page.waitForTimeout(500);
  await field.fill('cat');
  await popup.locator('.gif-tile[title="cat 1-0"]').waitFor();
  await page.waitForTimeout(1200);
  assert.equal(await popup.locator('.gif-tile[title^=slow]').count(),0,'an older search drew over a newer one');
  await field.fill('nothing');
  await popup.getByText('No GIFs for “nothing”').waitFor();
  klipy.state.fails = true;
  await field.fill('dog');
  await popup.getByText('KLIPY does not answer.').waitFor();
  await shot('no-network');
  klipy.state.fails = false;
  await popup.getByRole('button',{name:'Try again'}).click();
  await popup.locator('.gif-tile[title="dog 1-0"]').click();
  await closed();
  await at('#shelf .open-image').waitFor();
  assert.equal(await input.inputValue(),'a😀🚀b','the GIF changed the text');
  await shot('attached');

  // Settings has the same key: a new one, a wrong one that does not replace it, and none.
  await page.keyboard.press('Control+,');
  await app.locator('#sections').getByRole('button',{name:'GIFs',exact:true}).click();
  const settings = at('#settings .gif-key'),keyField = settings.getByLabel('Key'),remove = settings.getByRole('button',{name:'Remove'});
  const savedKey = () => klipy.keys.get('klipy');
  await settings.getByPlaceholder('Saved. Type a new one to replace it.').waitFor();
  assert.equal(await keyField.inputValue(),'','the page shows the saved key');
  await shot('settings-saved');
  await settings.getByRole('button',{name:'Save'}).click();
  await settings.getByText('Paste the key.').waitFor();
  await keyField.fill('bad-key');
  await page.keyboard.press('Enter');
  await settings.getByText('KLIPY does not know this key.').waitFor();
  await shot('settings-wrong');
  await paint('ink');
  await shot('settings-dark');
  await paint('paper');
  assert.equal(savedKey(),KEY,'a wrong key took the place of the good one');
  await remove.click();
  await remove.waitFor({state:'hidden'});
  assert.equal(savedKey(),undefined);
  assert.equal(await keyField.inputValue(),'','the field looks as if it still has a key');
  await page.setViewportSize({width:380,height:560});
  await shot('settings-empty-380');
  await page.setViewportSize({width:1200,height:800});
  klipy.state.fails = true;
  await keyField.fill(KEY);
  await page.keyboard.press('Enter');
  await settings.getByText('KLIPY does not answer.').waitFor();
  assert.equal(savedKey(),undefined,'a key was saved without a check');
  klipy.state.fails = false;
  await settings.getByRole('button',{name:'Save'}).click();
  await remove.waitFor();
  assert.equal(savedKey(),KEY);
  assert.equal(await keyField.evaluate(element => element === document.activeElement),true,'the field lost the focus');
  await app.locator('.back').click();

  // Each extension has its own switch.
  async function turn(name, isOn) {
    await page.keyboard.press('Control+,');
    await app.locator('#sections').getByRole('button',{name:'Extensions'}).click();
    await app.locator(`[data-extension=${name}]`).setChecked(isOn);
    await shot(`switch-${name}-${isOn ? 'on' : 'off'}`);
    await app.locator('.back').click();
  }
  await turn('emoji',false);
  await button.waitFor({state:'detached'});
  assert.equal(await at('#dictate').isVisible(),true,'the microphone went away with the emoji');
  await turn('voice',false);
  await at('#dictate').waitFor({state:'hidden'});
  assert.equal(await input.inputValue(),'a😀🚀b','a switch changed the draft');
  await shot('both-off');
  await turn('emoji',true);
  await turn('voice',true);
  await button.waitFor();
  await at('#dictate').waitFor();

  // The key that the window had until 2026-12-28 moves to Circus Core once.
  klipy.keys.clear();
  await page.evaluate(key => localStorage.setItem('circus.emoji.klipy-key',key),KEY);
  await reload(page);
  await open();
  await button.click();
  await tab('GIFs').click();
  await popup.locator('.gif-tile[title="popular 1-0"]').waitFor();
  assert.equal(savedKey(),KEY);
  assert.equal(await page.evaluate(() => localStorage.getItem('circus.emoji.klipy-key')),null,'the window still has the key');
  assert.deepEqual(klipy.asked.filter(([words]) => words === 'by the page'),[]);
  assert.deepEqual(errors,[]);

  await browser.close();
})().catch(error => {
  console.error(error);
  process.exit(1);
});
