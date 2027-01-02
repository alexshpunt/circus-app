// Circus on a phone: one panel on the screen, and buttons, swipes and the back of the phone go between them.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');

// The sizes of phone/sizes.html.
const PHONES = [[320,568],[375,667],[360,800],[393,852],[412,915],[440,956]];
const LEAST_FIELD = 16; // px, an iPhone zooms into a field with a smaller text

(async () => {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    const page = await context.newPage(),errors = [];
    page.on('pageerror',error => errors.push(error.message));
    page.setDefaultTimeout(5000);
    await page.goto(pathToFileURL('prototype.html').href + '?phone#projects');
    await page.addStyleTag({content:'footer{display:none!important}'});
    const shell = page.locator('.shell'),chat = page.frameLocator('iframe:visible');
    let isTouched = false;
    const places = {
      chats:() => shell.and(page.locator('[data-place=chats]')).waitFor(),
      async chat() {
        await shell.and(page.locator('[data-place=chat]')).waitFor();
        await chat.locator('#main:not(.split)').waitFor();
        // The history of the page follows the panels a moment later.
        if (isTouched) await page.waitForFunction(() => history.state.phone === 1);
      },
      work:() => chat.locator('.phone-name').getByText('Work',{exact:true}).waitFor(),
      view:name => chat.locator('.phone-name').getByText(name,{exact:true}).waitFor()
    };
    const finger = await context.newCDPSession(page);
    async function swipe(from, to, {y = 300,isShort} = {}) {
      const touch = (type,x) => finger.send('Input.dispatchTouchEvent',{type,touchPoints:type === 'touchEnd' ? [] : [{x,y}]});
      await touch('touchStart',from);
      for (let step = 1; step <= 6; step++) {
        await touch('touchMove',from + (to - from) * step / 6);
        // The browser joins moves that come faster.
        await page.waitForTimeout(40);
      }
      // A finger that stops does not throw the panel.
      if (isShort) {
        await page.waitForTimeout(400);
        await touch('touchMove',to - Math.sign(to - from));
      }
      await touch('touchEnd');
    }
    await places.chat();
    await chat.getByTitle('Back to the chats').tap();
    await places.chats();
    isTouched = true;
    await page.locator('#projects').getByTitle(/^Open Backend( · |$)/).tap();
    await places.chat();
    await chat.locator('#chat .turn').first().waitFor();

    await chat.locator('#actToggle').tap();
    await places.work();
    await chat.locator('.view-row').getByText('Changes').tap();
    await places.view('Changes');
    await page.goBack();
    await places.work();
    await chat.getByTitle('Back',{exact:true}).tap();
    await places.chat();
    await page.goBack();
    await places.chats();
    await swipe(330,60);
    await places.chat();
    await swipe(330,60);
    await places.work();
    await swipe(60,330);
    await places.chat();
    await swipe(60,160,{isShort:true});
    await places.chat();
    await swipe(60,330);
    await places.chats();
    await swipe(330,60);
    await places.chat();

    // A menu is a sheet over the whole width, and it closes in each way without a step of the panels.
    const sheet = chat.locator('.phone-sheet:not(.leaves)'),closed = () => page.waitForFunction(() => !phoneSheets.length && history.state.phone === 1);
    for (const [name,leave] of [
      ['a press above it',() => page.touchscreen.tap(200,90)],
      ['a pull',async () => {
        const {y} = await sheet.boundingBox();
        const touch = (type,at) => finger.send('Input.dispatchTouchEvent',{type,touchPoints:type === 'touchEnd' ? [] : [{x:200,y:at}]});
        await touch('touchStart',y + 10);
        for (let step = 1; step <= 5; step++) await touch('touchMove',y + 10 + step * 30);
        await touch('touchEnd');
      }],
      ['the back of the phone',() => page.goBack()]
    ]) {
      await chat.locator('#modelChip').tap();
      await sheet.waitFor();
      await page.waitForFunction(() => history.state.phone === 2);
      const box = await sheet.boundingBox();
      assert.deepEqual([box.x,Math.round(box.width)],[0,393],name + ': the sheet has the whole width');
      await leave();
      await closed();
      await places.chat();
    }
    // A menu that opens from a menu takes its place.
    await chat.locator('#attach').tap();
    await sheet.getByText('Emoji and GIFs').tap();
    await chat.locator('.emoji-picker.phone-sheet').waitFor();
    await page.waitForFunction(() => phoneSheets.length === 1 && history.state.phone === 2);
    await page.goBack();
    await closed();

    for (const size of PHONES) for (const [width,height] of [size,[...size].reverse()]) {
      await page.setViewportSize({width,height});
      await page.waitForTimeout(150);
      const name = width + '×' + height;
      const found = await chat.locator('body').evaluate(body => {
        const visible = selector => [...document.querySelectorAll(selector)].filter(element => element.checkVisibility({visibilityProperty:true}));
        return {
          field:parseFloat(getComputedStyle(document.getElementById('input')).fontSize) * body.currentCSSZoom,
          wide:document.documentElement.scrollWidth - innerWidth,
          tabs:visible('#paneTabs,#addPane,#expandPanel,#titlebar').length,
          cut:visible('#chatHeader button,.composer button').filter(button => {
            const at = button.getBoundingClientRect();
            return at.left < 0 || at.right > innerWidth + 1 || at.bottom > innerHeight + 1;
          }).map(button => button.id)
        };
      });
      assert.ok(found.field >= LEAST_FIELD,name + ': the message field has ' + found.field + 'px');
      assert.ok(found.wide <= 0,name + ': the chat is wider than the screen');
      assert.equal(found.tabs,0,name + ': no tab row and no title bar');
      assert.deepEqual(found.cut,[],name + ': every button is on the screen');
      assert.deepEqual(await page.evaluate(() => [scrollX,scrollY,document.documentElement.scrollWidth <= innerWidth]),[0,0,true],name + ': the page stands still');
    }
    assert.deepEqual(errors,[]);
    console.log('phone: passed');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
