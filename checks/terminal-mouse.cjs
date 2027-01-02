// What the mouse does in a terminal: it opens the web addresses and the files, and a selection goes to the clipboard. Also how close the rows and letters are.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openView} = require('./lib/panel.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const uneven = require('./lib/gaps.cjs');

const SHOP = '/home/ada/shop',shots = process.env.SHOTS;

let failed;
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1500,height:950},reducedMotion:'reduce'}),errors = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror',error => errors.push(error.stack));
  const app = appOf(page),find = (selector, options) => app.locator(selector,options);
  const shot = async name => {if (shots) await page.screenshot({path:`${shots}/mouse-${name}.png`})};
  failed = async () => {
    await shot('failed');
    console.error(errors.join('\n'));
  };
  async function looks(name) {
    assert.deepEqual((await find('body').evaluate(uneven)).problems,[]);
    await shot(name);
  }
  async function until(read, wanted) {
    let seen;
    for (let tries = 0; tries < 80; tries++) {
      seen = await read();
      if (JSON.stringify(seen) === JSON.stringify(wanted)) return;
      await page.waitForTimeout(50);
    }
    assert.deepEqual(seen,wanted);
  }

  await openWithDisks(page,{disks:{'':createDisk(SHOP,{'readme.md':'# Shop','src/pay.js':'pay();\n'.repeat(20)})},reply:'The shop runs.'});
  await openChat(page,{title:'Shop',session:'shop',folder:SHOP});
  await find('#chat .reply').first().waitFor();
  await openView(app,'Terminal');
  const screen = find('.term-pane:visible .term-screen');
  await screen.locator('.term-row').filter({hasText:'ada@shop'}).first().waitFor();
  const id = await page.evaluate(() => JSON.parse(sessionStorage.getItem('shells'))[0].id);

  // An address in the output is a link, also over several rows, and nothing else there is one.
  await page.context().grantPermissions(['clipboard-read','clipboard-write']);
  const isIn = () => find('.term-tab:visible').evaluate(element => element.contains(document.activeElement));
  const clip = () => find('body').evaluate(() => navigator.clipboard.readText()),empty = () => find('body').evaluate(() => navigator.clipboard.writeText('old'));
  const print = text => page.evaluate(([id,text]) => window.print(id,text),[id,text]);
  const LOGIN = 'https://www.example.org/login?token=' + 'a1b2c3'.repeat(40),opened = () => page.evaluate(() => messages.filter(({type}) => type === 'outside').map(({url}) => url));
  const tab = find('.pane-tab:visible [role=tab][aria-selected=true]');
  const forProgram = async () => (await page.evaluate(() => window.keys)).map(([,key]) => key).join('');
  const lines = text => screen.locator('.term-row').filter({hasText:text}),line = text => lines(text).first(),marks = screen.locator('.term-link-line');
  const overLink = () => screen.evaluate(node => getComputedStyle(node.querySelector('.term-row')).cursor);
  await print(`\r\nOpen this address:\r\n${LOGIN}\r\nPress ENTER to open in the browser...\r\n\x1b]8;;https://www.example.org/notes\x07the notes\x1b]8;;\x07 and plain words\r\n`);
  const last = lines('a1b2c3').last(),at = {position:{x:60,y:5}};
  await line('www.example.org/login').hover(at);
  await until(async () => await marks.count() > 1,true);
  assert.equal(await overLink(),'pointer');
  await looks('link');
  // A press opens it in Circus, with Ctrl in the browser of the system.
  await line('www.example.org/login').click(at);
  await tab.filter({hasText:'www.example.org/login'}).click({button:'middle'});
  await last.click({...at,modifiers:['Control']});
  await line('the notes').click({position:{x:20,y:5},modifiers:['Control']});
  await line('Press ENTER').click({position:{x:60,y:5}});
  await until(opened,[LOGIN,'https://www.example.org/notes']);
  assert.equal(await marks.count(),0);
  assert.match(await overLink(),/text$/);
  await until(isIn,true);
  await last.click({...at,button:'right'});
  await find('.pop-row,[role=menuitem]').getByText('Open in your browser').waitFor();
  await looks('link-menu');
  await empty();
  await find('.pop-row,[role=menuitem]').getByText('Copy link').click();
  await until(clip,LOGIN);
  // A program that takes the mouse gets the press. With Ctrl it is for the link.
  await print('\x1b[?1000h\x1b[?1006h');
  await last.click(at);
  await until(async () => /^\x1b\[<0;.*M\x1b\[<0;.*m$/.test(await forProgram()),true);
  const heard = await forProgram();
  await last.click({...at,modifiers:['Control']});
  await until(async () => (await opened()).length,3);
  assert.equal(await forProgram(),heard);
  await print('\x1b[?1000l\x1b[?1006l');

  // A path is a link only if its file is there. A press opens it in Files, and the right button has the menu of the file.
  await print('\r\nsrc/pay.js:12:5: error\r\nsrc/old.js:3:1: error\r\n');
  const onFile = {position:{x:40,y:5}},menu = find('.pop.show');
  await line('src/old.js').hover(onFile);
  await page.waitForFunction(() => asked.some(({action,name}) => action === 'find' && name?.startsWith('src/old.js')));
  await page.waitForTimeout(100);
  assert.equal(await marks.count(),0);
  await line('src/pay.js').hover(onFile);
  await until(() => marks.count(),1);
  assert.equal(await overLink(),'pointer');
  await looks('file');
  await line('src/pay.js').click({...onFile,button:'right'});
  await menu.getByText('Copy path').waitFor();
  await looks('file-menu');
  await page.keyboard.press('Escape');
  await line('src/pay.js').click(onFile);
  await find('#docFiles .review-page:not([hidden])').getByText('pay();').first().waitFor();
  await looks('file-opened');
  await find('.pane-tab:visible [role=tab]').filter({hasText:'Terminal'}).first().click();

  // What the user selects is on the clipboard at once: by a pull, and a word by a double click. A press alone changes nothing.
  await empty();
  const words = await line('Press ENTER').boundingBox();
  await page.mouse.move(words.x + 1,words.y + 6);
  await page.mouse.down();
  await page.mouse.move(words.x + 200,words.y + 6,{steps:5});
  await page.mouse.up();
  await until(async () => (await clip()).startsWith('Press ENTER'),true);
  await line('plain words').click({position:{x:100,y:6}});
  await empty();
  await line('plain words').click({position:{x:100,y:6}});
  await page.waitForTimeout(100);
  assert.equal(await clip(),'old');
  // The middle of the word, because each machine has letters of another width.
  await line('plain words').dblclick({position:{x:112,y:6}});
  await until(async () => (await clip()).trim(),'plain');
  // A program writes there too.
  await print('\x1b]52;c;' + Buffer.from('from the program').toString('base64') + '\x07');
  await until(clip,'from the program');
  assert.equal((await opened()).length,3,'a selection opens no link');

  // The rows are close, and the user can change it.
  const size = () => screen.locator('.term-row').first().evaluate(node => ({row:node.getBoundingClientRect().height,letters:parseFloat(getComputedStyle(node).letterSpacing) || 0}));
  const before = await size();
  await find('body').evaluate(() => window.demo.openSettings('terminals-terminals'));
  for (const [name,value] of [['Line height','160'],['Letter width','120']]) {
    await find('.settings-page').getByLabel(name).fill(value);
    await find('.settings-page').getByLabel(name).press('Enter');
  }
  await looks('spacing');
  await find('body').evaluate(() => window.demo.pages.close());
  const after = await size();
  assert.ok(before.row <= 15 && before.row >= 13,'a row is ' + before.row);
  assert.ok(Number.isInteger(after.row) && after.row > before.row + 3,'a row is ' + after.row);
  assert.ok(!before.letters && after.letters > 1,'the letters have ' + after.letters);
  await line('www.example.org/login').hover(at);
  await until(async () => {
    const [mark,row] = await Promise.all([marks.first().boundingBox(),line('www.example.org/login').boundingBox()]);
    return !!mark && Math.abs(mark.width - row.width) < 16;
  },true);
  await looks('spaced');
  await find('body').evaluate(() => window.demo.openSettings('terminals-terminals'));
  for (const [name,value] of [['Line height','120'],['Letter width','100']]) {
    await find('.settings-page').getByLabel(name).fill(value);
    await find('.settings-page').getByLabel(name).press('Enter');
  }
  await find('body').evaluate(() => window.demo.pages.close());

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The mouse opens the addresses and files in a terminal and copies what it selects, and the user sets the space between rows and letters.');
})().catch(async error => {
  console.error(error);
  await failed?.();
  process.exit(1);
});
