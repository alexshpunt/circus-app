// The subagents that the agent starts itself: the list in the work, and the work of each one in the side panel. The user
// can read it and has no field to write to it.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const uneven = require('./lib/gaps.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');

const SHOP = '/home/ada/shop',shots = process.env.SHOTS;
const text = text => [{type:'text',text}];
const state = (state, more) => ({sessionUpdate:'state_update',state,...more});
const child = (sessionId, state, more) => ({sessionUpdate:'subagent_update',sessionId,...(state !== undefined && {state}),...more});
const given = (messageId, to, words) => ({sessionUpdate:'session_message',messageId,senderSessionId:'shop',recipientSessionId:to,content:text(words)});
const call = (toolCallId, more) => ({sessionUpdate:'tool_call_update',toolCallId,name:'bash',kind:'execute',title:'npm test',status:'completed',rawInput:{command:'npm test'},
  content:[{type:'content',content:{type:'text',text:'12 tests passed'}}],...more});
const running = {state:'running'},done = {state:'idle',stopReason:'end_turn'};
const stored = [call('old-call'),{sessionUpdate:'agent_message',messageId:'old-answer',content:text('The totals are right.')}]
  .map(update => ({...update,_meta:{'app.circus/time':new Date(Date.now() - 60_000).toISOString()}}));

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1280,height:850},reducedMotion:'reduce'}),errors = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror',error => errors.push(error.stack));
  const app = appOf(page),list = app.locator('#chat .subagents'),view = app.locator('.subagent-view:visible');
  const row = name => list.locator('.subagent').filter({hasText:name});
  const tell = (session, ...updates) => page.evaluate(([session,updates]) => updates.forEach(update => window.tell(session,update)),[session,updates]);
  async function looks(name) {
    assert.deepEqual((await app.locator('body').evaluate(uneven)).problems,[]);
    if (!shots) return;
    const take = look => page.screenshot({path:[shots,'subagents-' + name + '-' + look + '.png'].join('/')});
    await take('light');
    const paint = theme => Promise.all([page,app].map(place => place.locator('html').first().evaluate((root,theme) => {root.dataset.theme = theme},theme)));
    await paint('ink');
    await take('dark');
    await paint('paper');
    await page.setViewportSize({width:480,height:850});
    await take('narrow');
    await page.setViewportSize({width:1280,height:850});
  }
  await openWithDisks(page,{disks:{'':createDisk(SHOP,{'readme.md':'# Shop'})},reply:'The shop runs.',pages:{tests:stored}});
  await openChat(page,{title:'Shop',session:'shop',folder:SHOP});
  await app.locator('#chat .reply').first().waitFor();

  // Three start together: one step has all of them, and the chat says that the agent waits.
  await tell('shop',{sessionUpdate:'user_message',messageId:'u9',content:text('Check the shop before the release')},state('running'),
    child('review',running,{title:'Reviewer'}),given('m1','review','Read the diff of the cart.\n\nReport only **real** problems.'),
    child('tests',running,{title:'Tester'}),given('m2','tests','Run the tests of the cart'),
    child('docs',running,{title:'Writer',description:'Compares the readme with the code'}));
  await list.getByText('Started 3 subagents').waitFor();
  assert.equal(await list.count(),1);
  assert.equal(await list.locator('summary .argument').innerText(),'3 working');
  assert.match(await row('Reviewer').innerText(),/Reviewer\s*Read the diff of the cart\. Report only real problems\.\s*\d+s/);
  assert.match(await row('Writer').innerText(),/Compares the readme/);
  await app.locator('#chat').getByText('Waits for 3 subagents').first().waitFor();
  const first = await row('Reviewer').locator('time').innerText();
  await row('Reviewer').locator('time').filter({hasNotText:first}).waitFor();

  // The work of one, while it goes on.
  await tell('review',state('running'),call('c1'),call('c2',{status:'in_progress',content:[],rawInput:{command:'npm run lint'}}));
  await row('Reviewer').click();
  await view.getByRole('heading',{name:'Task from the agent'}).waitFor();
  assert.equal(await view.locator('strong').first().innerText(),'real');
  assert.equal(await view.locator('.call').count(),2);
  await view.getByText(/^Works for \d+s…$/).waitFor();
  await view.getByText('Belongs to the agent of this chat. You can read it, but only the agent writes to it.').waitFor();
  assert.equal(await view.locator('textarea,input,[contenteditable=true]').count(),0,'there is no field for a message');
  assert.equal(await row('Reviewer').getAttribute('aria-current'),'true');
  await view.locator('.call summary').first().click();
  await view.getByText('12 tests passed').waitFor();
  // Its notices show too. The user cannot comment on it, and its steps are in no other column.
  await tell('review',{sessionUpdate:'notice',severity:'warning',title:'The disk is almost full'});
  const notice = view.locator('.notice-row');
  await notice.getByText('The disk is almost full').first().waitFor();
  assert.deepEqual(await view.locator('.call-actions button').evaluateAll(buttons => [...new Set(buttons.map(({title}) => title))].filter(title => /comment|go to/i.test(title))),[]);
  await looks('works');
  await tell('review',call('c2',{content:[],rawInput:{command:'npm run lint'}}));
  await page.waitForTimeout(300);
  assert.ok(await view.getByText('12 tests passed').isVisible(),'an opened step stays open');

  // The keyboard: Escape leads back to the row and does not stop the agent.
  await view.focus();
  await page.keyboard.press('Escape');
  await view.waitFor({state:'hidden'});
  assert.equal(await app.locator(':focus').getAttribute('data-subagent'),'review');
  assert.deepEqual(await page.evaluate(() => window.cancelled),[]);
  await page.keyboard.press('Enter');
  await view.waitFor();

  // One fails. Another asks the user, and the chat shows its question.
  await tell('review',{sessionUpdate:'agent_message',messageId:'a1',content:text('The cart has no problems.')});
  await tell('shop',child('review',done),{...given('m3','shop','The cart has no problems.'),senderSessionId:'review'},
    child('tests',{state:'idle',stopReason:'error',error:{code:1,message:'The model did not answer'}}));
  await view.getByRole('heading',{name:'Result'}).waitFor();
  assert.equal(await view.getByText('The cart has no problems.').count(),1);
  const gap = await view.locator('.work-list').evaluate(list => list.nextElementSibling.getBoundingClientRect().top - list.getBoundingClientRect().bottom);
  assert.ok(gap >= 10,'the result stands apart from the steps: ' + gap);
  await page.evaluate(() => window.ask('docs',{id:'q1',method:'session/request_permission',params:{sessionId:'docs',title:'Allow this command?',
    options:[{optionId:'yes',name:'Allow',kind:'allow_once'}],subject:{type:'command',command:'npm run docs',cwd:'/srv/shop'}}}));
  await app.locator('.ask').getByRole('button',{name:'Allow'}).click();
  await app.locator('.ask').waitFor({state:'detached'});
  assert.deepEqual(await page.evaluate(() => window.answers.map(({id}) => id)),['q1']);
  await tell('shop',child('docs',done));
  await list.getByText('2 finished, 1 failed').waitFor();
  assert.match(await row('Tester').innerText(),/failed · \d+s/);
  await row('Tester').click();
  await view.getByText('The model did not answer').waitFor();
  await looks('failed');

  // A step that is about the session of a subagent leads to it.
  await tell('shop',call('wait',{name:'wait',kind:'other',title:'Wait for agents',rawInput:{},content:[{type:'session',sessionId:'review'}]}));
  await app.locator('#chat .subagent-link').click();
  await view.getByRole('heading',{name:'Result'}).waitFor();
  assert.equal(await app.locator('.pane-tab').filter({hasText:'Reviewer'}).count(),1,'each subagent has one tab');

  // After the work the step folds with it, and the heading still tells about the subagents.
  await tell('shop',{sessionUpdate:'agent_message',messageId:'a9',content:text('The shop is ready.')},state('idle',{stopReason:'end_turn'}));
  const heading = app.locator('#chat .work-heading').last();
  await heading.filter({hasText:/Worked for .* · 3 subagents$/}).waitFor();
  assert.ok(await row('Reviewer').isHidden());
  await heading.click();
  await row('Reviewer').waitFor();
  await looks('after');

  // The next window gets the list with the chat, and the work from the history of the host.
  const children = [{id:'tests',title:'Tester',task:'Run the tests of the cart',state:'done',began:Date.now() - 60_000,end:Date.now() - 50_000,at:Date.now() - 60_000}];
  await page.evaluate(({children,folder}) => runner.openStored(document.querySelector('iframe').contentWindow,
    {title:'Shop again',real:{session:'again',children},state:{harness:'pi',folder}}),{children,folder:SHOP});
  await list.getByText('Started a subagent').waitFor({state:'attached'});
  if (await row('Tester').isHidden()) await app.locator('#chat .work-heading').last().click();
  await row('Tester').click();
  await view.getByText('The totals are right.').waitFor();
  assert.equal(await view.getByText('Run the tests of the cart').count(),1);
  assert.deepEqual(errors,[]);
  await browser.close();
})().catch(error => {console.error(error);process.exit(1)});
