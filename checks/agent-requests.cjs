// What an agent asks: a permission shows what the user allows, and a request that the agent ends closes by itself.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {reloadNative} = require('./lib/native.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');

const SHOP = '/home/ada/shop',shots = process.env.SHOTS;
const options = [{optionId:'yes',name:'Allow',kind:'allow_once'},{optionId:'no',name:'Deny',kind:'reject_once'}];

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1280,height:850},reducedMotion:'reduce'}),errors = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror',error => errors.push(error.stack));
  const app = appOf(page),card = app.locator('.ask');
  const ask = (method, params, id) => page.evaluate(message => window.ask('shop',message),{id,method,params:{...(id && {sessionId:'shop'}),...params}});
  async function answers() {
    await page.waitForFunction(() => window.answers.length > 0);
    return page.evaluate(() => window.answers.splice(0).map(({id,result}) => [id,result]));
  }
  async function looks(name) {
    if (!shots) return;
    await page.screenshot({path:`${shots}/requests-${name}.png`});
    const paint = theme => Promise.all([page,app].map(place => place.locator('html').first().evaluate((root,theme) => {root.dataset.theme = theme},theme)));
    await paint('ink');
    await page.screenshot({path:`${shots}/requests-${name}-dark.png`});
    await paint('paper');
    await page.setViewportSize({width:480,height:850});
    await page.screenshot({path:`${shots}/requests-${name}-narrow.png`});
    await page.setViewportSize({width:1280,height:850});
  }
  await openWithDisks(page,{disks:{'':createDisk(SHOP,{'readme.md':'# Shop'})},reply:'The shop runs.'});
  await openChat(page,{title:'Shop',session:'shop',folder:SHOP});
  await app.locator('#chat .reply').first().waitFor();

  await ask('session/request_permission',{title:'Allow this command?',description:'It clears the old build.',options,subject:{type:'command',command:'rm -rf dist',cwd:'/srv/shop'}},'command');
  await card.getByText('rm -rf dist').waitFor();
  assert.match(await card.innerText(),/^Allow this command\?\s+It clears the old build\.\s+In \/srv\/shop\s+rm -rf dist\s+Deny\s+Allow$/);
  // The buttons end where the text ends, and the main one is the last.
  const [edge,allow] = await Promise.all([card.locator('pre'),card.getByRole('button',{name:'Allow'})].map(place => place.boundingBox()));
  assert.ok(Math.abs(edge.x + edge.width - allow.x - allow.width) < 1,'the buttons do not stand on the right');
  assert.equal(await card.getAttribute('aria-label'),'The agent asks for permission');
  await looks('command');
  await card.getByRole('button',{name:'Allow'}).focus();
  await page.keyboard.press('Enter');
  await card.waitFor({state:'detached'});
  assert.deepEqual(await answers(),[['command',{outcome:{outcome:'selected',optionId:'yes'}}]]);

  // Without a subject there is nothing that looks like a command.
  await ask('session/request_permission',{title:'Use the network?',options},'network');
  await card.getByText('Use the network?').waitFor();
  assert.equal(await card.locator('pre').count(),0);
  assert.equal(await card.getAttribute('aria-label'),'The agent asks for permission');
  await card.getByRole('button',{name:'Deny'}).click();
  await card.waitFor({state:'detached'});
  assert.deepEqual(await answers(),[['network',{outcome:{outcome:'selected',optionId:'no'}}]]);

  await ask('elicitation/create',{mode:'url',elicitationId:'sign-in',message:'Sign in to the shop',url:'https://example.com/in'},'link');
  await card.getByText('Sign in to the shop').waitFor();
  await looks('link');
  await ask('elicitation/complete',{elicitationId:'sign-in'});
  await card.waitFor({state:'detached'});
  assert.deepEqual(await answers(),[['link',{action:'accept'}]]);

  await ask('elicitation/create',{mode:'form',message:'Go on?',requestedSchema:{properties:{answer:{type:'boolean'}}}},'dialog');
  await card.getByText('Go on?').waitFor();
  await ask('$/cancel_request',{requestId:'dialog'});
  await card.waitFor({state:'detached'});
  assert.deepEqual(await answers(),[['dialog',{action:'cancel'}]]);
  // A long text has a field of several lines, which begins with the text of the agent.
  const editor = {mode:'form',message:'Notes of the release',requestedSchema:{properties:{answer:{type:'string',default:'New: mugs\nFixed: cups',_meta:{'app.circus/multiline':true}}}}};
  const field = card.getByRole('textbox',{name:'Your answer'});
  await ask('elicitation/create',editor,'notes');
  await field.waitFor();
  assert.equal(await field.inputValue(),'New: mugs\nFixed: cups');
  const low = (await field.boundingBox()).height;
  assert.ok(low >= 66,`it shows several lines: ${low}`);
  await field.click();
  await page.keyboard.press('Control+End');
  for (const name of ['plates','bowls','spoons','forks']) {
    await page.keyboard.press('Enter');
    await page.keyboard.type('Gone: ' + name);
  }
  assert.ok((await field.boundingBox()).height > low,'it grows with the text');
  assert.equal(await card.count(),1,'Enter makes a new line');
  await looks('long');
  const text = 'New: mugs\nFixed: cups\nGone: plates\nGone: bowls\nGone: spoons\nGone: forks';
  await page.keyboard.press('Control+Enter');
  await card.waitFor({state:'detached'});
  assert.deepEqual(await answers(),[['notes',{action:'accept',content:{answer:text}}]]);

  // The same question again begins anew. What the user types stays over a reload.
  await ask('elicitation/create',editor,'again');
  await field.waitFor();
  assert.equal(await field.inputValue(),'New: mugs\nFixed: cups');
  await field.fill('My notes\nof today');
  await reloadNative(page);
  await app.locator('#chat .reply').first().waitFor();
  await ask('elicitation/create',editor,'again');
  await field.waitFor();
  assert.equal(await field.inputValue(),'My notes\nof today');
  await card.getByRole('button',{name:'Send answer'}).click();
  await card.waitFor({state:'detached'});
  assert.deepEqual(await answers(),[['again',{action:'accept',content:{answer:'My notes\nof today'}}]]);
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('A permission shows what it allows, and a request that the agent ends closes.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
