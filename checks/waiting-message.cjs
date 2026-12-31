// The first message of a chat waits for a login or for its agent, and Circus starts again. The chat stays in the list with
// the message, and the message goes out one time after the login.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {createDisk,openWithDisks} = require('./lib/disk-app.cjs');
const {appOf} = require('./lib/app.cjs');
const {chooseIn} = require('./lib/projects.cjs');
const {reloadNative} = require('./lib/native.cjs');
const FOLDER = '/home/ada/shop',FIRST = 'Count the mugs.',shots = process.env.SHOTS;
const agent = {id:'codex',name:'Codex',options:[],login:{methods:['api-key','chat-gpt'],keepsSecret:true}};

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  /** facts: needsLogin and startFails of lib/disk-app. They stay for the next start. */
  async function open(facts, width = 1200) {
    const page = await browser.newPage({viewport:{width,height:760}}),errors = [];
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.message));
    await openWithDisks(page,{agent,disks:{'':createDisk(FOLDER,{})}});
    const set = facts => page.evaluate(facts => {
      sessionStorage.setItem('facts',JSON.stringify(facts));
      Object.assign(window,{needsLogin:false,startFails:''},facts);
    },facts);
    await page.addInitScript(() => Object.assign(window,JSON.parse(sessionStorage.getItem('facts'))));
    await set(facts);
    const app = appOf(page),row = app.locator('#projects .row',{hasText:FIRST}),card = app.locator('#chat .launch-error');
    return {page,app,row,card,set,
      sent:() => page.evaluate(() => window.prompts),
      async send(text) {
        await app.locator('#input').click();
        await app.locator('#input').fill(text);
        await app.locator('#input').press('Enter');
      },
      newChat:() => app.locator('.sidebar-head [data-action=chat]').click(),
      /** Circus starts again, and all chats are open. */
      async restart() {
        await reloadNative(page);
        await page.waitForTimeout(1500);
      },
      shot:name => shots && page.screenshot({path:`${shots}/waiting-${name}-${width}.png`}),
      async end() {
        assert.deepEqual(errors,[]);
        await page.close();
      }};
  }

  for (const width of [1200,560]) {
    // Another chat is in front, so nobody looks at the one that waits.
    const window = await open({needsLogin:true},width),{app,row,card} = window;
    await window.send(FIRST);
    await card.filter({hasText:'Your message waits and goes out after the login.'}).waitFor();
    if (width > 700) await window.newChat();
    await window.restart();
    if (width > 700) {
      await row.getByText('Needs you').waitFor();
      await window.shot('list');
      await row.locator('.name').click();
    }
    await card.filter({hasText:'Codex needs a login'}).filter({hasText:'Your message waits and goes out after the login.'}).waitFor();
    assert.deepEqual(await app.locator('#chat .bubble:visible').allInnerTexts(),[FIRST]);
    assert.equal(await app.locator('#input').inputValue(),'');
    assert.deepEqual(await window.sent(),[]);
    await window.shot('card');
    // A second message joins the first one, and both survive.
    await window.send('Then the plates.');
    await card.filter({hasText:'Codex needs a login'}).waitFor();
    await window.restart();
    await card.filter({hasText:'Codex needs a login'}).waitFor();
    await card.getByRole('button',{name:'Log in',exact:true}).click();
    await window.page.waitForFunction(() => window.logins.length === 1);
    await window.page.evaluate(() => window.endLogin({result:{}}));
    await window.page.waitForFunction(() => window.prompts.length);
    await window.page.waitForTimeout(500);
    assert.deepEqual(await window.sent(),[`${FIRST}\n\nThen the plates.`]);
    assert.equal(await card.count(),0);
    await window.end();
  }

  // The user logs in while Circus is closed. Nobody opens the chat, and the message goes out one time.
  const away = await open({needsLogin:true});
  await away.send(FIRST);
  await away.card.waitFor();
  await away.newChat();
  await away.set({});
  await away.restart();
  await away.page.waitForFunction(() => window.prompts.length);
  assert.deepEqual(await away.sent(),[FIRST]);
  await away.row.locator('.name').waitFor();
  await away.restart();
  assert.deepEqual(await away.sent(),[],'the message went out again');
  await away.end();

  // An agent that did not start promised nothing, so the message waits for the user.
  const failed = await open({startFails:'The program is broken'});
  await failed.send(FIRST);
  await failed.card.filter({hasText:'The program is broken'}).waitFor();
  await failed.newChat();
  await failed.set({});
  await failed.restart();
  // It gets its name from the message only when the agent is there.
  await failed.app.locator('#projects #list .row .name').first().click();
  await failed.card.filter({hasText:'The program is broken'}).waitFor();
  await failed.shot('failed');
  assert.deepEqual(await failed.sent(),[]);
  await failed.card.getByRole('button',{name:'Retry'}).click();
  await failed.page.waitForFunction(() => window.prompts.length);
  assert.deepEqual(await failed.sent(),[FIRST]);
  await failed.end();

  // The chat of a task keeps its name, and takes the task before the message goes out.
  const work = await open({startFails:'The program is broken'});
  await work.app.locator('body').evaluate(() => window.demo.startWork({number:'DEV-1',name:'DEV-1: Mugs of May',text:'Work on DEV-1.',ended() {}}));
  await work.card.waitFor();
  await work.newChat();
  await work.set({});
  await work.restart();
  await work.app.locator('#projects #list .row .name').first().click();
  await work.card.getByRole('button',{name:'Retry'}).click();
  await work.page.waitForFunction(() => window.prompts.length);
  await work.app.locator('#projects .row.topic.current',{hasText:'DEV-1: Mugs of May'}).waitFor();
  assert.deepEqual(await work.page.evaluate(() => window.taken.map(({number}) => number)),['DEV-1']);
  await work.end();

  // Archive and Delete work on such a chat, and it does not come back.
  for (const action of ['Archive','Delete']) {
    const window = await open({needsLogin:true}),{page,app,row} = window;
    await window.send(FIRST);
    await window.card.waitFor();
    await window.newChat();
    await window.restart();
    await row.getByText('Needs you').waitFor();
    await chooseIn(row,action);
    const question = app.locator('#projects .confirm').getByRole('button',{name:action});
    await page.waitForTimeout(300);
    if (await question.count()) await question.click();
    const listed = app.locator('#projects #list .row',{hasText:FIRST});
    await listed.waitFor({state:'detached'});
    await window.set({});
    await window.restart();
    assert.equal(await listed.count(),0,action);
    assert.deepEqual(await window.sent(),[],`${action}: the message went out`);
    if (action === 'Archive') {
      await app.locator('#projects').getByTitle('Show or hide archived chats',{exact:true}).click();
      await row.locator('.name').click();
      await window.card.filter({hasText:'The message waits.The chat was in the archive. Your message was not sent.'}).waitFor();
      await window.card.getByRole('button',{name:'Retry'}).click();
      await page.waitForFunction(() => window.prompts.length);
      assert.deepEqual(await window.sent(),[FIRST]);
    }
    await window.end();
  }
  await browser.close();
  console.log('A message that waits for a login or for its agent keeps its chat after a new start, and goes out one time.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
