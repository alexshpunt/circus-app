// The export of a chat, a turn, a message and an answer as a file, in each format. The whole chat has also the part that is not loaded.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');

// A red picture of 40 by 20 px.
const PICTURE = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="red"/></svg>`;
const DOT = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==';
const PAGE = '<!doctype html><title>Lamp</title><style>body{margin:0}</style><div style="height:333px">Lamp page</div><script>document.body.dataset.ran = 1</script>';
const ANSWER = `**Done** with \`care\`, see [the plan](plan.md) and [the shop](https://example.com/).

| Lamp | Price |
| --- | --- |
| Desk | 20 |

![The lamp](lamp.svg)

![The page](lamp.html)

![Lines](src/pay.js:2-3)

![Lost](lost.png)

\`\`\`html live
<title>Counter</title><button onclick="this.textContent = 'Pressed'">Press me</button><img src="https://example.com/spy.png">
\`\`\``;
const SHOP = '/home/ada/shop',shots = process.env.SHOTS;
const talk = Array.from({length:60},(_,n) => ({from_user:!(n % 2),text:n % 2 ? `Answer ${n}.` : `Message ${n}`}));

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1300,height:850},reducedMotion:'reduce'}),errors = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror',error => errors.push(error.stack));
  const app = appOf(page),find = selector => app.locator(selector);
  await openWithDisks(page,{disks:{'':createDisk(SHOP,{'plan.md':'# Plan','lamp.svg':PICTURE,'lamp.html':PAGE,'src/pay.js':'one\ntwo\nthree\nfour'})},
    talks:{shop:talk,lamp:[{from_user:true,text:'Show **the** lamp',content:[{type:'text',text:'Show **the** lamp'},{type:'image',data:DOT,mimeType:'image/png'}]}]},part:10});
  await openChat(page,{title:'Lamps: a plan',session:'shop',folder:SHOP});
  await find('#chat').getByText('Answer 59.').waitFor();
  assert.equal(await find('#chat').getByText('Message 0',{exact:true}).count(),0,'the first part is not loaded');

  async function openDialog() {
    await find('#chatOptions').click();
    await find('.chat-options').getByText('Export…',{exact:true}).click();
    await find('#dialog').getByText('Export chat',{exact:true}).waitFor();
  }
  const save = async open => {
    await open();
    const [download] = await Promise.all([page.waitForEvent('download'),page.keyboard.press('Enter')]);
    await find('#toast').getByText('Saved ' + download.suggestedFilename()).waitFor();
    return {name:download.suggestedFilename(),text:readFileSync(await download.path(),'utf8')};
  };
  // Esc saves nothing.
  let downloads = 0;
  page.on('download',() => {downloads++});
  await openDialog();
  assert.equal(await find('#answer').inputValue(),'Lamps a plan.md');
  if (shots) await page.screenshot({path:`${shots}/chat-export.png`});
  await page.keyboard.press('Escape');
  await find('#dialog').waitFor({state:'hidden'});
  assert.equal(downloads,0);

  const {name,text} = await save(openDialog);
  assert.equal(name,'Lamps a plan.md');
  assert.deepEqual(text.match(/(?:Message|Answer) \d+/g),talk.map(({text}) => text.replace('.','')));
  assert.ok(text.startsWith('# Lamps: a plan\n\n## You'),text.slice(0,80));

  // The same from the commands, by the keys, with another name.
  const typed = await save(async () => {
    await page.keyboard.press('Control+Shift+P');
    await page.keyboard.type('Export Session');
    await page.keyboard.press('Enter');
    await find('#answer').fill('notes');
  });
  assert.equal(typed.name,'notes.md');
  assert.equal(typed.text,text);

  // The three dots below an answer. The agent said something before its step too, and that is not the answer.
  await openChat(page,{title:'Lamp',session:'lamp',folder:SHOP});
  await find('#chat').getByText('Show the lamp').waitFor();
  await page.evaluate(async answer => {
    // The chat orders what an agent does by its time.
    const later = () => new Promise(resolve => setTimeout(resolve,20));
    await later();
    say('lamp','I look first.');
    await later();
    tell('lamp',{sessionUpdate:'tool_call_update',toolCallId:'c1',title:'cat plan.md',kind:'execute',status:'completed',rawInput:{command:'cat plan.md'}});
    await later();
    say('lamp',answer);
  },ANSWER);
  await find('#chat .reply-embed iframe').first().waitFor();
  const menu = find('.message-menu'),dots = where => find(`${where} [data-more]`).last();
  async function choose(where, name) {
    await find(where).last().hover();
    await dots(where).click();
    await menu.getByText(name,{exact:true}).click();
    await find('#dialog').waitFor();
  }
  if (shots) {
    await dots('.reply-wrap').click();
    await page.screenshot({path:`${shots}/export-menu-answer.png`});
    await page.keyboard.press('Escape');
    await menu.waitFor({state:'hidden'});
  }
  const answer = await save(() => choose('.reply-wrap','Export Answer…'));
  assert.deepEqual([answer.name,answer.text.trim()],['Lamp - answer.md',ANSWER]);
  const message = await save(() => choose('.acts:not(.left)','Export Message…'));
  assert.deepEqual([message.name,message.text],['Lamp - message.md','Show **the** lamp\n\n*Attachment*\n']);

  // The turn by the keys, as JSON. The next export has this format too.
  const turn = await save(async () => {
    await dots('.reply-wrap').focus();
    await page.keyboard.press('Enter');
    await menu.waitFor();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await find('#dialog').getByText('Export turn',{exact:true}).waitFor();
    await find('#dialog').getByText('JSON',{exact:true}).click();
    assert.equal(await find('#answer').inputValue(),'Lamp - turn.json');
    await find('#answer').focus();
  });
  assert.equal(turn.name,'Lamp - turn.json');
  assert.deepEqual(JSON.parse(turn.text).parts.map(({type}) => type),['message','answer','step','answer']);
  assert.equal((await save(() => choose('.reply-wrap','Export Whole Chat…'))).name,'Lamp.json');

  // HTML: an ending that the user types chooses it. The page stands alone, with the pictures and the live pages inside.
  const html = await save(async () => {
    await choose('.reply-wrap','Export Full Turn…');
    await find('#answer').fill('lamp.html');
  });
  assert.equal(html.name,'lamp.html');
  const file = await browser.newPage({viewport:{width:1000,height:900}}),requests = [],body = file.locator('body');
  // Only what the rules of the file let through comes here.
  await file.route(/^https?:/,route => {
    requests.push(route.request().url());
    return route.abort();
  });
  file.on('pageerror',error => errors.push(error.stack));
  await file.setContent(html.text);
  await body.getByText('Show the lamp').waitFor();
  await body.locator('li').getByText('cat plan.md').waitFor();
  assert.equal(await body.locator('td').nth(1).innerText(),'20');
  assert.deepEqual(await file.evaluate(() => [...document.images].map(({naturalWidth}) => naturalWidth)),[1,40],'a picture is not in the file');
  const fontOf = code => code.evaluate(element => getComputedStyle(element).fontFamily);
  assert.equal(await fontOf(body.locator('pre code')),await fontOf(find('#chat code').first()));
  assert.match(await body.locator('pre').innerText(),/^two\nthree$/);
  assert.equal(await body.locator('em').innerText(),'Lost (lost.png)');
  assert.deepEqual(await body.locator('a[href]').evaluateAll(links => links.map(({href}) => href)),['https://example.com/']);
  assert.equal(await body.locator('button').count(),0);
  await file.waitForFunction(() => document.querySelector('iframe').offsetHeight === 333);
  const counter = body.locator('iframe').nth(1).contentFrame().getByRole('button');
  await counter.click();
  assert.equal(await counter.innerText(),'Pressed');
  assert.deepEqual(requests,[],'the file calls the network');
  if (shots) await file.screenshot({path:`${shots}/export-page.png`,fullPage:true});
  await file.close();

  // In a narrow window the menu and the dialog are inside too.
  await page.setViewportSize({width:420,height:700});
  await choose('.acts:not(.left)','Export Message…');
  const box = await find('#dialog').boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 420,JSON.stringify(box));
  if (shots) await page.screenshot({path:`${shots}/export-narrow.png`});
  await page.keyboard.press('Escape');

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The exports of the chat, a turn, a message and an answer passed.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
