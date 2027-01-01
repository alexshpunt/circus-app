// A raised button keeps equal gaps to the edges of the card or bar that holds it, in every panel.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {openView,openFile} = require('./lib/panel.cjs');
const {chromium} = require('./lib/browser.cjs');
const {appOf,openLook} = require('./lib/app.cjs');
const {chooseIn} = require('./lib/projects.cjs');
const uneven = require('./lib/gaps.cjs');

// In the tree every gap is the same: around cards, around their buttons and between two buttons.
function treeGaps(tree) {
  const gaps = {};
  const add = (name,value) => (gaps[name] ??= new Set()).add(Math.round(value*100)/100);
  const plate = el => {
    const box = el.getBoundingClientRect(),part = getComputedStyle(el,'::before');
    return {left:box.left+parseFloat(part.left),right:box.right-parseFloat(part.right),top:box.top+parseFloat(part.top),bottom:box.bottom-parseFloat(part.bottom)};
  };
  for (const row of tree.querySelectorAll('.row')) {
    const edge = row.getBoundingClientRect(),buttons = [...row.querySelectorAll('.icon-button')].filter(el => el.checkVisibility()).map(plate);
    buttons.forEach((button,i) => {
      add('above a button',button.top-edge.top);
      // The buttons stand in the first line. The line with the icons is in the padding below it.
      add('below a button',edge.bottom-parseFloat(getComputedStyle(row).paddingBottom)-button.bottom);
      add('right of a button',(buttons[i+1]?.left ?? edge.right)-button.right);
    });
  }
  for (const card of tree.querySelectorAll('.entry')) {
    const box = card.getBoundingClientRect(),next = card.nextElementSibling,holder = card.parentElement.closest('.project');
    if (next) add('between cards',next.getBoundingClientRect().top-box.bottom);
    if (!holder) continue;
    const outer = holder.getBoundingClientRect();
    add('right of a card',outer.right-box.right);
    if (!next) add('below the last card',outer.bottom-box.bottom);
  }
  return Object.fromEntries(Object.entries(gaps).map(([name,values]) => [name,[...values]]));
}

// What ends a card: the gap between its two buttons, the gap to the right edge and the main button, which is the last.
function ending(row) {
  const [before,last] = [...row.querySelectorAll('button')].slice(-2),edge = button => button.getBoundingClientRect();
  return [edge(last).left-edge(before).right,row.getBoundingClientRect().right-edge(last).right].map(Math.round).concat(last.innerText);
}

(async () => {
  const browser = await chromium.launch();
  try {
    // The icon of a working chat moves inside its button.
    const page = await browser.newPage({viewport:{width:1370,height:860},deviceScaleFactor:1.5,reducedMotion:'reduce'});
    const errors = [],problems = [];
    page.on('pageerror',error => errors.push(error.message));
    page.setDefaultTimeout(5000);
    const app = appOf(page),at = selector => app.locator(selector),tree = at('#projects');
    const row = name => tree.locator('.row').filter({has:page.locator('.name',{hasText:new RegExp('^'+name+'$')})});
    const look = async view => {
      await page.waitForTimeout(150);
      if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/insets-${view}.png`});
      // The window around the chat and the chat itself are two documents.
      const results = [await page.evaluate(uneven),await at('body').evaluate(uneven)];
      assert.ok(results.every(result => result.measured),view+' has raised buttons');
      problems.push(...results.flatMap(result => result.problems.map(text => view+': '+text)));
    };

    await page.goto(pathToFileURL('prototype.html').href+'#projects');
    await tree.locator('#feedback').click();
    await look('feedback');
    await tree.locator('.feedback [value=bug]').click();
    await look('report');
    await tree.locator('.feedback [value=cancel]').click();
    await row('Budget').locator('.primary').click();
    await at('.ask').waitFor();
    // The first card stands under the button of the header, as far from the edges as that button.
    assert.deepEqual(await tree.locator('#list').evaluate(list => {
      const box = list.getBoundingClientRect(),card = list.querySelector('.entry').getBoundingClientRect();
      return [card.left-box.left,card.top-box.top,box.right-card.right];
    }),[8,8,8],'The gap from the cards to the edges of the sidebar');
    for (const name of ['Marketing','Backend','Product name','Renovation','Tax return']) {
      await row(name).hover();
      await look('tree-'+name.toLowerCase().replace(' ','-'));
      const gaps = await tree.locator('#list').evaluate(treeGaps);
      assert.deepEqual(gaps,Object.fromEntries(Object.keys(gaps).map(key => [key,[4]])),name);
    }
    // The focus ring takes a part of the gap, so it does not touch the next button.
    await row('Marketing').hover();
    for (const buttons of [row('Marketing').locator('.icon-button'),tree.locator('.sidebar-head .create .icon-button')]) {
      // The ring shows only when the last input was a key.
      await buttons.nth(1).focus();
      await page.keyboard.press('Shift');
      await buttons.first().focus();
      if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/insets-focus.png`});
      assert.equal(await buttons.evaluateAll(([one,next]) => {
        // The ring belongs to the plate, which lies inside the hit area.
        const style = getComputedStyle(one,'::before'),room = parseFloat(getComputedStyle(next,'::before').left);
        const ring = one.getBoundingClientRect().right-parseFloat(style.right)+parseFloat(style.outlineWidth);
        return style.outlineStyle === 'solid' && Math.round((next.getBoundingClientRect().left+room-ring)*10)/10;
      }),3,'The focus ring leaves 3px to the next button');
    }
    await tree.locator('.finder input[type=text]').fill('the');
    await tree.locator('#found mark').first().waitFor();
    await look('search-all');
    await tree.locator('.finder .find-options').click();
    await look('search-options');
    await page.keyboard.press('Escape');
    await tree.locator('.finder .clear').click();
    await at('#findChat').click();
    await at('#chatFind input').first().fill('the');
    await look('search-chat');
    await page.keyboard.press('Escape');
    await row('Tax return').click({button:'right'});
    await at('.sidebar-menu.show').getByRole('menuitem',{name:'Hide',exact:true}).click();
    await row('Hidden').locator('.primary').click();
    await row('Tax return').hover();
    await look('hidden-rows');
    await chooseIn(row('Release notes'),'Archive');
    await tree.locator('.confirm').waitFor();
    await look('close-chat');
    assert.deepEqual(await tree.locator('.confirm div').evaluate(ending),[8,0,'Stop and archive'],'the end of the question');
    await page.keyboard.press('Escape');
    await openLook(page);
    await look('chat-look');
    assert.deepEqual(await at('#chatLook .actions').evaluate(ending),[8,0,'Apply'],'the end of the card');
    await at('#chatLook').getByRole('button',{name:'More icons'}).click();
    await look('chat-icons');
    await page.keyboard.press('Escape');
    await app.locator('body').evaluate(() => localStorage.setItem('circus.tips',JSON.stringify({of:{model:{slow:2}}})));
    await at('#modelChip').click();
    await look('models');
    await page.keyboard.press('Escape');
    await at('.tip.at-button').waitFor();
    await look('tip');
    await at('.tip [data-tip=close]').click();
    await page.keyboard.press('Control+,');
    await at('#sections button').filter({hasText:'Shortcuts'}).click();
    await at('[data-shortcut=record] button').first().click();
    await look('shortcut');
    assert.deepEqual(await at('[data-shortcut] .settings-actions').evaluate(ending),[8,0,'Apply'],'the shortcut form');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await openView(app,'History');
    await look('history');
    await at('#addPane').click();
    await look('new-tab');
    await at('#sidebarToggle').click();
    await look('hidden-tree');
    await page.keyboard.press('Control+=');
    await look('zoom');
    await page.keyboard.press('Control+0');
    await at('#sidebarToggle').click();
    await row('Backend').locator('.primary').click();
    await openView(app,'Browser');
    await look('browser');
    await page.keyboard.type('localhost:3000/checkout');
    await page.keyboard.press('Enter');
    await at('.browser input[name=card]').waitFor();
    await at('.browser [data-tool=pen]').click();
    for (const width of ['330px','480px','700px']) {
      await at('.browser').evaluate((el,width) => {el.style.width = width},width);
      await look('browser-' + width);
      assert.ok(await at('.browser .note-bar').evaluate(bar => bar.scrollWidth <= bar.clientWidth),'The bar of annotations is too narrow at ' + width);
    }
    await openView(app,'Changes');
    await look('changes');
    await at('#docChanges .files-toggle').click();
    await look('changes-tree');
    await page.keyboard.press('Control+,');
    await at('#sections button').filter({hasText:'Instructions'}).click();
    await look('instructions');
    assert.deepEqual(await at('.settings-page .settings-actions').evaluate(ending),[8,0,'Save'],'the instructions form');

    // A new page, because only the hash changes.
    await page.goto('about:blank');
    await page.goto(pathToFileURL('prototype.html').href+'#review');
    await at('#docFiles').waitFor();
    await at('#chatOptions').click();
    await look('chat-options');
    await page.keyboard.press('Escape');
    await at('.review-page:visible h1, .review-page:visible h2').first().dblclick();
    await at('.review-thread').waitFor();
    await look('comment');
    await at('.review-thread [data-act=comment]').click();
    await look('comment-field');
    await page.keyboard.press('Escape');
    for (const file of ['Brief.md','Mobile.png','Switch.mp4','Saving.gif','Welcome.wav','Camera.glb']) {
      await openFile(app,file);
      await look(file);
    }
    // Use the chat without the side panel of the review scene.
    await page.setViewportSize({width:1600,height:480});
    await require('./lib/native.cjs').openNative(page);
    await row('Backend').locator('.primary').click();
    await at('#chat .turn').first().waitFor();
    await require('./lib/reading.cjs')(page,app);
    await at('.latest-head').waitFor();
    await look('latest-messages');
    await require('./lib/native.cjs').openNative(page,{agents:true,pages:true,feedback:{enabled:true,dumps:false,recording:false}});
    await page.evaluate(() => {
      window.toHost = ({type,id,op}) => {
        if (type !== 'feedback') return;
        const result = op === 'snapshot' ? {system:{Windows:'11'},events:[]} : {name:'report.zip',bytes:420};
        fromApp({type,id,result});
      };
    });
    await tree.locator('#feedback').click();
    await tree.locator('.feedback [value=bug]').click();
    await tree.locator('.feedback-diagnostics summary').click();
    await tree.locator('.feedback-selection summary').click();
    await tree.locator('[name=Windows]').waitFor();
    await look('diagnostics');
    await tree.locator('[value=open]').click();
    await tree.locator('.zip-file').waitFor();
    await look('feedback ZIP');
    assert.deepEqual(errors,[]);
    // A problem that several views share shows once, with the first of them.
    const seen = new Set();
    assert.deepEqual(problems.filter(text => {
      const same = text.slice(text.indexOf(': '));
      return !seen.has(same) && seen.add(same);
    }),[]);
    console.log('Raised buttons keep equal gaps to the edges of their cards and bars.');
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error.message);process.exitCode = 1});
