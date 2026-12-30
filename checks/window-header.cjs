// The headers of the panes are the window caption. Their controls never cover each other.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {openView} = require('./lib/panel.cjs');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport:{width:1280,height:800}});
    const errors = [];
    page.on('pageerror',error => errors.push(error.message));
    await page.goto(pathToFileURL('prototype.html').href+'#projects');
    const app = appOf(page),at = selector => app.locator(selector);
    const row = name => at('#projects').getByTitle(new RegExp('^Open '+name+'( · |$)'));

    // Take what is on top at the center of each control, also through the shadow root of the sidebar.
    async function checkRow(name) {
      if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/header-'+name+'.png'});
      const covered = await page.evaluate(() => {
        const shell = document.querySelector('.window').shadowRoot,side = shell.querySelector('#projects').shadowRoot;
        const chat = [...document.querySelectorAll('.window > iframe')].find(frame => frame.checkVisibility());
        const corner = chat.getBoundingClientRect();
        const found = (root,selector,x = 0,y = 0) => [...root.querySelectorAll(selector)]
          .filter(node => node.checkVisibility({visibilityProperty:true})).map(node => {
            const {left,right,top,bottom} = node.getBoundingClientRect();
            const name = node.matches('.chat-tab') ? 'chat tab' : node.id || node.title;
            return {name,left:left+x,right:right+x,top:top+y,bottom:bottom+y,sidebar:root === side};
          });
        const boxes = [...found(shell,'#titlebar button,.chat-tab'),...found(side,'.create button'),
          // The open UI kit hides the chat. The page of the chat does not know that.
          ...getComputedStyle(chat).visibility === 'hidden' ? [] : found(chat.contentDocument,'#titlebar button,.pane-head > button,#paneTabs [aria-selected=true]',corner.left,corner.top)];
        // The overlay sidebar covers the chat title on purpose.
        const overlay = innerWidth < 960 && !side.host.hidden;
        const shown = boxes.filter(box => !overlay || box.sidebar || !['chat tab','chatOptions','actToggle','closePane'].includes(box.name) && !box.name.startsWith('tab-'));
        const problems = [];
        for (const [i,a] of shown.entries()) {
          if (a.left < 0 || a.right > innerWidth || a.top < 0) problems.push(a.name+' is outside the window');
          for (const b of shown.slice(i+1)) if (a.left < b.right-.5 && b.left < a.right-.5 && a.top < b.bottom && b.top < a.bottom) problems.push(a.name+' covers '+b.name);
        }
        for (const id of ['minimize','maximize','closeWindow']) if (!shown.some(box => box.name === id)) problems.push(id+' is not visible');
        return problems;
      });
      assert.deepEqual(covered,[],name);
    }

    await row('Backend').click();
    await at('#paneTitle:enabled').filter({hasText:'Backend'}).waitFor();
    await checkRow('chat');
    await openView(app,'History');
    await checkRow('panel');
    // The panel spreads over the chat and back. The button stays under the pointer, and the chat keeps its place.
    const button = at('#expandPanel'),pressed = await button.boundingBox();
    const width = selector => at(selector).evaluate(node => node.getBoundingClientRect().width);
    const before = await width('#activity'),scroll = await at('#chat').evaluate(node => node.scrollTop);
    await button.click();
    await checkRow('expanded');
    assert.deepEqual(await button.boundingBox(),pressed);
    // The header of the panel starts next to the name of the chat, and the name is whole.
    const name = await at('#paneTitle').boundingBox(),firstTab = await at('#paneTabs [role=tab]').first().boundingBox();
    const gap = firstTab.x-name.x-name.width;
    assert.ok(gap >= 0 && gap < 24,'The tabs of the panel stand next to the name');
    assert.ok(await at('#closePane').isHidden());
    assert.ok(await at('#paneTitle').locator('bdi').evaluate(node => node.scrollWidth <= node.clientWidth),'The name is not cut');
    assert.equal(await width('#activity'),await width('#main'));
    assert.ok(await at('#chat').isHidden() && await at('#composer').isHidden());
    await button.click();
    assert.deepEqual([await width('#activity'),await at('#chat').evaluate(node => node.scrollTop)],[before,scroll]);
    // A jump to the chat shows it, and a closed panel opens next to the chat again.
    await button.click();
    await at('#activity .work-mark').first().hover();
    await at('#activity .work-jump').first().click();
    assert.ok(await at('#chat').isVisible());
    await button.click();
    await page.keyboard.press('Control+j');
    assert.ok(await at('#composer').isVisible());
    await at('#actToggle').click();
    assert.equal(await width('#activity'),before);
    await at('#sidebarToggle').click();
    await checkRow('hidden-sidebar');
    for (const zoom of ['Control+=','Control+=','Control+=']) await page.keyboard.press(zoom);
    // The zoom controls show over the header and take the pointer there.
    const zoomIn = at('#zoomPanel').getByRole('button',{name:'Zoom in'});
    const {top,panel} = await zoomIn.evaluate(node => {
      const {left,top,width,height} = node.getBoundingClientRect(),hit = document.elementFromPoint(left+width/2,top+height/2);
      return {top:hit.closest('[id]')?.id,panel:getComputedStyle(node.closest('#zoomPanel')).zIndex+' '+getComputedStyle(document.querySelector('.pane-head')).zIndex};
    });
    assert.equal(top,'zoomPanel',panel);
    await checkRow('zoom');
    await at('#sidebarToggle').click();
    await checkRow('zoom-sidebar');
    await page.keyboard.press('Control+0');
    // The bar below the window opens the UI kit. Its button shows only there and leads back.
    assert.ok(await at('#kitToggle').isHidden());
    await page.locator('#tools').selectOption('kit');
    await checkRow('kit');
    await at('#kitToggle').click();
    assert.ok(await at('#kitToggle').isHidden());
    await page.setViewportSize({width:600,height:700});
    await checkRow('narrow-panel');
    await at('#sidebarToggle').click();
    await checkRow('narrow-sidebar');
    await at('#sidebarToggle').click();
    // With the panel in place of the chat, one point opens and closes it.
    const closing = await at('#closePane').boundingBox();
    await at('#closePane').click();
    await checkRow('narrow-chat');
    assert.deepEqual(await at('#actToggle').boundingBox(),closing);
    await page.setViewportSize({width:1280,height:800});

    // Any empty place of the row belongs to the caption: a double-click restores the window.
    for (const [head,x] of [['.sidebar-head',150],['#chatHeader',400]]) {
      const before = await at('#titlebar').getAttribute('class');
      await at(head).dblclick({position:{x,y:20}});
      assert.notEqual(await at('#titlebar').getAttribute('class'),before,head);
      await at(head).dblclick({position:{x:head === '#chatHeader' ? 200 : x,y:20}});
      assert.equal(await at('#titlebar').getAttribute('class'),before,head);
    }

    // The card of the name and the one under the three dots, which exports the chat.
    await at('#paneTitle').click();
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/header-name.png'});
    await page.keyboard.press('Escape');
    await at('#chatOptions').click();
    await at('.chat-options').getByText('Export…',{exact:true}).click();
    await at('body').getByText('Export session',{exact:true}).waitFor();
    assert.ok(await at('#chatLook').isHidden());
    assert.deepEqual(errors,[]);
    console.log('The header row passed in every layout');
  } finally {await browser.close();}
})().catch(error => {console.error(error.message); process.exitCode = 1;});
