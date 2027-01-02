// The lines of extensions below the message field: their room, their menu, a line that goes, and many updates in a second.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const FOLDER = '/home/ada/shop',time = new Date().toISOString(),shots = process.env.SHOTS;
const talk = name => [{from_user:true,text:`Hello ${name}`,time},{from_user:false,text:`I am ${name}.`,time}];

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1280,height:760}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  await openWithDisks(page,{talks:{baker:talk('Baker'),miller:talk('Miller')},disks:{'':createDisk(FOLDER,{})}});
  const shot = name => shots && page.screenshot({path:`${shots}/${name}.png`});
  const status = (session, key, text) => page.evaluate(([session,params]) => ask(session,{method:'_app.circus/status',params}),[session,{sessionId:session,key,text}]);

  async function chatOf(name) {
    for (let count = 0; count < 160; count++) {
      for (const frame of page.frames()) if (await frame.locator('#chat',{hasText:`I am ${name}.`}).count()) return frame;
      await new Promise(resolve => setTimeout(resolve,50));
    }
    throw new Error(`No chat with ${name}`);
  }
  async function open(title, session) {
    await openChat(page,{title,session,folder:FOLDER});
    return chatOf(title);
  }
  const shown = chat => chat.locator('.extension-status button:visible').allInnerTexts();
  const baker = await open('Baker','baker'),more = baker.locator('.extension-status .more');
  assert.deepEqual(await shown(baker),[],'a chat without lines has nothing to choose');

  const all = {usage:'week 42% · small 18%',budget:'63% left, new in 2 days',search:'Web search: 2 running',screen:'Screen: on',goal:'Goal finished: one list for all that waits in the chat'};
  for (const [key,text] of Object.entries(all)) await status('baker',key,text);
  await status('baker','card','{"version":1,"phase":"ready"}');
  await baker.locator('.extension-status button',{hasText:'63% left'}).waitFor();

  // Each button is whole, and what has no room is in the count.
  async function checkRoom(width) {
    await page.setViewportSize({width,height:760});
    await page.waitForTimeout(250);
    const {agent,row,buttons,path,count} = await baker.evaluate(() => {
      const box = element => {const {left,right,top,bottom} = element.getBoundingClientRect();return {left,right,top,bottom}};
      const buttons = [...document.querySelectorAll('.extension-status button')].filter(button => button.offsetWidth);
      return {agent:box(document.querySelector('#contextUsage')),row:box(document.querySelector('.extension-status')),buttons:buttons.map(box),path:document.querySelector('#sessionInfo .path').offsetWidth,count:buttons.at(-1).textContent};
    });
    for (const button of buttons) assert.ok(button.left >= row.left - 1 && button.right <= row.right + 1,`${width}: a line is cut`);
    assert.ok(buttons.every(({top}) => top === buttons[0].top),`${width}: one row`);
    assert.ok(path > 40,`${width}: the folder stays`);
    assert.ok(row.right <= agent.left || row.bottom <= agent.top,`${width}: nothing lies under the agent`);
    assert.equal(count,buttons.length - 1 === 5 ? '' : '+' + (6 - buttons.length),`${width}: the count`);
    await shot('status-' + width);
    return buttons.length - 1;
  }
  // A usual chat also has the context, a branch, a model and a level in this row.
  await baker.evaluate(() => {
    const at = selector => document.querySelector(selector);
    at('#contextUsage').hidden = false;
    at('#usedValue').textContent = '53%';
    for (const [chip,text] of [['#modelChip','Claude Opus 5.6'],['#levelChip','high']]) Object.assign(at(chip),{hidden:false,textContent:text}).style.display = 'flex';
    at('#sessionPath').insertAdjacentHTML('beforeend','<span class="separator">·</span><span class="branch"><svg class="ico"></svg><bdi>develop</bdi></span>');
  });
  const wide = await checkRoom(1700),usual = await checkRoom(1280),narrow = await checkRoom(420);
  for (const width of [680,600,561,460,340]) await checkRoom(width);
  assert.ok(wide > narrow && wide >= usual && usual >= narrow,[wide,usual,narrow].join());
  await page.setViewportSize({width:1280,height:760});

  // The menu has all lines, also with the keyboard, and what the user hides stays hidden in the other chats.
  await more.press('Enter');
  const menu = baker.locator('.pop.extension-lines');
  await menu.waitFor();
  assert.deepEqual(await menu.locator('b').allTextContents(),['budget','goal','screen','search','usage']);
  await status('baker','usage','week 43% · small 18%');
  await menu.getByText('week 43%').waitFor();
  await shot('menu');
  await page.keyboard.press('Space');
  await baker.locator('.extension-status button:visible',{hasText:'63% left'}).waitFor({state:'detached'});
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  await page.keyboard.press('Escape');
  await menu.waitFor({state:'hidden'});
  assert.ok(await more.evaluate(button => button === document.activeElement));

  // A block stands above the field. It is open, it changes in place, and the cross hides it.
  const widget = (session, key, ...lines) => page.evaluate(([session,params]) => ask(session,{method:'_app.circus/widget',params}),[session,{sessionId:session,key,lines:lines.length ? lines : null,placement:'aboveEditor'}]);
  await widget('baker','notes','Notes · looking…');
  const block = baker.locator('.extension-widget');
  await block.locator('.field-row-content',{hasText:'looking'}).waitFor();
  await widget('baker','notes','Notes · 2 found','  0.850  notes/lamp','  0.791  notes/road');
  await block.locator('.field-row-content',{hasText:'notes/road'}).waitFor();
  await shot('widget');
  for (const width of [420,1280]) {
    await page.setViewportSize({width,height:760});
    await page.waitForTimeout(150);
    const [row,field] = [await block.boundingBox(),await baker.locator('#composer').boundingBox()];
    assert.ok(Math.abs(row.x - field.x) < 2 && Math.abs(row.width - field.width) < 3 && row.y + row.height < field.y,JSON.stringify([row,field]));
    await shot('widget-' + width);
  }
  await block.locator('summary').press('Enter');
  await block.locator('small',{hasText:'Notes · 2 found'}).waitFor();
  await widget('baker','notes');
  await block.waitFor({state:'detached'});
  await widget('baker','notes','Notes · 1 found','  0.700  notes/lamp');
  await block.locator('small',{hasText:'Notes · 1 found'}).waitFor();
  assert.equal(await block.evaluate(row => row.open),false,'the closed row stays closed');
  await block.locator('.icon-button').click();
  await block.waitFor({state:'detached'});
  await widget('baker','notes','Notes · 3 found');
  await more.click();
  await menu.locator('label',{hasText:'Notes · 3 found'}).click();
  await block.waitFor();
  await page.keyboard.press('Escape');
  await widget('baker','notes');
  await block.waitFor({state:'detached'});

  // The lines of a chat behind another one show when it comes to the front.
  const miller = await open('Miller','miller');
  await status('miller','budget','50% left');
  await status('miller','usage','week 10%');
  await miller.locator('.extension-status button',{hasText:'week 10%'}).waitFor();
  assert.ok(!(await shown(miller)).includes('50% left'));
  await status('baker','screen',null);
  await open('Baker','baker');
  await baker.locator('.extension-status button',{hasText:'Screen'}).waitFor({state:'detached'});
  assert.ok((await shown(baker)).includes('week 43% · small 18%'));

  // A click on a line opens the menu too, and the line comes back.
  await baker.locator('.extension-status button',{hasText:'week 43%'}).click();
  await menu.locator('label',{hasText:'budget'}).click();
  await page.mouse.click(600,200);
  await menu.waitFor({state:'hidden'});
  await baker.locator('.extension-status button',{hasText:'63% left'}).waitFor();

  // The rate of a real day: 4,000 updates in a second that change nothing, and 20 that do.
  await baker.evaluate(() => {
    window.changes = 0;
    new MutationObserver(list => {window.changes += list.length}).observe(document.getElementById('chat'),{subtree:true,childList:true,characterData:true,attributes:true});
    window.lineChanges = 0;
    new MutationObserver(() => {window.lineChanges++}).observe(document.querySelector('.extension-status'),{subtree:true,childList:true,characterData:true});
  });
  const load = await page.evaluate(async () => {
    const tell = (key, text) => ask('baker',{method:'_app.circus/status',params:{sessionId:'baker',key,text}});
    let busy = 0,longest = 0,last = performance.now(),isOver = false;
    const frames = (function watch() {
      const now = performance.now();
      longest = Math.max(longest,now - last);
      last = now;
      return isOver ? undefined : new Promise(requestAnimationFrame).then(watch);
    })();
    for (let part = 0; part < 60; part++) {
      const start = performance.now();
      for (let count = 0; count < 200; count++) tell('processes',null);
      tell('usage',`week ${part}%`);
      busy += performance.now() - start;
      await new Promise(resolve => setTimeout(resolve,Math.max(0,50 - (performance.now() - start))));
    }
    isOver = true;
    await frames;
    return {busy:Math.round(busy),longest:Math.round(longest)};
  });
  await baker.locator('.extension-status button',{hasText:'week 59%'}).waitFor();
  const {changes,lineChanges} = await baker.evaluate(() => ({changes,lineChanges}));
  console.log(`12,000 updates in 3 s: ${load.busy} ms of work, the longest frame ${load.longest} ms, ${lineChanges} changes of the line`);
  assert.equal(changes,0,'the updates draw the chat');
  assert.ok(lineChanges <= 35,`${lineChanges} changes of the line`);
  assert.ok(load.busy < 1000,`${load.busy} ms of work for 3 s`);

  for (const key of ['usage','budget','search','goal']) await status('baker',key,null);
  await more.waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The lines of extensions show below the message field, and the user can hide each one.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
