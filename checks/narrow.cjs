// Nothing disappears in a narrow window: each control, picture and text of the wide view is still there.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {openView,openFile} = require('./lib/panel.cjs');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {remember,lost} = require('./lib/kept.cjs');

const WIDE = {width:2000,height:900};
// The panel stands next to the chat, then takes its place. 340px is the least width of the window of Circus, and 280px
// that of a pane. A pane has no window buttons, so its header has more room than this window of 280px.
const WIDTHS = [1000,800,680,560,480,420,380,340,280];
const LEAST_WINDOW = 340,NO_TASK_BUTTON = 380;

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport:WIDE,reducedMotion:'reduce'});
    const errors = [],problems = new Map();
    page.on('pageerror',error => errors.push(error.message));
    page.setDefaultTimeout(5000);
    const app = appOf(page),at = selector => app.locator(selector),chat = at('body');
    // Compares the view at every width with the wide one. The widths of one problem go into one line.
    const narrow = async (view,frame,selector,{widths = WIDTHS,prepare} = {}) => {
      await page.setViewportSize(WIDE);
      // No button that only a pointer shows takes part.
      await page.mouse.move(1000,898);
      await page.waitForTimeout(150);
      if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/narrow-${view}-wide.png`});
      assert.ok(await remember(frame,selector),view+' shows something');
      for (const width of widths) {
        await page.setViewportSize({...WIDE,width});
        await page.waitForTimeout(150);
        await prepare?.();
        if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/narrow-${view}-${width}.png`});
        for (const text of await lost(frame,width < LEAST_WINDOW)) {
          // The name of the chat needs this room. The task stays in the tab Tasks, and its steps above the message field.
          if (width <= NO_TASK_BUTTON && text.includes('Task of this chat:')) continue;
          const key = view+': '+text.replace(/ is cut to.*/,' is cut');
          problems.set(key,[...problems.get(key) ?? [],width]);
        }
      }
      await page.setViewportSize(WIDE);
      await page.waitForTimeout(150);
    };
    const wideChat = '#main',panel = '#panelHeader,#documents > *,#activity';

    await page.goto(pathToFileURL('prototype.html').href+'#projects');
    const row = name => at('#projects').locator('.row').filter({has:page.locator('.name',{hasText:new RegExp('^'+name+'$')})});
    await row('Backend').locator('.primary').click();
    await at('#chat .bubble').first().waitFor();
    const unfold = view => at(view).evaluate(node => {for (const details of node.querySelectorAll('details')) details.open = true});
    // The window around the chats: the sidebar at its least width, then over the chat of a narrow window.
    const toggle = at('#sidebarToggle'),showSidebar = async () => {if (!await at('#projects').isVisible()) await toggle.click()};
    await narrow('sidebar',page.locator('html'),'#projects',{widths:[1370,950,480,LEAST_WINDOW],prepare:async () => {
      await showSidebar();
      await page.locator('.shell #sidebarEdge').press('Home');
      await page.waitForTimeout(150);
    }});
    await showSidebar();
    await narrow('window',page.locator('html'),'#titlebar,.chat-tab',{widths:WIDTHS.filter(width => width >= LEAST_WINDOW)});
    await unfold('#chat');
    await narrow('chat',chat,wideChat);
    for (const name of ['History','Changes','Terminals','Browser']) {
      await openView(app,name);
      await at('#divider').press('Home');
      if (name === 'History') await unfold('#activity');
      await narrow(name,chat,panel);
    }
    await at('#foot button[title^="Settings"]').click();
    await at('#settings').waitFor();
    await narrow('settings',chat,'#settings');
    await page.keyboard.press('Escape');

    await showSidebar();
    await row('Product name').locator('.primary').click();
    await at('#paneTitle:enabled').filter({hasText:'Product name'}).waitFor();
    await at('#modelChip').click();
    await narrow('models',chat,'.pop.models');

    await page.goto('about:blank');
    await page.goto(pathToFileURL('prototype.html').href);
    await page.locator('#scene').selectOption('dictate-fail');
    await page.locator('#replay').click();
    await at('#retryTake').waitFor();
    await narrow('dictation',chat,'#dictation');

    await page.goto('about:blank');
    await page.goto(pathToFileURL('prototype.html').href+'#review');
    await at('#docFiles').waitFor();
    await at('#divider').press('Home');
    for (const file of ['Pricing.html','Brief.md','Mobile.png','Switch.mp4','Saving.gif','Welcome.wav','Camera.glb']) {
      await openFile(app,file);
      await narrow(file,chat,panel);
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual([...problems].map(([text,widths]) => text+' at '+widths.join(', ')),[]);
    console.log('A narrow window keeps every control, picture and text.');
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error.message);process.exitCode = 1});
