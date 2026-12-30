// A chat says that its agent needs a login, and the message goes out one time after it. With the mouse, with the keyboard, in
// a wide and in a narrow window.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const uneven = require('./lib/gaps.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const {reload} = require('./lib/native.cjs');
const FOLDER = '/home/ada/shop',time = new Date().toISOString(),shots = process.env.SHOTS;
const agent = {id:'codex',name:'Codex',options:[],login:{methods:['api-key','chat-gpt'],keepsSecret:true}};

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const errors = [];
  // isNew: a chat without a session, whose start needs the login already.
  async function open(width, isNew) {
    const page = await browser.newPage({viewport:{width,height:760}});
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.message));
    await openWithDisks(page,{agent,talks:{shop:[{from_user:true,text:'Hello',time},{from_user:false,text:'I am here.',time}]},disks:{'':createDisk(FOLDER,{})}});
    await page.evaluate(() => {window.needsLogin = true});
    if (isNew) await page.evaluate(folder => runner.openStored(document.querySelector('iframe').contentWindow,{title:'Shop',state:{harness:'codex',folder}}),FOLDER);
    else await openChat(page,{title:'Shop',session:'shop',folder:FOLDER,agent:'codex'});
    let app = isNew && page.frames()[1];
    for (let count = 0; count < 160 && !app; count++) {
      for (const frame of page.frames()) if (await frame.locator('#chat',{hasText:'I am here.'}).count()) app = frame;
      if (!app) await page.waitForTimeout(50);
    }
    const card = app.locator('#chat .login-card'),button = name => card.getByRole('button',{name,exact:true});
    return {page,app,card,button,
      sent:() => page.evaluate(() => window.prompts),
      logins:() => page.evaluate(() => window.logins.map(({params}) => params)),
      end:answer => page.evaluate(answer => window.endLogin(answer),answer),
      async says(...texts) {
        for (const text of texts) await card.filter({hasText:text}).waitFor();
        assert.equal(await card.count(),1);
        assert.deepEqual((await app.locator('body').evaluate(uneven)).problems,[],texts[0]);
        assert.ok(await card.evaluate(card => card.getBoundingClientRect().right <= innerWidth && card.scrollWidth <= card.clientWidth),'the card fits: ' + texts[0]);
      },
      async send(text) {
        await app.locator('#input').click();
        await app.locator('#input').fill(text);
        await app.locator('#input').press('Enter');
      },
      shot:name => shots && page.screenshot({path:`${shots}/login-${name}-${width}.png`})};
  }

  // The mouse: a cancelled login, one that fails and one that works.
  const wide = await open(1200);
  await wide.send('Move all dates to the new format.');
  await wide.says('Codex needs a login','Your message waits and goes out after the login.');
  await wide.page.locator('#projects .row.topic.s-needs .word',{hasText:/^Needs you$/}).waitFor();
  await wide.page.locator('#projects .row.topic.s-needs [title$="Needs a login"]').first().waitFor({state:'attached'});
  await wide.shot('need');
  await wide.button('Log in').click();
  await wide.says('Waits for the login in your browser','The page of Codex is open.');
  await wide.shot('wait');
  await wide.button('Cancel').click();
  await wide.says('Codex needs a login');
  await wide.button('Log in').click();
  await wide.says('Waits for the login');
  await wide.end({error:{code:-32000,message:'The service refused the code.'}});
  await wide.says('The login did not work','The service refused the code.','Your message is still here.');
  await wide.shot('failed');
  await wide.button('Try again').click();
  await wide.says('Waits for the login');
  assert.deepEqual(await wide.sent(),[]);
  await wide.end({result:{}});
  await wide.card.waitFor({state:'detached'});
  await wide.app.waitForTimeout(300);
  assert.deepEqual(await wide.sent(),['Move all dates to the new format.']);
  assert.equal(await wide.app.locator('#chat .bubble',{hasText:'Move all dates'}).count(),1);
  assert.deepEqual(await wide.logins(),Array(3).fill({methodId:'chat-gpt'}));
  await wide.page.close();

  // The keyboard: the focus follows the steps, also to the field for the key.
  const narrow = await open(420),focused = selector => narrow.app.waitForFunction(selector => document.activeElement?.matches(selector),selector);
  await narrow.send('Move all dates to the new format.');
  await narrow.says('Codex needs a login');
  await narrow.shot('need');
  await narrow.button('Use an API key…').focus();
  await narrow.page.keyboard.press('Enter');
  await narrow.says('API key for Codex');
  await focused('.login-card input');
  await narrow.shot('key');
  await narrow.page.keyboard.press('Tab');
  await narrow.page.keyboard.press('Tab');
  await narrow.page.keyboard.press('Space');
  await narrow.says('Codex needs a login');
  await focused('[data-login=begin]');
  await narrow.page.keyboard.press('Tab');
  await narrow.page.keyboard.press('Enter');
  await focused('.login-card input');
  // Without a key nothing happens.
  await narrow.page.keyboard.press('Enter');
  await narrow.page.keyboard.type('sk-example');
  await narrow.page.keyboard.press('Enter');
  await narrow.says('Codex checks the API key');
  assert.deepEqual(await narrow.logins(),[{methodId:'api-key',_meta:{'api-key':{apiKey:'sk-example'}}}]);
  await narrow.end({result:{}});
  await narrow.card.waitFor({state:'detached'});
  await narrow.app.waitForTimeout(300);
  assert.deepEqual(await narrow.sent(),['Move all dates to the new format.']);
  assert.ok(!(await narrow.page.content()).includes('sk-example') && !(await narrow.app.content()).includes('sk-example'));

  // A new chat: the message is nowhere else, so it comes back as a draft after a reload.
  const fresh = await open(1200,true);
  await fresh.send('Count the mugs.');
  await fresh.says('Codex needs a login','Your message waits and goes out after the login.');
  await fresh.page.evaluate(() => {runner.keep()});
  await reload(fresh.page);
  await fresh.page.frames()[1].waitForFunction(() => document.querySelector('#input')?.value === 'Count the mugs.');
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('A chat says that its agent needs a login, and its message goes out one time after it.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
