// Circus on a phone: one panel on the screen, and buttons, swipes and the back of the phone go between them.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');

// The sizes of tools/phone-sizes.html, and two old phones with a small screen.
const PHONES = [[320,568],[375,667],[402,874],[420,912],[440,956],[390,844],[360,800],[412,915]];
const LEAST_TARGET = 43; // px, 44 without the rest of a division
const LEAST_FIELD = 16; // px, an iPhone zooms into a field with a smaller text

(async () => {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,reducedMotion:'reduce',
      // An iPhone sends no contextmenu, so the page watches for a finger that stays.
      userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1'});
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
      async page() {
        await shell.and(page.locator('[data-place=chat]')).waitFor();
        await chat.locator('.settings-page').waitFor();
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
    for (const [width,height] of PHONES) {
      await page.setViewportSize({width,height});
      await page.waitForTimeout(150);
      const {far,cut,below} = await chat.locator('.options').evaluate(row => {
        const buttons = [...row.querySelectorAll('.phone-choice')],chips = buttons.map(button => button.getBoundingClientRect());
        buttons[1].querySelector('.more').textContent = '· A computer with a long name';
        return {
          far:innerHeight - document.querySelector('.compose-stack').getBoundingClientRect().bottom,
          cut:chips.some(({right}) => right > innerWidth) || chips[1].top !== chips[0].top,
          below:[...row.querySelectorAll('.phone-choice>span')].some(part => part.getBoundingClientRect().right > part.parentElement.getBoundingClientRect().right)
        };
      });
      assert.ok(far < 20,width + ': the field of a new chat stands at the lower edge, and not ' + far + 'px above it');
      assert.deepEqual([cut,below],[false,false],width + ': the two buttons of a new chat fit into one row');
    }
    await page.setViewportSize({width:393,height:852});
    // One sheet has the agent, its model and its level, and it stays open for all of them.
    const [what,where] = ['Agent, model and level','Folder and computer'].map(title => chat.getByTitle(title,{exact:true}));
    const choices = chat.locator('.agent-sheet.phone-sheet:not(.leaves)'),modelRow = name => choices.locator('.pop-row').filter({hasText:name}).first();
    await what.tap();
    await choices.getByRole('radio',{name:'Claude Code'}).tap();
    await modelRow('claude-sonnet').tap();
    await choices.getByRole('radio',{name:'low'}).tap();
    await choices.locator('.sheet-level [aria-checked=true]',{hasText:'low'}).waitFor();
    assert.match(await what.innerText(),/^\s*claude-sonnet-5-5\s*· low\s*$/,'the button tells the choices');
    assert.equal(await modelRow('claude-sonnet').getAttribute('aria-selected'),'true','the list marks the chosen model');
    await choices.getByRole('radio',{name:'Pi',exact:true}).tap();
    await choices.getByPlaceholder('Search models and providers').fill('kimi');
    await modelRow('kimi-k3').tap();
    await page.goBack();
    await choices.waitFor({state:'hidden'});
    await places.chat();
    assert.match(await what.innerText(),/kimi-k3/,'the back of the phone keeps the choices');
    await where.tap();
    const place = chat.locator('.place-sheet.phone-sheet:not(.leaves)');
    await place.getByRole('radio',{name:/^laptop · Windows/}).tap();
    await place.getByRole('radio',{name:/^workstation/}).tap();
    await place.getByRole('radio',{name:/^laptop · WSL/}).tap();
    await place.getByRole('radio',{name:'~/dev/shop'}).tap();
    assert.match(await where.innerText(),/^\s*shop\s*· laptop · WSL\s*$/,'the button tells the folder and the computer');
    await place.getByRole('button',{name:'Open Session…'}).tap();
    await chat.getByPlaceholder(/^Search sessions of/).waitFor();
    await page.goBack();
    await page.waitForFunction(() => !phoneSheets.length);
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
      await chat.locator('.phone-choice').first().tap();
      await sheet.waitFor();
      await page.waitForFunction(() => history.state.phone === 2);
      await sheet.evaluate(element => Promise.all(element.getAnimations().map(({finished}) => finished)));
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

    // Selected words bring the buttons to the lower edge, and the back of the phone keeps the comment.
    await chat.locator('#chat .turn p').first().evaluate(text => getSelection().setBaseAndExtent(text.firstChild,0,text.firstChild,8));
    const comment = chat.locator('.feedback-popup:not(.leaves)');
    await comment.waitFor();
    const {y:top,height:high,width:broad} = await comment.boundingBox();
    assert.deepEqual([Math.round(broad),top + high > 800],[393,true],'the buttons for a selection stand at the lower edge');
    await comment.getByTitle('Comment',{exact:true}).tap();
    await comment.locator('textarea').fill('Which one?');
    await page.waitForFunction(() => phoneSheets.length === 1 && history.state.phone === 2);
    await page.goBack();
    await closed();
    await chat.locator('.quote-tag[title*="Which one?"]').waitFor();
    // Enter makes a new line, and the button sends.
    await chat.locator('#input,#rich').locator('visible=true').first().tap();
    await page.keyboard.type('One');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Two');
    assert.equal(await chat.locator('#input').inputValue(),'One\n\nTwo');

    // The work has what is open without a row of its own, and the tree of the files is a sheet.
    await chat.getByTitle('Work of this chat').tap();
    await chat.locator('.view-row',{hasText:/^Terminal/}).tap();
    await chat.locator('.term-pane').waitFor();
    await chat.locator('#panelHeader').getByTitle('Back',{exact:true}).tap();
    await chat.locator('.open-row .icon-button').tap();
    await chat.locator('.open-row').waitFor({state:'detached'});
    await chat.locator('.view-row',{hasText:'Changes'}).tap();
    await chat.locator('#docChanges').getByTitle('File tree').tap();
    await chat.locator('.file-tree.phone-sheet .tree-row').first().waitFor();
    await page.goBack();
    await chat.locator('.file-tree').locator('visible=true').waitFor({state:'detached'});
    assert.equal(await chat.locator('.phone-name').textContent(),'Changes','the back of the phone closes only the tree');
    await chat.locator('#panelHeader').getByTitle('Back',{exact:true}).tap();
    await chat.locator('.phone-name',{hasText:'Work'}).waitFor();
    await page.waitForTimeout(400);
    await chat.locator('#panelHeader').getByTitle('Back',{exact:true}).tap();
    await places.chat();

    // Each button of the list is large enough, and a finger that stays on a row opens its menu.
    await page.setViewportSize({width:393,height:852});
    await chat.getByTitle('Back to the chats').tap();
    await places.chats();
    const list = page.locator('#projects'),backend = list.getByTitle(/^Open Backend( · |$)/);
    await backend.waitFor();
    assert.deepEqual(await list.locator('button,input[type=text]').evaluateAll((all,least) => all.filter(button => {
      // The button of a field also takes a press on the field around it.
      const {width,height} = (button.matches('input') ? button.parentElement : button).getBoundingClientRect();
      return width && button.checkVisibility({visibilityProperty:true}) && getComputedStyle(button).pointerEvents !== 'none' && Math.min(width,height) < least;
    }).map(button => button.title),LEAST_TARGET),[],'these targets are too small');
    const {x,y} = await backend.boundingBox();
    await finger.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x + 20,y:y + 10}]});
    const menu = page.locator('.sidebar-menu.phone-sheet:not(.leaves)');
    await menu.waitFor();
    await finger.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await menu.getByText('Change Color').tap();
    const colors = list.locator('.piece.phone-sheet:not(.leaves)');
    await colors.waitFor();
    assert.equal(Math.round((await colors.boundingBox()).width),393,'the card of a row has the whole width');
    await page.goBack();
    await colors.waitFor({state:'detached'});
    await places.chats();
    // The rows of the settings are a panel, and each page is the next one.
    await list.getByTitle(/^Settings/).tap();
    await list.locator('.section .primary',{hasText:'Notifications'}).tap();
    await places.page();
    await page.waitForFunction(() => history.state.phone === 2);
    await page.goBack();
    await list.locator('.section',{hasText:'Themes'}).waitFor();
    await places.chats();
    assert.equal(await list.locator('.section',{hasText:'Shortcuts'}).count(),0,'a phone has no keys');
    await list.locator('.section .primary',{hasText:'Themes'}).tap();
    await places.page();
    await chat.getByTitle(/^Back/).locator('visible=true').tap();
    await places.chats();
    await page.waitForFunction(() => history.state.phone === 1);
    await page.goBack();
    await backend.waitFor();
    await backend.tap();
    await places.chat();

    // A picture grows under two fingers, and the page does not. A swipe opens the next picture.
    const {data} = await finger.send('Page.captureScreenshot',{format:'png'});
    await chat.locator('#rich:visible,#input:visible').first().tap();
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Backspace');
    await chat.locator('#input').evaluate((input,data) => {
      const files = new DataTransfer();
      for (const name of ['first.png','second.png']) files.items.add(new File([Uint8Array.from(atob(data),char => char.charCodeAt(0))],name,{type:'image/png'}));
      input.dispatchEvent(new ClipboardEvent('paste',{clipboardData:files,bubbles:true,cancelable:true}));
    },data);
    const viewer = chat.locator('#imageViewer'),large = viewer.locator('.photo-stage>img');
    await chat.locator('.attachment-shelf .open-image').first().tap();
    const wide = async box => (await box.boundingBox()).width;
    const near = (actual, expected, words) => assert.ok(Math.abs(actual - expected) < 2,`${words}: ${actual} and not ${expected}`);
    const pinch = async () => {
      const touch = (type,...places) => finger.send('Input.dispatchTouchEvent',{type,touchPoints:places.map((x,id) => ({x,y:450,id}))});
      await touch('touchStart',150,250);
      for (let step = 1; step <= 5; step++) await touch('touchMove',150 - step * 10,250 + step * 10);
      await touch('touchEnd');
    };
    const before = await wide(large);
    await pinch();
    near(await wide(large),before * 2,'the picture is twice as large');
    await swipe(300,100);
    assert.equal(await viewer.locator('header small').innerText(),'1 / 2','a finger moves the large picture');
    for (let tap = 0; tap < 2; tap++) await page.touchscreen.tap(200,450);
    near(await wide(large),before,'two taps bring the full size back');
    await swipe(300,100);
    assert.equal(await viewer.locator('header small').innerText(),'2 / 2','a swipe opens the next picture');
    await viewer.locator('.comment-picture').tap();
    const frame = viewer.locator('.picture-page:visible .picture-frame'),lines = frame.locator('svg [stroke]');
    const small = await wide(frame);
    await pinch();
    near(await wide(frame),small * 2,'two fingers enlarge a picture with comments');
    await swipe(250,150,{y:400});
    assert.equal(await lines.count(),0,'without a tool, a finger does not draw');
    await viewer.locator('[data-tool=box]').tap();
    await pinch();
    assert.equal(await lines.count(),0,'two fingers do not draw');
    await page.goBack();
    await viewer.waitFor({state:'hidden'});
    await places.chat();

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
