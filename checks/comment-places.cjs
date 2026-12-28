// A tab of an extension that shows several things in turn: a comment stays with its thing, a press on it in the message
// goes there, and the agent reads its name. The terminals of the agent and the tab Questions work so.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openView} = require('./lib/panel.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');

const SHOP = '/home/ada/shop',ABOUT = 'app.circus/background',shots = process.env.SHOTS,time = '2026-12-27T09:00:00.000Z';
const terminal = (id,name) => ({sessionUpdate:'terminal_update',terminalId:id,command:'npm run ' + id,capabilities:{cancel:{}},
  _meta:{[ABOUT]:{name,machine:null,program:'node',startedAt:new Date(Date.now() - 60000).toISOString(),endedAt:null}}});
const block = (...lines) => ['```question',...lines,'```'].join('\n');
const PAY = 'Which way to pay?',WHO = 'Who can pay?',LINE = 'ready on port 3000';
const talks = {shop:[{from_user:true,text:'Plan the payments',time},
  {from_user:false,time,text:['The ledger is safer.',block(PAY,'- Ledger','- Nobody'),block(WHO,'- Members','- Nobody')].join('\n\n')}]};

let failed;
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH}),errors = [];
  const page = await browser.newPage({viewport:{width:1500,height:950},reducedMotion:'reduce'});
  page.setDefaultTimeout(10000);
  page.on('pageerror',error => errors.push(error.stack));
  const app = appOf(page),find = selector => app.locator(selector);
  const shot = async name => {if (shots) await page.screenshot({path:`${shots}/comment-places-${name}.png`})};
  failed = async () => {
    await shot('failed');
    console.error(errors.join('\n'));
  };
  const marked = name => find('body').evaluate((body,name) => [...CSS.highlights.get(name) ?? []].map(range => String(range).trim()),name);
  const waitMarked = async (name,wanted) => {
    for (let i = 0; i < 40 && JSON.stringify(await marked(name)) !== JSON.stringify(wanted); i++) await page.waitForTimeout(100);
    assert.deepEqual(await marked(name),wanted);
  };
  async function comment(tab,words,text) {
    const popup = tab.locator('.review-thread');
    await words.click({clickCount:3});
    await popup.locator('[data-act=comment]').click();
    await popup.locator('textarea').fill(text);
    await popup.locator('textarea').press('Enter');
    await popup.waitFor({state:'hidden'});
  }
  const draft = find('.annotations');
  async function jump(text) {
    const note = draft.locator('.jump-note').filter({hasText:text});
    if (!await note.isVisible()) await draft.getByRole('button').first().click();
    await note.click();
  }

  await openWithDisks(page,{talks,disks:{'':createDisk(SHOP,{'readme.md':'# Shop'})},reply:'Done.'});
  await openChat(page,{title:'Shop',session:'shop',folder:SHOP});
  await find('#chat .reply').first().waitFor();

  // Two terminals print the same line.
  await page.evaluate(line => {
    outputs.server = line + '\n';
    outputs.tests = line + '\nall green\n';
  },LINE);
  const tell = (...updates) => page.evaluate(updates => {for (const update of updates) tell('shop',update)},updates);
  await tell(terminal('server','dev-server'),terminal('tests','unit-tests'),
    {sessionUpdate:'state_update',state:'running',background:['server','tests'].map(id => ({type:'terminal',terminalId:id}))});
  await find('.term-call').click();
  const terminals = find('#docExtension-terminals'),log = terminals.locator('.term-log'),title = terminals.locator('.tab-content .review-bar strong').first();
  const open = async name => {
    if (await title.isVisible()) await terminals.getByRole('button',{name:'All terminals'}).click();
    await terminals.locator('.view-row').filter({hasText:name}).click();
    await log.filter({hasText:LINE}).waitFor();
    assert.equal(await title.innerText(),name);
  };
  await open('dev-server');
  await comment(terminals,log,'Use another port');
  await waitMarked('review-draft',[LINE]);
  await open('unit-tests');
  await page.waitForTimeout(300);
  assert.deepEqual(await marked('review-draft'),[],'The comment went to another terminal');
  await shot('other-terminal');
  await jump('Use another port');
  await terminals.locator('.review-thread textarea').waitFor();
  assert.equal(await title.innerText(),'dev-server','The comment opened another terminal');
  assert.equal(await terminals.locator('.gone-text').isVisible(),false);
  assert.deepEqual(await marked('review-current'),[LINE]);
  await shot('terminal');
  await page.keyboard.press('Escape');
  await terminals.getByRole('button',{name:'All terminals'}).click();
  await page.waitForTimeout(200);
  assert.deepEqual(await marked('review-draft'),[],'The comment shows on the list');

  // The text of a question takes a comment in its tab. "Nobody" is an option of both questions.
  await openView(app,'Questions');
  const questions = find('#docExtension-questions');
  const all = questions.getByRole('button',{name:'All',exact:true});
  await all.click();
  await questions.locator('.ask-head').getByText(PAY).waitFor();
  const {y} = await all.boundingBox();
  await questions.locator('.ask-steps button').first().click();
  await questions.locator('.inspect:visible').waitFor();
  assert.equal((await all.boundingBox()).y,y,'The steps move under the pointer');
  assert.equal(await questions.locator('.inspect:visible').count(),1,'The tab shows its buttons once');
  await comment(questions,questions.locator('.ask-head').getByText(PAY),'Both ways');
  await shot('question');

  // The agent gets the name of the thing.
  await find('#input').fill('Look');
  await find('#input').press('Enter');
  const last = () => talks.shop.findLast(({from_user,text}) => from_user && text.includes('Both ways'))?.text;
  await page.waitForFunction(last);
  const text = await page.evaluate(last);
  assert.match(text,/Terminals tab · dev-server\s*\n.*ready on port 3000/);
  assert.match(text,/Questions tab · Which way to pay\?\s*\n.*Which way to pay\?/);

  // Without comments the tabs work as before.
  await page.keyboard.press('Control+,');
  await find('#sections').getByRole('button',{name:'Extensions'}).click();
  await find('[data-extension=annotations]').uncheck();
  await page.keyboard.press('Escape');
  await openView(app,'Terminals');
  await open('unit-tests');
  assert.equal(await terminals.locator('.inspect').count(),0);
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('A comment stays with its terminal or question, and the agent knows which one.');
})().catch(async error => {
  console.error(error);
  await failed?.();
  process.exit(1);
});
