// Settings → the page of an installed agent: its version, the login with all its ways, the logout with a question, and the
// options for new chats. With the mouse and the keyboard, in a wide and in a narrow window.
const assert = require('node:assert/strict');
const {isDeepStrictEqual} = require('node:util');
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
  async function open({width = 1180,id = 'codex',name = 'Codex',status = IN,settings = NEW,options = OPTIONS,isChat} = {}) {
    const page = await browser.newPage({viewport:{width,height:760},reducedMotion:'reduce'});
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.stack));
    await page.addInitScript(([id,status,settings]) => {
      sessionStorage.setItem('settings',sessionStorage.getItem('settings') ?? JSON.stringify(settings));
      window.loginStatus = status;
      window.installs = {list:['claude','codex','pi','opencode'].map(other => ({id:other,command:'get it',program:other === id ? '/home/ada/bin/' + id : null,version:other === id ? '1.2.3' : null,
        chat_version:id === 'codex' && other === id ? '1.3.0' : null}))};
    },[id,status,settings]);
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
      // The page shows a choice before the host has it.
      async keeps(options) {
        const read = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('settings')).agent_options);
        for (const end = Date.now() + 3000; Date.now() < end && !isDeepStrictEqual(await read(),options);) await page.waitForTimeout(20);
        assert.deepEqual(await read(),options);
      },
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
  await wide.keeps({codex:{mode:'all',fast:true}});
  await wide.pick('fast','As in Codex');
  await wide.keeps({codex:{mode:'all'}});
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
  await busy.page.keyboard.press('Escape');
  await busy.says('Logged in','ada@example.com');
  await busy.box.locator('[data-do=logout]:focus').waitFor();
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
    const head = out.app.locator('#settings .page-head'),back = head.locator('.page-back');
    const tools = out.button('Tools…'),agent = out.app.getByTitle('Settings of Codex');
    await tools.click();
    assert.equal(await head.locator('h1').innerText(),'Tools');
    assert.deepEqual(await head.locator('.breadcrumbs button[title^="Back to"]').evaluateAll(items => items.map(item => item.title)),['Back to All agents','Back to Codex']);
    assert.ok(await head.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await out.shot('tools');
    await back.click();
    await out.app.locator('[data-do=tools]:focus').waitFor();
    await tools.press('Enter');
    await out.page.keyboard.press('Escape');
    await out.says('Not logged in');
    await tools.click();
    await head.getByTitle('Back to All agents').click();
    await agent.waitFor();
    assert.equal(await head.locator('.breadcrumbs').isVisible(),false);
    await agent.click();
    if (width > 1000) {
      await out.app.locator('.back').click();
      await agent.click();
      // The list and the agent page share the login. Esc also works with a key in the list.
      await out.button('Use an API key…').click();
      await out.app.locator('#sections').getByRole('button',{name:'All agents'}).click();
      const key = out.app.locator('.setup-rows .login-card input:visible');
      await key.fill(KEY);
      await key.press('Escape');
      await key.waitFor({state:'detached'});
      assert.deepEqual(errors,[]);
      await out.app.locator('[data-setup=login]:focus').waitFor();
      assert.equal(await head.locator('.breadcrumbs').isVisible(),false);
      await agent.click();
    }
    await out.shot('out');
    await out.button('Log in').click();
    await out.says('Waits for the login in your browser');
    await out.page.keyboard.press('Escape');
    await out.says('Not logged in');
    await out.button('Log in').click();
    await out.says('Waits for the login');
    await out.end({error:{code:-32000,message:'The service refused the code.'}});
    await out.says('The login did not work','The service refused the code.');
    assert.ok(!(await out.box.innerText()).includes('message is still here'));
    await out.shot('failed');
    await out.app.locator('[data-login=begin]:focus').waitFor();
    await out.page.keyboard.press('Shift+Tab');
    await out.page.keyboard.press('Enter');
    await out.app.locator('.login-card input:focus').waitFor();
    await out.shot('key');
    await out.page.keyboard.type(KEY);
    await out.page.keyboard.press('Enter');
    await out.says('Codex checks the API key');
    // The page says this a moment before the request reaches the agent.
    await out.page.waitForFunction(() => window.logins.at(-1)?.params.methodId === 'api-key');
    // The card changes before the request leaves.
    await out.page.waitForFunction(() => window.logins.at(-1)?.params.methodId === 'api-key');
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
  // Without options, only the row of the scripts is there.
  await plain.says('New chats','Which agents work with scripts');
  assert.equal(await plain.box.locator('[data-option]').count(),0);
  await plain.page.close();

  // Pi writes the options into its own settings, and the page says so.
  const writes = await open({id:'pi',name:'Pi',status:null});
  await writes.show();
  await writes.says('Pi writes a choice into its own settings');
  await writes.shot('pi-options');
  await writes.page.close();

  // Pi has many providers. Its page lists the logged in ones, and Circus Core asks what a new login needs.
  const many = await open({id:'pi',name:'Pi',status:null});
  await many.page.evaluate(() => {
    window.providers = [{id:'anthropic',name:'Anthropic',ways:['browser','key']},{id:'deepseek',name:'DeepSeek',ways:['key'],connection:{kind:'key'}}];
    window.given = [];
    window.answerAgent = ({method,params}) => {
      if (method === '_app.circus/providers/list') return {result:{providers:window.providers}};
      if (method === '_app.circus/providers/answer') return window.given.push(params.value),{result:{}};
      if (method !== '_app.circus/providers/logout') return;
      window.providers.find(({id}) => id === params.provider).connection = undefined;
      return {result:{}};
    };
  });
  const asked = question => many.page.evaluate(question => window.tellNews('_app.circus/providers/question',{requestId:window.logins.at(-1).id,question}),question);
  const started = count => many.page.waitForFunction(count => window.logins.length === count,count);
  await many.show();
  await many.says('DeepSeek','API key');
  await many.button('Add a provider…').click();
  await many.button('Log in').click();
  await started(1);
  await asked({type:'browser',url:'https://example.com/login'});
  await many.says('Waits for the login in your browser');
  assert.deepEqual(await many.page.evaluate(() => messages.filter(({type}) => type === 'outside').map(({url}) => url)),['https://example.com/login']);
  await many.shot('provider-browser');
  await many.page.keyboard.press('Escape');
  await many.button('Use an API key…').click();
  await started(2);
  assert.deepEqual((await many.logins()).at(-1),{provider:'anthropic',way:'key'});
  await asked({type:'secret',message:'Enter the key'});
  await many.box.locator('input[type=password]').fill(KEY);
  await many.box.locator('input[type=password]').press('Enter');
  await many.page.waitForFunction(() => window.given.length === 1);
  await many.says('Pi saves the login');
  await many.page.evaluate(() => {window.providers[0].connection = {kind:'key'}});
  await many.end({result:{}});
  await many.box.locator('[data-row=anthropic]').waitFor();
  await many.says('Anthropic','DeepSeek');
  assert.ok(!(await many.app.locator('html').innerHTML()).includes(KEY));
  await many.box.locator('[data-row=anthropic]').getByRole('button',{name:'Log out'}).click();
  await many.box.locator('[data-row=anthropic]').waitFor({state:'detached'});
  await many.page.close();

  // Pi tells no login, so the page names the command. An older core knows no providers and keeps no options.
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
