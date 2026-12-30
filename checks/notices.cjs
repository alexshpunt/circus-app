// A chat shows the errors, warnings and notes of its agent, new tries of a model, and why the model did not answer.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const {appOf} = require('./lib/app.cjs');
const FOLDER = '/home/ada/shop',SESSION = 'baker',time = new Date().toISOString(),shots = process.env.SHOTS;
const OVERLOADED = '529 {"type":"error","error":{"type":"overloaded_error","message":"The model is overloaded. Try again later."}}';
const text = value => [{type:'text',text:value}];

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1200,height:860}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  await page.clock.install();
  const talks = {[SESSION]:[{from_user:true,text:'Hello',time},{from_user:false,text:'I am Baker.',time}]};
  await openWithDisks(page,{talks,disks:{'':createDisk(FOLDER,{})}});
  await openChat(page,{title:'Baker',session:SESSION,folder:FOLDER});
  const app = appOf(page),chat = app.locator('#chat'),turn = chat.locator('.turn').last();
  await chat.getByText('I am Baker.').waitFor();
  const tell = (sessionUpdate, fields) => page.evaluate(([session,update]) => tell(session,update),[SESSION,{sessionUpdate,...fields}]);
  const notice = (severity, title, description) => tell('notice',{severity,title,description});
  const shot = name => shots && page.screenshot({path:`${shots}/notices-${name}.png`});
  const row = name => turn.locator('.notice-row').filter({has:page.locator('strong',{hasText:new RegExp(`^${name}$`)})}).locator('>summary');
  const wordsOf = async line => (await line.innerText()).replace(/\s+/g,' ').replace(/^[\d:]+ /,'').trim();
  const step = id => tell('tool_call_update',{toolCallId:id,name:'bash',kind:'execute',status:'completed',rawInput:{command:'npm test'}});
  async function work(id, words) {
    await tell('user_message',{messageId:id,content:text(words)});
    await tell('state_update',{state:'running'});
    await turn.locator('.bubble',{hasText:words}).waitFor();
  }

  // All three stand between the steps.
  await work('u2','Work');
  await step('c1');
  for (let count = 0; count < 3; count++) await notice('error','Extension failed: /home/ada/shop-notes/src/index.ts','No open tab.');
  await page.clock.runFor(1000);
  await notice('warning','Disk is almost full');
  await notice('info','Compacted session trimmed: 4 MB → 3 MB');
  await page.clock.runFor(1000);
  await step('c2');
  // The chat draws a moment after the message, and the row of this step is the last of all.
  const rows = turn.locator('.work-list>details');
  await rows.nth(4).waitFor();
  assert.equal(await wordsOf(row('Extension failed')),'Extension failed ×3 shop-notes · No open tab.');
  assert.equal(await wordsOf(row('Warning')),'Warning Disk is almost full');
  assert.equal(await wordsOf(row('Note')),'Note Compacted session trimmed: 4 MB → 3 MB');
  assert.deepEqual(await rows.evaluateAll(rows => rows.map(one => one.querySelector('strong').textContent)),
    ['Ran','Extension failed','Warning','Note','Ran']);
  await shot('work');

  // After the work, the error stays in sight. The folded line counts the warning, and the note is only inside.
  await page.clock.runFor(1000);
  await tell('agent_message',{messageId:'a2',content:text('Done.')});
  await tell('state_update',{state:'idle',stopReason:'end_turn'});
  const heading = turn.locator('.work-group>summary');
  await turn.locator('.work-group:not([open])').waitFor();
  assert.match(await heading.innerText(),/ · 1 warning$/);
  assert.deepEqual([await row('Extension failed').isVisible(),await row('Warning').isVisible(),await row('Note').isVisible()],[true,false,false]);
  await shot('folded');
  await heading.click();
  await row('Note').waitFor();
  assert.equal(await row('Extension failed').count(),1);

  // The keyboard opens a row, and it says everything.
  await row('Extension failed').focus();
  await page.keyboard.press('Enter');
  const body = turn.locator('.notice-row[open] .notice-text');
  assert.match(await body.innerText(),/^No open tab\.\s+\/home\/ada\/shop-notes\/src\/index\.ts\s+3 times, the last one at [\d:]{8}$/);
  await shot('open');
  await page.setViewportSize({width:420,height:860});
  assert.ok(await turn.evaluate(element => element.scrollWidth <= element.clientWidth + 12),'a narrow chat has no wide row');
  await shot('narrow');
  await page.setViewportSize({width:1200,height:860});

  // New tries change one row, and the time goes on without news.
  await work('u3','Again');
  await step('c3');
  await notice('warning','Trying again in 4 s, 1 of 2',OVERLOADED);
  const retry = row('Trying again'),left = retry.locator('>time').nth(1),line = turn.locator('.now .doing');
  await retry.waitFor();
  assert.match(await wordsOf(retry),/^Trying again in [34] s The model is overloaded · try 1 of 2$/);
  await page.clock.runFor(2000);
  assert.match(await left.textContent(),/^in [12] s$/);
  assert.match(await line.textContent(),/^Waits for the model · tries again in [12] s$/);
  await shot('retry');
  await page.clock.runFor(3000);
  assert.deepEqual([await left.textContent(),await line.textContent()],['now','Trying again']);
  await notice('warning','Trying again in 8 s, 2 of 2',OVERLOADED);
  await retry.getByText('try 2 of 2').waitFor();
  assert.equal(await turn.locator('.notice-row').count(),1);

  // The agent gives up, and the card says why.
  await notice('error','Pi stopped trying again',OVERLOADED);
  await tell('state_update',{state:'idle',stopReason:'error',error:{code:1,message:OVERLOADED}});
  const card = turn.locator('.launch-error');
  await card.waitFor();
  assert.equal(await wordsOf(row('Stopped trying')),'Stopped trying The model is overloaded · 2 tries');
  assert.equal(await card.locator('strong').textContent(),'The model did not answer');
  assert.equal(await card.locator('span').textContent(),'529 overloaded_error: The model is overloaded. Try again later.');
  assert.ok(await card.getByRole('button',{name:'Try again'}).isVisible());
  await shot('failed');

  // A try that worked is over, and nothing calls for the user.
  await work('u4','Once more');
  await notice('warning','Trying again in 1 s, 1 of 2','fetch failed');
  await row('Trying again').waitFor();
  await page.clock.runFor(2000);
  await tell('agent_message_chunk',{messageId:'a4',content:text('Hello')[0]});
  await row('Tried again').waitFor();
  assert.match(await wordsOf(row('Tried again')),/^Tried again [\d.]+ s No connection to the model · answered on try 1 of 2/);
  await tell('state_update',{state:'idle',stopReason:'end_turn'});
  await shot('answered');
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('A chat shows the notices of its agent and new tries of its model.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
