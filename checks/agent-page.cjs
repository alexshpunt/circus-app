// Settings → the page of an installed agent: its version, the login with all its ways, the logout with a question, and the
// options for new chats. With the mouse and the keyboard, in a wide and in a narrow window.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');

const FOLDER = '/home/ada/shop',time = new Date().toISOString(),shots = process.env.SHOTS,KEY = 'sk-example';
const OPTIONS = [
  {configId:'model',category:'model',name:'Model',type:'select',currentValue:'one',options:[{value:'one',name:'One'}]},
  {configId:'mode',category:'mode',name:'Permissions',type:'select',currentValue:'ask',options:[{value:'ask',name:'Ask first'},{value:'all',name:'Full access'}]},
  {configId:'fast',name:'Fast answers',type:'boolean',currentValue:false}
];
const IN = {state:'authenticated',accounts:[{label:'ChatGPT Plus',email:'ada@example.com',active:true}]},OUT = {state:'unauthenticated',accounts:[]};
const NEW = {summaries:{enabled:false,prompt:null,agents:{}},extensions_off:[],agent_options:{}};
const {agent_options:_,...OLD} = NEW;

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH}),errors = [];
  async function open({width = 1180,id = 'codex',name = 'Codex',status = IN,settings = NEW,options = OPTIONS,isChat,news} = {}) {
    const page = await browser.newPage({viewport:{width,height:760},reducedMotion:'reduce'});
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.stack));
    await page.addInitScript(([id,status,settings,news]) => {
      window.toldNews = news;
      sessionStorage.setItem('settings',sessionStorage.getItem('settings') ?? JSON.stringify(settings));
      window.loginStatus = status;
      window.installs = {list:['claude','codex','pi','opencode'].map(other => ({id:other,command:'get it',program:other === id ? '/home/ada/bin/' + id : null,version:other === id ? '1.2.3' : null,
        chat_version:id === 'codex' && other === id ? '1.3.0' : null}))};
    },[id,status,settings,news]);
    const agent = {id,name,options:structuredClone(options),...(id === 'codex' && {login:{methods:['api-key','chat-gpt'],keepsSecret:true}})};
    await openWithDisks(page,{agent,talks:{shop:[{from_user:true,text:'Hello',time},{from_user:false,text:'I am here.',time}]},disks:{'':createDisk(FOLDER,{})}});
    const app = appOf(page);
    if (isChat) {
      await openChat(page,{title:'Shop',session:'shop',folder:FOLDER,agent:id});
      await app.locator('#chat',{hasText:'I am here.'}).waitFor();
    }
    const box = app.locator('.settings-agent-page:visible');
    return {page,app,box,
      button:name => box.getByRole('button',{name,exact:true}),
      async show() {
        await app.locator('body').press('Control+Comma');
        await app.getByTitle(`Settings of ${name}`).click();
        await box.getByRole('heading',{name,exact:true}).waitFor();
      },
      async says(...texts) {
        for (const text of texts) await box.filter({hasText:text}).waitFor();
        assert.ok(await box.evaluate(box => box.scrollWidth <= box.clientWidth + 1),'the page fits: ' + texts[0]);
      },
      async pick(option, value) {
        await box.locator(`[data-option=${option}]`).click();
        await app.locator('.pop:visible').getByText(value,{exact:true}).click();
        await box.locator(`[data-option=${option}] .settings-value>span:first-child`,{hasText:value}).waitFor();
      },
      kept:() => page.evaluate(() => JSON.parse(sessionStorage.getItem('settings')).agent_options),
      end:answer => page.evaluate(answer => window.endLogin(answer),answer),
      logins:() => page.evaluate(() => window.logins.map(({params}) => params)),
      shot:name => shots && page.screenshot({path:`${shots}/agent-page-${name}-${width}.png`})};
  }

  // The version of the chats comes first. A choice is kept, a new chat gets it, and only what the user chose goes to the agent.
  const wide = await open();
  await wide.show();
  await wide.says('1.3.0','/home/ada/bin/codex (1.2.3)','ada@example.com · ChatGPT Plus','As in Codex');
  assert.equal(await wide.box.locator('[data-option=model]').count(),0);
  await wide.shot('in');
  await wide.pick('mode','Full access');
  await wide.pick('fast','On');
  assert.deepEqual(await wide.kept(),{codex:{mode:'all',fast:true}});
  await wide.pick('fast','As in Codex');
  assert.deepEqual(await wide.kept(),{codex:{mode:'all'}});
  await wide.page.evaluate(() => {window.optionsSet = []});
  await wide.page.evaluate(folder => runner.openStored(document.querySelector('iframe').contentWindow,{title:'New',state:{harness:'codex',folder}}),FOLDER);
  await wide.app.locator('#folder',{hasText:FOLDER}).waitFor();
  await wide.app.locator('#input').fill('Count the mugs.');
  await wide.app.locator('#input').press('Enter');
  await wide.page.waitForFunction(() => window.prompts.length === 1);
  assert.deepEqual((await wide.page.evaluate(() => window.optionsSet)).map(({configId,type,value}) => ({configId,type,value})),[{configId:'mode',type:'id',value:'all'}]);
  await wide.page.close();

  // A chat that comes back keeps its values. While its agent works, a logout asks first.
  const busy = await open({isChat:true});
  await busy.page.evaluate(() => {
    const settings = JSON.parse(sessionStorage.getItem('settings'));
    settings.agent_options = {codex:{mode:'all'}};
    window.playApp({op:'change_settings',id:'x',settings});
  });
  await busy.app.locator('#input').fill('Move all dates.');
  await busy.app.locator('#input').press('Enter');
  await busy.page.waitForFunction(() => window.prompts.length === 1);
  assert.equal(await busy.page.evaluate(() => window.optionsSet?.length ?? 0),0);
  await busy.page.evaluate(() => window.tell('shop',{sessionUpdate:'state_update',state:'running'}));
  await busy.show();
  await busy.says('Logged in');
  await busy.button('Log out').click();
  await busy.says('1 chat works with Codex now','“Shop”');
  await busy.shot('asks');
  await busy.button('Cancel').click();
  await busy.says('Logged in','ada@example.com');
  assert.equal(await busy.page.evaluate(() => window.loginStatus.state),'authenticated');
  await busy.button('Log out').click();
  await busy.box.getByRole('alertdialog').getByRole('button',{name:'Log out',exact:true}).click();
  await busy.says('Not logged in');
  await busy.page.close();

  // Each way in: the browser with a cancellation, a failure and a success, then a key with the keyboard. The key stays nowhere.
  for (const width of [1180,420]) {
    const out = await open({status:OUT,width});
    await out.show();
    await out.says('Not logged in');
    await out.shot('out');
    await out.button('Log in').click();
    await out.says('Waits for the login in your browser');
    await out.button('Cancel').click();
    await out.says('Not logged in');
    await out.button('Log in').click();
    await out.says('Waits for the login');
    await out.end({error:{code:-32000,message:'The service refused the code.'}});
    await out.says('The login did not work','The service refused the code.');
    assert.ok(!(await out.box.innerText()).includes('message is still here'));
    await out.shot('failed');
    await out.button('Use an API key…').focus();
    await out.page.keyboard.press('Enter');
    await out.app.locator('.login-card input:focus').waitFor();
    await out.shot('key');
    await out.page.keyboard.type(KEY);
    await out.page.keyboard.press('Enter');
    await out.says('Codex checks the API key');
    assert.deepEqual((await out.logins()).at(-1),{methodId:'api-key',_meta:{'api-key':{apiKey:KEY}}});
    await out.page.evaluate(status => {window.loginStatus = status},IN);
    await out.end({result:{}});
    await out.says('Logged in','ada@example.com');
    const left = await out.page.evaluate(() => JSON.stringify([{...localStorage},{...sessionStorage}]) + document.documentElement.outerHTML);
    assert.ok(!left.includes(KEY) && !(await out.app.locator('html').innerHTML()).includes(KEY));
    // A logout that fails says why, and the login stays.
    await out.page.evaluate(() => {window.logoutFails = 'The file is locked'});
    await out.button('Log out').click();
    await out.says('The logout did not work: The file is locked','ada@example.com');
    await out.page.close();
  }

  // An agent that tells its options only after the login gets the question for them then.
  const late = await open({status:OUT,options:[]});
  await late.show();
  await late.says('Not logged in','Codex tells its options after the login.');
  await late.button('Use an API key…').click();
  // The message field of a new chat asks too, before the login.
  const before = await late.page.evaluate(() => window.created?.length ?? 0);
  await late.page.keyboard.type(KEY);
  await late.page.keyboard.press('Enter');
  await late.says('Codex checks the API key');
  await late.page.evaluate(status => {window.loginStatus = status},IN);
  await late.end({result:{}});
  await late.says('Logged in');
  await late.page.waitForFunction(before => window.created?.length === before + 1,before);
  await late.page.close();

  // The agent host restarts while the page waits for the login and the options. The page asks the new host by itself.
  const asks = method => lost.page.waitForFunction(method => window.unanswered?.at(-1) === method,method);
  const lost = await open({id:'claude',name:'Claude Code',status:IN,options:[]});
  // The message field of the first chat asked for the options too, and the page must not live from that.
  await lost.page.evaluate(options => Object.assign(window,{laterOptions:options,silent:{'auth/status':true,'session/new':true}}),OPTIONS);
  await lost.show();
  await lost.says('Circus asks Claude Code for its login…','Circus asks Claude Code for its options…');
  await asks('auth/status');
  await lost.page.evaluate(() => {
    window.silent = {'session/new':true};
    window.restartHost();
  });
  await lost.says('Logged in','Circus asks Claude Code for its options…');
  await asks('session/new');
  await lost.shot('asks-options');
  await lost.page.evaluate(() => {
    window.silent = {};
    window.restartHost();
  });
  await lost.says('Permissions','Fast answers');
  await lost.page.close();

  // The agent told its login before the page of the first chat is there. This page starts, and the login is known at once.
  const known = await open({id:'claude',name:'Claude Code',status:IN,news:[{agent:'claude',time,message:{method:'auth/status_update',params:IN}}]});
  await known.page.waitForFunction(() => runner.agents.on('').news().length);
  await known.page.evaluate(() => {
    window.silent = {'auth/status':true};
    delete runner.agentSetup;
    document.querySelector('iframe').srcdoc += ' ';
  });
  await known.page.waitForFunction(() => runner.agentSetup);
  await known.show();
  await known.says('Logged in','ada@example.com');
  await known.page.close();

  // An agent that refuses says why, and the user asks again with the keyboard.
  const refused = await open({id:'claude',name:'Claude Code',status:IN,options:[]});
  await refused.page.evaluate(options => Object.assign(window,{laterOptions:options,silent:{'auth/status':'The disk is full','session/new':'The folder is gone'}}),OPTIONS);
  await refused.show();
  await refused.says('did not answer when Circus asked for its login: The disk is full','did not answer when Circus asked for its options: The folder is gone');
  await refused.shot('refused');
  await refused.page.evaluate(() => {window.silent = {}});
  await refused.button('Try again').last().focus();
  await refused.page.keyboard.press('Enter');
  await refused.says('Logged in','Permissions','Fast answers');
  await refused.page.close();

  // An agent without options of its own does not leave the page waiting.
  const plain = await open({id:'opencode',name:'OpenCode',status:null,options:[]});
  await plain.show();
  await plain.says('OpenCode has no options of its own.');
  await plain.page.close();

  // Pi writes the options into its own settings, and the page says so.
  const writes = await open({id:'pi',name:'Pi',status:null});
  await writes.show();
  await writes.says('Pi writes a choice into its own settings');
  await writes.shot('pi-options');
  await writes.page.close();

  // Pi tells no login, so the page names the command. An older core keeps no options.
  const pi = await open({id:'pi',name:'Pi',status:null,settings:OLD});
  await pi.show();
  await pi.says('Pi does not tell Circus if it has a login','run pi in a terminal and enter /login','This needs a newer Circus Core.');
  assert.equal(await pi.button('Log out').count(),0);
  assert.equal(await pi.box.locator('[data-option]').count(),0);
  await pi.shot('pi');
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The page of an agent shows its login and keeps its options for new chats.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
