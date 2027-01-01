// Files that a real agent names in the chat: a press on a link and the menu of the right button.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const FOLDER = '/home/ada/shop';
const REPLY = 'See [the plan](docs/plan.md), `src/pay.js:12`, `npm test`, src/pay.js. Gone: [old](docs/old.md)';

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const context = await browser.newContext({viewport:{width:1400,height:850},permissions:['clipboard-read','clipboard-write']});
  const page = await context.newPage(),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  page.on('popup',popup => errors.push('A file link left the app: ' + popup.url()));
  const files = {'docs/plan.md':'# The plan\n','src/pay.js':'pay();\n'.repeat(20)};
  await openWithDisks(page,{reply:REPLY,disks:{'':createDisk(FOLDER,files),far:createDisk(FOLDER,{'docs/plan.md':'# The far plan\n'})}});
  await openChat(page,{title:'Files',session:'files',folder:FOLDER});
  const app = appOf(page),reply = app.locator('#chat .reply').first();
  await reply.waitFor();
  const rows = () => app.locator('.pop.show .pop-row .name').allTextContents();
  // Files looks at the disk meanwhile.
  const opened = () => page.evaluate(() => JSON.parse(JSON.stringify(asked.filter(({action}) => ['open','show','choose'].includes(action)))));
  const pick = async name => {
    const before = (await opened()).length;
    await app.locator('.pop.show .pop-row').filter({hasText:name}).first().click();
    await page.waitForFunction(before => asked.filter(({action}) => ['open','show','choose'].includes(action)).length > before,before);
    return (await opened()).at(-1);
  };
  const menu = app.locator('.pop.show');
  const link = name => reply.locator('a').filter({hasText:name}),code = name => reply.locator('code').filter({hasText:name});
  // On a slow machine the message can go away before the check looks.
  const toast = text => app.locator('#toast').getByText(text).waitFor({state:'attached'});

  await link('the plan').click();
  const shown = app.locator('#docFiles .review-page:not([hidden])');
  await shown.getByRole('heading',{name:'The plan'}).waitFor();
  assert.ok(!await page.evaluate(() => asked.some(({action}) => action === 'open')),'A press opens no other program');
  await link('the plan').click({button:'right'});
  await menu.waitFor();
  assert.deepEqual(await rows(),['VS Code','Default app','Other program…','Show in File Explorer','Copy path','VS Code','File Explorer']);
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/file-menu.png'});
  assert.equal((await pick('Show in File Explorer')).action,'show');
  await link('the plan').click({button:'right'});
  assert.equal((await pick('Other program…')).action,'choose');
  // Windows can have no program for the file. Then the editor of the user opens it.
  await link('the plan').click({button:'right'});
  assert.deepEqual(await pick('Default app'),{action:'open',file:FOLDER + '/docs/plan.md',editor:'VS Code'});
  await link('the plan').click({button:'right'});
  await app.locator('.pop.show .pop-row').filter({hasText:'Copy path'}).click();
  await toast('Copied');
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()),FOLDER + '/docs/plan.md');

  // A path in the text is a file too, with its line. Windows would run a script, so it has no default app.
  await code('src/pay.js').click({button:'right'});
  await menu.waitFor();
  assert.ok(!(await rows()).includes('Default app'));
  assert.deepEqual(await pick('VS Code'),{action:'open',file:FOLDER + '/src/pay.js',app:'VS Code',line:12});
  // Without quotes, and with the full stop of its sentence.
  const word = await reply.evaluate(reply => {
    const text = [...reply.querySelector('p').childNodes].find(({nodeType,data}) => nodeType === 3 && data.includes('src/pay.js.'));
    const range = document.createRange(),start = text.data.indexOf('src/pay.js');
    range.setStart(text,start);
    range.setEnd(text,start + 3);
    const {x,y,width,height} = range.getBoundingClientRect(),frame = frameElement.getBoundingClientRect();
    return {x:frame.x + x + width / 2,y:frame.y + y + height / 2};
  });
  await page.mouse.click(word.x,word.y,{button:'right'});
  await menu.locator('.pop-row').filter({hasText:'Copy path'}).waitFor();
  await page.keyboard.press('Escape');

  // A command gets the text menu without a file lookup.
  const found = () => page.evaluate(() => asked.filter(({name}) => name === 'npm test').length);
  await code('npm test').click({button:'right'});
  await app.locator('.chat-text-menu.show').waitFor();
  assert.equal(await menu.count(),1);
  await page.keyboard.press('Escape');
  assert.equal(await found(),0);
  await link('old').click();
  await toast('No file docs/old.md');

  // The same path on another machine is another file.
  await openChat(page,{title:'Far',session:'far',folder:FOLDER,machine:'far'});
  await app.locator('#paneTitle').filter({hasText:'Far'}).waitFor();
  await link('the plan').click();
  await shown.getByRole('heading',{name:'The far plan'}).waitFor();
  await link('the plan').click({button:'right'});
  await menu.waitFor();
  assert.deepEqual(await rows(),['Copy path'],'No program here opens a file of another machine');

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('Files that the agent names open in Files, and their menu opens the programs of the user.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
