// Rename a chat and change its icon from the chat header.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {openView} = require('./lib/panel.cjs');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({viewport:{width:1280,height:800}});
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on('pageerror',e => errors.push(e.stack));
  const shot = name => process.env.SHOTS && page.screenshot({path:process.env.SHOTS+'/'+name+'.png'});
  try {
    await page.goto(pathToFileURL('prototype.html').href+'#projects');
    const app = appOf(page),at = selector => app.locator(selector);
    const row = name => at('#projects').getByTitle(new RegExp('^Open '+name+'( · |$)'));
    const title = at('#paneTitle');
    const panel = at('#chatLook');
    const pick = name => panel.getByRole('radio',{name,exact:true});
    const mark = locator => locator.locator('.harness').evaluate(el => el.src ?? el.querySelector('image').getAttribute('href'));
    const fill = name => row(name).evaluate(el => {
      const {backgroundColor,backgroundImage} = getComputedStyle(el.closest('.row'));
      return backgroundColor+backgroundImage;
    });
    const visit = async name => {
      await row(name).click();
      await title.filter({hasText:name}).waitFor();
    };

    await visit('Backend');
    assert.equal(await mark(title),await mark(row('Backend')));
    // The title shows that it can be pressed, in the same way as the button next to it.
    const plate = locator => locator.evaluate(el => getComputedStyle(el,'::before').boxShadow);
    const raised = await plate(at('#actToggle'));
    assert.notEqual(raised,'none');
    assert.equal(await plate(title.locator('..')),raised);
    await shot('header-before');
    await title.click();
    assert.ok(await pick('Agent icon').isChecked());
    assert.equal(await at('#chatName').evaluate(el => el.value.slice(el.selectionStart,el.selectionEnd)),'Backend');
    await page.keyboard.type('Payments');
    await row('Payments').waitFor();
    // A color tints the card and leaves the agent's own icon alone. "No color" clears it.
    const selected = await fill('Payments');
    const harness = await mark(title);
    await pick('Teal').click();
    assert.ok(await pick('Agent icon').isChecked());
    assert.equal(await mark(title),harness);
    assert.equal(await mark(row('Payments')),harness);
    assert.notEqual(await fill('Payments'),selected);
    const headerTint = () => at('#chatHeader').evaluate(el => getComputedStyle(el).backgroundImage);
    assert.ok((await fill('Payments')).endsWith(await headerTint()));
    // The top of the chat is the white of the paper with a little of the color.
    const top = () => at('#main').evaluate(el => getComputedStyle(el).backgroundImage.match(/rgb\(.*?\)/)[0]);
    assert.equal(await top(),'rgb(250, 253, 248)');
    // The main button of the composer takes the color of the chat, at one lightness. Its icon is in the center.
    const button = () => at('#send').evaluate(el => {
      const [outer,icon] = [el,el.querySelector('svg')].map(node => node.getBoundingClientRect());
      return {fill:getComputedStyle(el).backgroundColor,
        dx:Math.round(icon.x*2+icon.width-outer.x*2-outer.width),dy:Math.round(icon.y*2+icon.height-outer.y*2-outer.height)};
    });
    const tealButton = await button();
    assert.match(tealButton.fill,/^oklch\(0\.6 /);
    assert.deepEqual([tealButton.dx,tealButton.dy],[0,0]);
    await pick('No color').click();
    assert.equal(await headerTint(),'none');
    assert.equal(await top(),'rgb(255, 253, 249)');
    const plainButton = (await button()).fill;
    assert.match(plainButton,/^oklch\(0\.6 /);
    assert.notEqual(plainButton,tealButton.fill);
    assert.equal(await fill('Payments'),selected);
    await pick('Teal').click();
    await pick('Planet').click();
    assert.ok(await pick('Teal').isChecked());
    assert.equal(await mark(title),await mark(row('Payments')));
    await shot('open');

    // The library and an upload fill the last quick slot.
    await panel.getByRole('button',{name:'More icons'}).press('Enter');
    const library = at('#chatLook .icon-library'),search = panel.getByRole('textbox',{name:'Search icons'});
    const hasFocus = locator => locator.evaluate(el => el.getRootNode().activeElement === el);
    assert.ok(await hasFocus(search),'the user can type at once');
    // An image of an SVG takes 1 ms, so 118 of them stopped the page.
    assert.equal(await library.locator('img').count(),0);
    const all = await library.getByRole('radio').count(),{height} = await library.boundingBox();
    assert.ok(all > 100);
    await search.pressSequentially('питом');
    assert.deepEqual(await library.getByRole('radio').evaluateAll(inputs => inputs.map(input => input.value)),['Paw']);
    assert.equal((await library.boundingBox()).height,height,'the panel keeps its height');
    await shot('search');
    await search.press('Enter');
    assert.ok(await at('#chatLook .quick-icons').getByRole('radio',{name:'Paw'}).isChecked());
    assert.ok(await hasFocus(library.getByRole('radio',{name:'Paw'})));
    assert.equal(await mark(title),await mark(row('Payments')));
    await search.fill('<zzzz>');
    await library.getByText('No icon for “<zzzz>”').waitFor();
    await shot('search-none');
    await search.press('Enter');
    await search.press('Escape');
    assert.equal(await search.inputValue(),'','the first Escape takes the words away');
    assert.equal(await library.getByRole('radio').count(),all);
    assert.ok(await library.getByRole('radio',{name:'Paw'}).isChecked());
    await library.getByRole('radio',{name:'Trophy'}).click();
    assert.ok(await at('#chatLook .quick-icons').getByRole('radio',{name:'Trophy'}).isChecked());
    assert.equal(await mark(title),await mark(row('Payments')));
    await shot('library');
    await at('#chatLook [type=file]').setInputFiles({name:'notes.png',mimeType:'image/png',buffer:Buffer.from('not an image')});
    await at('#chatLook .icon-picker [role=alert]').filter({hasText:'Cannot read'}).waitFor();
    assert.ok(await at('#chatLook .quick-icons').getByRole('radio',{name:'Trophy'}).isChecked());
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 20"><rect width="40" height="20" fill="#d2f"/></svg>';
    await at('#chatLook [type=file]').setInputFiles({name:'mark.svg',mimeType:'image/svg+xml',buffer:Buffer.from(svg)});
    await pick('Your image').waitFor();
    assert.ok((await mark(row('Payments'))).startsWith('data:image/png'));
    assert.equal(await at('#chatLook .icon-picker [role=alert]').innerText(),'');
    await shot('upload');

    // The rainbow circle takes over from the chosen color. A ready color closes the picker.
    const teal = await fill('Payments');
    const custom = panel.getByRole('button',{name:'Custom color'});
    const picker = at('#chatColors .look-extra');
    await custom.click();
    assert.ok(await at('#chatLook .icon-picker .look-extra').isHidden());
    assert.equal(await panel.locator('[name=color]:checked').count(),0);
    assert.equal(await picker.locator('input').inputValue(),'#208579');
    await picker.locator('input').fill('#c026d3');
    assert.notEqual(await fill('Payments'),teal);
    await shot('custom-color');
    await pick('Teal').click();
    assert.ok(await picker.isHidden());
    assert.ok(!await custom.evaluate(el => el.classList.contains('chosen')));
    assert.equal(await fill('Payments'),teal);
    await pick('Planet').click();
    await panel.getByRole('button',{name:'Apply'}).click();
    assert.ok(await panel.isHidden());
    const chosen = await mark(row('Payments'));
    const chosenFill = await fill('Payments');

    // Escape restores the name and icon without reaching the chat.
    await title.click();
    await page.keyboard.type('Discard me');
    await pick('Food').click();
    await pick('Coral').click();
    await page.keyboard.press('Escape');
    assert.ok(await panel.isHidden());
    assert.equal(await title.innerText(),'Payments');
    assert.equal(await mark(row('Payments')),chosen);
    assert.equal(await fill('Payments'),chosenFill);

    // An empty name keeps the old one. Clicking away keeps the changes.
    await title.click();
    await at('#chatName').fill('');
    await at('#input').click();
    assert.ok(await panel.isHidden());
    assert.equal(await title.innerText(),'Payments');

    // Reset shows the default name at once, Escape takes the reset back, and a new name goes on from there.
    const resetName = panel.getByRole('button',{name:'Reset to default name'});
    await title.click();
    await resetName.click();
    await row('Backend').waitFor();
    assert.equal(await at('#chatName').inputValue(),'Backend');
    assert.ok(await resetName.isDisabled());
    await shot('reset-name');
    await page.keyboard.press('Escape');
    await row('Payments').waitFor();
    await title.click();
    await resetName.press('Enter');
    await page.keyboard.press('Enter');
    assert.ok(await panel.isHidden());
    assert.equal(await title.innerText(),'Backend');
    await title.click();
    assert.ok(await resetName.isDisabled(),'the name is the default one already');
    await page.keyboard.type('Payments');
    assert.ok(await resetName.isEnabled());
    await page.keyboard.press('Enter');
    await row('Payments').waitFor();

    // The look belongs to the chat, stays after switching and can be reset.
    await visit('Website');
    assert.equal(await mark(title),await mark(row('Website')));
    assert.equal(await mark(row('Payments')),chosen);
    await at('#input').hover();
    const rest = await fill('Payments');
    assert.notEqual(rest,chosenFill);
    assert.notEqual(rest,await fill('Competitor research'));
    await shot('unselected');
    await visit('Payments');
    assert.equal(await mark(title),chosen);
    await shot('kept');

    // Every view of the side panel has the header tint and the paper of the chat, see "Panels" in docs/design.md.
    const shared = () => at('#main').evaluate(main => {
      const style = selector => getComputedStyle(main.querySelector(selector));
      return {tints:new Set(['#chatHeader','#panelHeader'].map(id => style(id).backgroundImage)).size,
        paper:getComputedStyle(main).backgroundImage.startsWith('linear-gradient'),
        history:style('#activity').backgroundColor,document:style('#documents').backgroundColor};
    });
    await openView(app,'History');
    assert.deepEqual(await shared(),{tints:1,paper:true,history:'rgba(0, 0, 0, 0)',document:'rgba(0, 0, 0, 0)'});
    await shot('history');
    // A colored chat must not keep the white stop when another window switches to Dark.
    const {change} = require('./lib/theme-contrast.cjs');
    await change(page,{style:'Circus',mode:'Dark',palette:'Paper'});
    await at('html[data-theme=ink]').waitFor();
    assert.ok(await at('#main').evaluate(el => {
      const {backgroundImage,backgroundAttachment} = getComputedStyle(el);
      const first = backgroundImage.match(/^linear-gradient\((.*) 14%,/);
      if (!first || backgroundAttachment !== 'fixed') return false;
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.fillStyle = first[1];
      ctx.fillRect(0,0,1,1);
      const [r,g,b] = ctx.getImageData(0,0,1,1).data;
      return Math.max(r,g,b) < 128 && g > r;
    }),'the top of the chat is not dark teal');
    assert.equal((await shared()).history,'rgba(0, 0, 0, 0)');
    await change(page,null);
    await at('html[data-theme=paper]').waitFor();
    await at('#closePane').click();
    await at('#sidebarToggle').click();
    await title.click();
    await pick('Agent icon').click();
    await pick('No color').click();
    await page.keyboard.press('Enter');
    await at('#sidebarToggle').click();
    assert.equal(await mark(title),harness);
    assert.equal(await mark(row('Payments')),harness);
    assert.equal(await fill('Payments'),selected);

    // A new chat switches to the connected harness's icon in both places.
    await at('.sidebar-head').getByRole('button',{name:'New chat'}).click();
    await at('#input').fill('Hello');
    await at('#input').press('Enter');
    await at('#paneTitle:enabled .harness > image').waitFor({timeout:15000});
    assert.equal(await mark(title),await mark(at('#projects .current')));
    await shot('launched');

    await page.setViewportSize({width:360,height:700});
    await title.click();
    const box = await panel.boundingBox();
    assert.ok(box.x >= 0 && box.x+box.width <= 360);
    await shot('narrow');
    await page.keyboard.press('Escape');
    assert.deepEqual(errors,[]);
    console.log('Chat name, icon, color, cancel and reset passed.');
  } finally {await browser.close();}
})().catch(error => {console.error(error); process.exitCode = 1;});
