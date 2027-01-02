// Exercise the test sidebar both in a browser and with the Windows message contract.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf,putGuideAway} = require('./lib/app.cjs');
const {projectRow,chooseIn,checkNestedColors} = require('./lib/projects.cjs');
const {openNative,reloadNative} = require('./lib/native.cjs');
const {followOperations,checkOperations} = require('./lib/operations.cjs');

async function check(browser, native) {
  const page = await browser.newPage({viewport:{width:1200,height:850}});
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e.stack); });
  page.setDefaultTimeout(4000);
  const app = appOf(page);
  const at = selector => app.locator(selector);
  const tree = at('#projects');
  const named = name => tree.getByTitle(name,{exact:true});
  // The title goes on with the state of the agent.
  const row = name => tree.getByTitle(new RegExp('^Open '+name+'( · |$)'));
  const key = name => page.keyboard.press(name);
  const input = at('#input');
  const waitForChat = async name => {
    await row(name).and(at('[aria-current=true]')).waitFor();
    await at('body:not(.home)').waitFor();
    await at('#topic').filter({hasText:name}).waitFor({state:'attached'});
  };
  async function visit(name) {
    await row(name).click();
    await waitForChat(name);
  }
  try {
    if (native) {
      await openNative(page);
    } else await page.goto(pathToFileURL('prototype.html').href+'#projects');
    await tree.waitFor();
    if (!native) await checkNestedColors(tree);
    await followOperations(page);
    await putGuideAway(app);
    const bar = at('#titlebar');
    const toggle = at('#sidebarToggle');
    const edge = tree.getByRole('separator',{name:'Sidebar width'});
    const controls = bar.locator('button:visible');
    assert.deepEqual(await controls.evaluateAll(buttons => buttons.map(b => b.id)),
      ['sidebarToggle','minimize','maximize','closeWindow']);
    assert.ok(await at('#caption').isHidden());
    const box = selector => at(selector).boundingBox();
    // One row holds the sidebar header, the chat title and the window buttons.
    const heads = [await box('.sidebar-head'),await box('#chatHeader')];
    assert.deepEqual(heads.map(head => [head.y,head.height]),[[heads[0].y,43],[heads[0].y,43]]);
    assert.equal(await at('.sidebar-head .circus-brand').innerText(),'Circus');
    assert.equal(await at('#paneTitle').innerText(),'New chat');
    const surface = el => el.evaluate(node => getComputedStyle(node).backgroundColor);
    const reference = tree.locator('.sidebar-head .icon-button:visible').first();
    const size = async locator => {
      const {width,height} = await locator.boundingBox();
      return {width,height};
    };
    for (const control of await bar.locator('button:visible').all()) {
      assert.deepEqual(await size(control),await size(reference));
      // The sidebar button has a color icon. The window buttons have plain signs of their own size.
      const same = await control.locator('svg.color-icon').count() ? reference : bar.locator('#minimize');
      assert.deepEqual(await size(control.locator('svg:visible')),await size(same.locator('svg:visible')));
    }
    const width = async () => (await size(tree)).width;
    const initialWidth = await width();
    const grip = await edge.boundingBox();
    const x = grip.x+grip.width/2;
    await page.mouse.move(x,160);
    await page.mouse.down();
    await page.mouse.move(x+64,160,{steps:4});
    await page.mouse.up();
    assert.equal(await width(),initialWidth+64);
    // The toggle stays at the right edge of the sidebar and moves to the chat title when it is hidden.
    const inset = async () => {
      const side = await tree.boundingBox(),button = await toggle.boundingBox();
      return side.x+side.width-button.x-button.width;
    };
    assert.equal(await inset(),7);
    await toggle.click();
    assert.ok(await tree.isHidden());
    const [hiddenToggle,name] = [await toggle.boundingBox(),await box('#paneTitle')];
    assert.ok(hiddenToggle.x+hiddenToggle.width <= name.x);
    assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    await key('Control+Alt+b');
    assert.equal(await width(),initialWidth+64);
    await edge.press('ArrowLeft');
    assert.ok(await width()<initialWidth+64);
    await edge.dblclick();
    assert.equal(await width(),initialWidth);
    await key('F10');
    assert.ok(await at('.pop.show').isHidden());
    await key('Control+Shift+p');
    await at('.pop.show').getByText('Toggle Sidebar',{exact:true}).click();
    await tree.waitFor({state:'hidden'});
    await toggle.click();
    const head = tree.locator('.sidebar-head');
    assert.deepEqual(await head.locator('.create button').evaluateAll(buttons => buttons.map(b => b.title)),['New clown','New tab','New project','New chat']);
    const actions = [head,tree.locator('.group').first(),row('Website').locator('..')];
    for (const container of actions) {
      const buttons = container.locator('.icon-button:visible');
      for (const button of await buttons.all()) {
        const glyph = await button.locator('svg').boundingBox();
        assert.ok(Math.abs(glyph.width - 16) < .05,await button.getAttribute('title'));
        assert.equal(glyph.height,glyph.width);
        // In a row the hit area fills the height of the card.
        assert.equal((await button.boundingBox()).height,container === head ? 32 : 34);
      }
    }
    await page.setViewportSize({width:1200,height:420});
    const top = await head.boundingBox();
    await row('Tax return').focus();
    assert.ok(await tree.locator('#list').evaluate(el => el.scrollTop > 0));
    assert.deepEqual(await head.boundingBox(),top);
    await named('New chat').press('ArrowDown');
    assert.equal(await tree.locator(':focus').getAttribute('title'),'Open New chat');
    await key('ArrowUp');
    assert.equal(await head.locator(':focus').getAttribute('title'),'New project');
    // Some room stays free below the archive with the guide.
    await page.setViewportSize({width:1200,height:900});
    const mark = button => button.getByRole('img').getAttribute('aria-label');
    const activeMark = () => mark(tree.locator('.current .primary'));
    assert.equal(await activeMark(),'Agent');
    assert.equal(await mark(row('Competitor research')),'Antigravity');
    await tree.locator('img.harness').evaluateAll(images => Promise.all(images.map(image => image.decode())));
    const shadow = el => getComputedStyle(el).boxShadow;
    const draftEdge = await at('.draft-shell').evaluate(shadow);
    assert.notEqual(draftEdge, 'none');
    assert.equal(draftEdge, await row('Website').locator('..').evaluate(shadow));
    const change = async (name,choice) => {
      await projectRow(tree,name).click({button:'right'});
      await at('.sidebar-menu.show').getByRole('menuitem',{name:choice}).click();
    };
    const piece = tree.locator('.piece');
    const settings = projectRow(tree,'Development');
    // The state of the chats comes after the folder in a closed project.
    assert.match(await settings.getAttribute('title'),/^\/work\/website( · |$)/);
    assert.match(await projectRow(tree,'Marketing').getAttribute('title'),/^Project: Marketing( · |$)/);
    const pick = name => tree.getByRole('radio',{name,exact:true});
    const card = name => projectRow(tree,name).locator('../..');
    const iconOf = place => place.locator('.project-icon image').getAttribute('href');
    // A card without a color still takes its tint from its parent.
    const neutralAt = name => card(name).evaluate(node => {
      const sibling = document.createElement('div');
      sibling.className = 'project';
      node.after(sibling);
      const fill = getComputedStyle(sibling).backgroundColor;
      sibling.remove();
      return fill;
    });
    const neutral = await neutralAt('Development');
    const violet = await surface(card('Product launch'));
    assert.notEqual(violet,await neutralAt('Product launch'));
    for (const fill of [neutral,violet]) assert.match(fill,/0\.5\)$/);
    const defaults = async name => {
      assert.equal(await surface(card(name)),await neutralAt(name));
    };
    await defaults('Development');
    await defaults('Marketing');
    // The menu names the project and shows what is set now.
    await projectRow(tree,'Product launch').click({button:'right'});
    const look = at('.sidebar-menu.show');
    assert.equal(await look.locator('.title').innerText(),'Product launch');
    const now = await iconOf(projectRow(tree,'Product launch'));
    assert.equal(await iconOf(look.locator('.menu-head')),now);
    assert.equal(await iconOf(look.getByRole('menuitem',{name:'Change Icon'})),now);
    if (process.env.SHOTS) {await page.waitForTimeout(400); await page.screenshot({path:process.env.SHOTS+'/project-menu.png'})}
    await key('Escape');
    assert.equal(await at('.sidebar-menu').locator('*').count(),0,'a closed menu is empty');
    // A press on the icon opens the project, as on its name. It never edits.
    const mainIcon = settings.locator('.project-icon');
    for (const open of ['false','true']) {
      await mainIcon.click();
      assert.equal(await settings.getAttribute('aria-expanded'),open);
    }
    const pathOf = () => iconOf(settings);
    const folderPath = await pathOf();
    await change('Development','Change Icon');
    assert.ok(await pick('Code block').isChecked());
    assert.equal(await piece.getByRole('radio').count(),7);
    await pick('Star').check();
    const star = await pathOf();
    assert.notEqual(star,folderPath,'the project shows the icon at once');
    await key('Escape');
    assert.equal(await piece.count(),0);
    assert.equal(await pathOf(),folderPath,'Escape brings the old icon back');
    assert.ok(await settings.evaluate(el => el.getRootNode().activeElement === el));
    // All icons are behind the button. The chosen one takes the last place of the row.
    await change('Development','Change Icon');
    const more = piece.getByRole('button',{name:'More icons'});
    await more.press('Enter');
    assert.equal(await more.getAttribute('aria-expanded'),'true','Enter opens the panel and keeps the card');
    assert.ok(await piece.locator('.icon-library').getByRole('radio').count() > 100);
    await piece.locator('.icon-library').getByRole('radio',{name:'Paw',exact:true}).check();
    assert.ok(await piece.locator('.quick-icons').getByRole('radio',{name:'Paw'}).isChecked());
    assert.notEqual(await pathOf(),folderPath);
    const [cardBox,area] = await Promise.all([piece,tree.locator('nav')].map(place => place.boundingBox()));
    assert.ok(cardBox.y >= area.y && cardBox.y + cardBox.height <= area.y + area.height,'the open card stays in the sidebar');
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/project-icons.png'});
    await key('Escape');
    assert.equal(await pathOf(),folderPath);
    await change('Development','Change Icon');
    await pick('Star').check();
    await key('Enter');
    await change('Development','Change Color');
    assert.ok(await pick('No color').isChecked());
    assert.ok((await piece.locator('legend').boundingBox()).width <= 1,'the card does not repeat what the user chose');
    assert.ok(await piece.locator('.color-picker').isHidden());
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/project-color.png'});
    // The rainbow at the end of the row opens the picker for any other color.
    const custom = piece.getByRole('button',{name:'Custom color'}),value = piece.getByLabel('Color value'),format = piece.locator('.color-format');
    const devCard = settings.locator('../..');
    await custom.press('Enter');
    assert.equal(await custom.getAttribute('aria-expanded'),'true','Enter opens the picker and keeps the card');
    await value.fill('rgb(192, 38, 211)');
    const magenta = await surface(devCard);
    assert.notEqual(magenta,neutral,'the project shows the color at once');
    assert.equal(await format.innerText(),'RGB');
    await format.click();
    const still = async name => {await page.waitForTimeout(400); await page.screenshot({path:`${process.env.SHOTS}/${name}.png`})};
    if (process.env.SHOTS) await still('project-color-formats');
    await piece.getByRole('menuitemradio',{name:'HEX'}).click();
    assert.equal(await value.inputValue(),'#c026d3');
    // A press elsewhere in the card closes only the menu.
    await format.click();
    await piece.locator('.color-hue').click();
    assert.equal(await piece.getByRole('menuitemradio').count(),0);
    await value.fill('#c026d3');
    if (process.env.SHOTS) await still('project-custom-color');
    const [colorBox,sidebarBox] = await Promise.all([piece,tree.locator('nav')].map(place => place.boundingBox()));
    assert.ok(colorBox.y >= sidebarBox.y && colorBox.y + colorBox.height <= sidebarBox.y + sidebarBox.height,'the open card stays in the sidebar');
    await key('Escape');
    assert.equal(await piece.count(),0);
    assert.equal(await surface(devCard),neutral,'Escape brings the old color back');
    // The same with the buttons of the card.
    await change('Development','Change Color');
    await pick('Teal').check();
    assert.notEqual(await surface(devCard),neutral);
    await piece.getByRole('button',{name:'Cancel'}).click();
    assert.equal(await piece.count(),0);
    assert.equal(await surface(devCard),neutral,'Cancel brings the old color back');
    assert.ok(await settings.evaluate(el => el.getRootNode().activeElement === el));
    await change('Development','Change Color');
    await custom.click();
    await value.fill('#c026d3');
    await piece.getByRole('button',{name:'Apply'}).click();
    assert.equal(await piece.count(),0);
    assert.equal(await surface(devCard),magenta);
    await change('Development','Change Color');
    assert.ok(await custom.evaluate(el => el.classList.contains('chosen')));
    await pick('Coral').check();
    assert.equal(await pathOf(),star,'the color is only for the card');
    await input.click();
    assert.equal(await piece.count(),0,'a press elsewhere keeps the choice');
    const coral = await surface(settings.locator('../..'));
    assert.notEqual(neutral,coral);
    const tint = () => devCard.evaluate(el => el.style.getPropertyValue('--local-tint'));
    const savedTint = await tint();
    assert.ok(savedTint);
    const savedAppearance = async (parentColor = violet) => {
      assert.equal(await pathOf(),star);
      assert.equal(await surface(card('Product launch')),parentColor);
      assert.equal(await tint(),savedTint);
      assert.notEqual(await surface(devCard),await neutralAt('Development'));
      if (parentColor === violet) assert.equal(await surface(devCard),coral);
      const bounds = await devCard.boundingBox();
      const last = await row('Backend').boundingBox();
      assert.ok(bounds.y + bounds.height > last.y + last.height);
    };
    await savedAppearance();
    await projectRow(tree,'Marketing').dragTo(projectRow(tree,'Development'));
    await defaults('Marketing');
    await tree.getByText('Undo',{exact:true}).click();
    await defaults('Marketing');
    await change('Marketing','Change Icon');
    await pick('Megaphone').check();
    await key('Enter');
    await change('Product launch','Change Color');
    await pick('No color').check();
    await key('Enter');
    await defaults('Marketing');
    await savedAppearance(await neutralAt('Product launch'));
    await change('Product launch','Change Color');
    await pick('Violet').check();
    await key('Enter');
    await defaults('Marketing');
    await savedAppearance();
    await at('#agent').click();
    await at('.pop.show').getByText('Antigravity',{exact:true}).click();
    assert.equal(await at('#agent').innerText(),'Antigravity');
    assert.equal(await activeMark(),'Agent');
    const originalFolder = await at('#folder .path').innerText();
    await input.fill('Stay in launcher');
    const positions = () => tree.locator('.row').evaluateAll(rows => rows.map(r => r.getBoundingClientRect().top));
    const checkLauncher = async () => {
      assert.equal(await tree.locator('.current').count(),1);
      // A chat without an agent has no menu. One whose agent starts has it, but cannot close yet.
      await tree.locator('.current').click({button:'right'});
      const menu = at('.sidebar-menu.show');
      if (!await menu.count()) return;
      for (const name of ['Archive','Delete']) assert.ok(await menu.getByRole('menuitem',{name,exact:true}).isDisabled(),name);
      await page.keyboard.press('Escape');
    };
    await checkLauncher();
    await visit('Website');
    assert.equal(await row('New chat').count(),1,'a new chat with a text keeps its row');
    // Only the archive with the guide.
    assert.equal(await tree.locator('.history').count(),1);
    assert.equal(await activeMark(),'Codex');
    assert.ok((await at('#caption').getAttribute('title')).endsWith(await activeMark()));
    const font = locator => locator.evaluate(el => {
      const {fontFamily,fontSize,lineHeight} = getComputedStyle(el);
      return {fontFamily,fontSize,lineHeight};
    });
    const body = await font(at('#chat .response p').first());
    for (const kind of ['group','topic']) {
      assert.deepEqual(await font(tree.locator('.'+kind+' .name').first()),body);
    }
    assert.match(await at('#chat').innerText(),/pricing page/);
    if (native) {
      await at('.inspect').click();
      await at('.plans section:last-child button').click();
      await at('.review-thread [data-act=comment]').click();
      const comment = at('.review-thread textarea');
      await comment.fill('Keep this note on the Studio button.');
      await comment.press('Enter');
    }
    await input.fill('Website only');
    const panel = at('#zoomPanel');
    const scale = () => at('body').evaluate(el => Number(getComputedStyle(el).zoom));
    const height = async locator => (await locator.boundingBox()).height;
    const caption = await height(at('#titlebar'));
    const original = await height(input);
    await key('Control+-');
    // The panel hides after two seconds unless the pointer is on it.
    await panel.hover();
    assert.equal(await scale(),.9);
    assert.ok(await height(input) < original);
    assert.equal(await panel.locator('output').innerText(),'90%');
    const panelSize = await panel.boundingBox();
    await panel.getByRole('button',{name:'Zoom in'}).click();
    assert.equal(await scale(),1);
    await panel.getByRole('button',{name:'Zoom out'}).click();
    assert.equal(await scale(),.9);
    await panel.getByRole('button',{name:'Reset'}).click();
    assert.equal(await scale(),1);
    assert.equal(await at('#input:focus').count(),1);
    await key('Control+Shift+Equal');
    assert.equal(await scale(),1.1);
    assert.deepEqual(await panel.boundingBox(),panelSize);
    assert.equal(await height(at('#titlebar')),caption);
    await key('Escape');
    assert.ok(await panel.isHidden());
    const before = await positions();
    await row('Website').focus();
    await key('ArrowDown');
    await key('Enter');
    await waitForChat('Backend');
    assert.deepEqual(await positions(),before);
    assert.equal(await activeMark(),'Claude Code');
    assert.ok((await at('#caption').getAttribute('title')).endsWith(await activeMark()));
    assert.equal(await scale(),1.1);
    assert.ok(await panel.isHidden());
    await key('Control+=');
    assert.equal(await scale(),1.2);
    assert.match(await at('#chat').innerText(),/charging twice/);
    assert.equal(await input.inputValue(),'');
    await input.fill('Backend only');
    if (native) {
      // Simulate the old split with the selected chat in Work and an archived chat in Home.
      await page.evaluate(() => {
        const saved = captureSession();
        const projects = saved.projects;
        const home = {...projects.root,type:'workspace',name:'Home'};
        const work = {...home,id:'n'+(++projects.serial),name:'Work',children:[]};
        const launch = home.children.findIndex(item => item.name === 'Product launch');
        work.children.push(...home.children.splice(launch,1));
        home.children.find(item => item.name === 'Tax return').parked = true;
        delete projects.root;
        Object.assign(projects,{spaces:[home,work],space:work.id,history:true});
        sessionStorage.setItem('restore',JSON.stringify(saved));
      });
      await page.reload();
      await waitForChat('Backend');
      assert.equal(await input.inputValue(),'Backend only');
      await named('Restore Tax return').waitFor();
      await named('Show or hide archived chats').click();
      assert.equal(await row('New chat').count(),1,'its row is there again');
      await edge.press('ArrowRight');
      const savedWidth = await width();
      await toggle.click();
      await reloadNative(page);
      await at('#topic').filter({hasText:'Backend'}).waitFor({state:'attached'});
      assert.ok(await tree.isHidden());
      await key('Control+Alt+b');
      await waitForChat('Backend');
      assert.equal(await width(),savedWidth);
      await edge.press('Enter');
      await savedAppearance();
      assert.equal(await input.inputValue(),'Backend only');
      assert.equal(await activeMark(),'Claude Code');
      assert.equal(await scale(),1.2);
      assert.ok(await panel.isHidden());
      await key('Control+Shift+N');
      await page.evaluate(() => runner.openRecent(5));
      assert.deepEqual(await page.evaluate(() => messages.map(m => m.type)),['ready','open','recent']);
    }
    await visit('Website');
    assert.equal(await input.inputValue(),'Website only');
    assert.equal(await scale(),1.2);
    await key('Control+0');
    assert.equal(await scale(),1);
    if (native) {
      await at('.annotations header button').click();
      await at('.annotations .jump-note').click();
      assert.equal(await at('.review-thread textarea').inputValue(),'Keep this note on the Studio button.');
      assert.ok(await at('.plans section:last-child button.review-current').isVisible());
      await key('Escape');
      await at('.annotations .remove-note').click();
    }
    await row('New chat').click();
    await at('body.home').waitFor();
    assert.equal(await input.inputValue(),'Stay in launcher');
    assert.equal(await at('#agent').innerText(),'Antigravity');
    assert.equal(await activeMark(),'Agent');
    await visit('Morning photo walk');
    assert.equal(await at('.quote-tag').count(),9);
    await at('#chat').evaluate(el => {el.scrollTop=100;});
    await visit('Backend');
    await visit('Morning photo walk');
    assert.equal(await at('#chat').evaluate(el => el.scrollTop),100);
    await row('Website').dragTo(projectRow(tree,'Marketing'));
    await tree.getByText('Moved Website to Marketing').waitFor();
    await tree.getByText('Undo',{exact:true}).click();
    await row('Website').focus();
    for (const k of ['Space','ArrowDown','ArrowDown','ArrowDown','Space']) await key(k);
    await tree.getByText('Moved Website to Marketing').waitFor();
    await tree.getByText('Undo',{exact:true}).click();
    // Below the last row, a chat goes to the end of the top level.
    const viewport = page.viewportSize();
    const extra = await tree.locator('#list').evaluate(el => el.scrollHeight - el.clientHeight);
    await page.setViewportSize({...viewport,height:viewport.height + extra + 64});
    const toEnd = async name => {
      const list = tree.locator('#list');
      const targetPosition = await list.evaluate(el => {
        const bottom = el.lastElementChild.getBoundingClientRect().bottom - el.getBoundingClientRect().top;
        return {x:el.clientWidth/2,y:(bottom + el.clientHeight)/2};
      });
      await row(name).dragTo(list,{targetPosition});
    };
    await toEnd('Website');
    await tree.getByText('Moved Website to top level').waitFor();
    await tree.getByText('Undo',{exact:true}).click();
    if (!native) {
      const notice = tree.locator('#notice');
      await toEnd('Morning photo walk');
      await notice.getByText('Reordered Morning photo walk').hover();
      await page.waitForTimeout(5500);
      assert.ok(await notice.isVisible());
      await row('Backend').hover();
      await page.waitForTimeout(4000);
      assert.ok(await notice.isVisible());
      await notice.waitFor({state:'hidden',timeout:2000});
    }
    await page.setViewportSize(viewport);
    await projectRow(tree,'Development').hover();
    await named('New chat in Development').click();
    await at('body.home').waitFor();
    assert.equal(await at('#folder .path').innerText(),'/work/website');
    assert.equal(await at('#input:focus').count(),1);
    assert.equal(await activeMark(),'Agent');
    await at('#agent').click();
    await at('.pop.show').getByText('Codex',{exact:true}).click();
    await input.fill('A new project chat');
    await checkLauncher();
    await row('Website').press('Enter');
    await waitForChat('Website');
    assert.equal(await tree.locator('.topic .harness[aria-label=Agent]').count(),2,'both new chats with a text keep their rows');
    const inDevelopment = card('Development').getByTitle(/^Open New chat( · |$)/);
    await projectRow(tree,'Development').hover();
    await inDevelopment.click();
    await at('body.home').waitFor();
    assert.equal(await input.inputValue(),'A new project chat');
    await input.press('Enter');
    await at('body:not(.home)').waitFor();
    // The message is sent, so the chat has its row before the agent runs.
    await tree.locator('.current.s-working').waitFor();
    assert.equal(await activeMark(),'Codex');
    // Nothing can close the chat until the agent runs, so the clock starts only after this look.
    await checkLauncher();
    await page.locator('#play').click();
    await visit('Website');
    assert.equal(await mark(inDevelopment),'Codex');
    await inDevelopment.click();
    await inDevelopment.and(at('[aria-current=true]')).waitFor();
    await at('#chat .bubble').filter({hasText:'A new project chat'}).waitFor();
    await key('Escape');
    await at('body.home').waitFor();
    assert.equal(await activeMark(),'Agent');
    await checkLauncher();
    assert.equal(await input.inputValue(),'A new project chat');
    await page.locator('#play').click();
    if (!native) await page.locator('#tools').selectOption('fail');
    await input.press('Enter');
    if (!native) {
      await at('#retryLaunch').waitFor();
      await tree.locator('.current.s-failed').waitFor();
      assert.equal(await activeMark(),'Codex');
      await checkLauncher();
      // The launch goes on and ends while the user is in another chat.
      await page.locator('#play').click();
      await at('#retryLaunch').click();
      await visit('Website');
      await tree.locator('.row.s-working').filter({hasText:'New chat'}).waitFor();
      await page.locator('#play').click();
      await visit('A new project chat');
    }
    await at('#chat').getByText(/simulated session/).waitFor();
    await waitForChat('A new project chat');
    assert.equal(await activeMark(),'Codex');
    await page.locator('#play').click();
    await input.fill('Another message');
    await input.press('Enter');
    // The agent works on while the user is in another chat.
    await visit('Website');
    await tree.locator('.row.s-working').filter({hasText:'A new project chat'}).waitFor();
    await visit('A new project chat');
    await at('#chat .now').waitFor();
    assert.equal(await at('#chat').getByText('Stopped.').count(),0);
    await page.locator('#play').click();
    await chooseIn(row('Website'),'Archive');
    await named('Show or hide archived chats in Development').click();
    assert.equal(await mark(named('Restore Website')),'Codex');
    await named('Restore Website').click();
    await waitForChat('Website');
    assert.equal(await input.inputValue(),'Website only');
    await projectRow(tree,'Marketing').hover();
    await named('New project in Marketing').click();
    assert.ok(await pick('No color').isChecked());
    await tree.locator('#new-name').fill('Campaign');
    await tree.getByRole('button',{name:'More icons'}).click();
    // The keys of the search neither create the project nor close its window.
    const search = tree.getByRole('textbox',{name:'Search icons'});
    await search.press('Enter');
    await search.fill('zzzz');
    await search.press('Escape');
    await search.fill('cup');
    await search.press('Enter');
    assert.ok(await tree.locator('#new-name').isVisible());
    assert.ok(await tree.locator('.icon-library').getByRole('radio',{name:'Trophy',exact:true}).isChecked());
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/project-new-icons.png'});
    await pick('Olive').check();
    await key('Enter');
    assert.notEqual(await surface(card('Campaign')),await neutralAt('Campaign'));
    await change('Campaign','Change Color');
    assert.ok(await pick('Olive').isChecked());
    await key('Escape');
    // The name is edited in its row, and a new drawing of the tree keeps the text and the caret.
    const nameField = tree.getByRole('textbox',{name:'Project name'});
    await projectRow(tree,'Campaign').press('F2');
    await nameField.fill('Discarded');
    await key('Escape');
    await projectRow(tree,'Campaign').waitFor();
    await change('Campaign','Rename');
    await page.keyboard.type('Spring');
    await key('ArrowLeft');
    // Another chat gets its name from the agent meanwhile.
    const id = await row('Backend').locator('..').getAttribute('data-id');
    const other = tree.locator(`.row[data-id="${id}"]`);
    for (const title of ['Backend work','Backend']) {
      await at('body').evaluate((_,{id,title}) => {
        const chat = demo.projects.chat(id);
        const session = {demo:{sessionInfo:() => ({title,harness:chat.harness}),agent:() => chat.agent ?? {state:'idle'},terminals:() => []}};
        demo.projects.update(session,chat);
      },{id,title});
      assert.equal(await other.locator('.name').innerText(),title);
    }
    await page.keyboard.type('n');
    assert.equal(await nameField.inputValue(),'Sprinng');
    await nameField.fill('  ');
    await key('Enter');
    await projectRow(tree,'Campaign').press('F2');
    await nameField.fill('Spring sale');
    await key('Enter');
    await projectRow(tree,'Spring sale').press('F2');
    await nameField.fill('Campaign');
    await input.click();
    await projectRow(tree,'Campaign').press('Shift+F10');
    await at('.sidebar-menu.show').waitFor();
    await key('Escape');
    assert.ok(await projectRow(tree,'Campaign').evaluate(el => el.getRootNode().activeElement === el));
    await change('Campaign','Set Default Folder');
    await page.locator('.folder-menu.show').getByText('Choose Folder…').click();
    await page.getByLabel('Folder path').fill('/work/design');
    await key('Enter');
    await page.locator('.folder-dialog').waitFor({state:'hidden'});
    await projectRow(tree,'Campaign').hover();
    await named('New chat in Campaign').click();
    await at('body.home').waitFor();
    assert.equal(await at('#folder .path').innerText(),'/work/design');
    await at('button#folder').click();
    await app.getByText('Automatic',{exact:true}).click();
    assert.equal(await at('#folder .path').innerText(),'Automatic');
    await named('New project').click();
    await tree.locator('#new-name').fill('Personal');
    const dialogColors = tree.locator('dialog .color-choices');
    await dialogColors.getByRole('button',{name:'Custom color'}).click();
    await dialogColors.getByLabel('Color value').fill('#c026d3');
    if (process.env.SHOTS) await still('new-project-color');
    await tree.locator('#new-name').press('Enter');
    assert.notEqual(await surface(card('Personal')),await neutralAt('Personal'),'a new project gets its custom color');
    await projectRow(tree,'Personal').press('ArrowLeft');
    await key('ArrowLeft');
    assert.equal(await head.locator(':focus').getAttribute('title'),'New project');
    await key('Tab');
    await key('Enter');
    await tree.locator('#list > .entry > .topic.current').waitFor();
    assert.equal(await input.inputValue(),'','a new chat is empty');
    await tree.locator('#list > .entry > .topic .primary').and(row('New chat')).click();
    assert.equal(await at('#folder .path').innerText(),originalFolder);
    assert.equal(await input.inputValue(),'Stay in launcher');
    assert.equal(await card('Campaign').locator('.topic').count(),0);
    await projectRow(tree,'Personal').hover();
    await named('New chat in Personal').click();
    await card('Personal').locator('.topic.current').waitFor();
    await at('body.home #folder .path').filter({hasText:'Automatic'}).waitFor();
    assert.equal(await at('#folder .path').innerText(),'Automatic');
    await page.setViewportSize({width:700,height:800});
    await tree.waitFor({state:'hidden'});
    await toggle.click();
    await row('Backend').click();
    await at('#topic').filter({hasText:'Backend'}).waitFor({state:'attached'});
    await tree.waitFor({state:'hidden'});
    await page.setViewportSize({width:1100,height:800});
    await tree.waitFor();
    assert.equal(await page.locator('#windows option').count(),1);
    await checkOperations(page);
    assert.deepEqual(errors,[]);
  } finally {await page.close();}
}

(async () => {
  const browser = await chromium.launch();
  try {
    await check(browser,false);
    await check(browser,true);
    console.log('Project tree, isolated chats, drafts, simulated launch, drag and live reload passed.');
  } finally {await browser.close();}
})();
