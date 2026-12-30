// The host knows everything before the page is there: what each agent told about itself, helpers, terminals and done chats.
// The page gets all of it while it is built, so a callback that runs too early stops its start.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {appPage,reload} = require('./lib/native.cjs');
const {createDisk,openWithDisks} = require('./lib/disk-app.cjs');

const FOLDER = '/home/ada/shop',time = new Date().toISOString();
const AGENTS = [['claude','Claude Code'],['codex','Codex'],['pi','Pi'],['opencode','OpenCode']].map(([id,name]) => ({id,name,options:[]}));
/** What an agent tells about itself, by the method. */
const NEWS = {
  'auth/status_update':{state:'authenticated',accounts:[{label:'Plan',email:'ada@example.com',active:true}]},
  'quota/status_update':{pools:[{id:'plan',name:'Plan',windows:[]}]}
};
const chat = session => ({agent:'claude',session});
const TOLD = {
  agents:AGENTS,home:'/home/ada',
  news:AGENTS.flatMap(({id}) => Object.entries(NEWS).map(([method,params]) => ({agent:id,time,message:{method,params}}))),
  helpers:[{...chat('helper'),folder:FOLDER,title:'Count the mugs',owner:chat('shop'),with_user:false}],
  closed:[chat('closed')],done:[{...chat('shop'),time}],
  shells:[{id:'shell',chat:'shop',number:1,started_at:time},{id:'install',chat:'install:codex',number:1,started_at:time}]
};

(async () => {
  const listened = new Set([...(await appPage()).matchAll(/watchNews\(\s*['"]([^'"]+)['"]/g)].map(([,method]) => method));
  assert.ok(listened.size);
  assert.deepEqual([...listened].filter(method => !NEWS[method]),[],'NEWS has each kind of news that the page listens to');

  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const talks = {shop:[{from_user:true,text:'Hello',time},{from_user:false,text:'I am here.',time}]};
  const stored = {title:'Shop',real:{session:'shop'},state:{harness:'claude',folder:FOLDER}};
  // A new chat, and a chat that the app opens again.
  for (const session of [undefined,stored]) {
    const errors = [],page = await browser.newPage({viewport:{width:1180,height:760}});
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.stack));
    await page.addInitScript(([told,list]) => Object.assign(window,{told,installs:{list}}),
      [TOLD,AGENTS.map(({id}) => ({id,command:'get it',program:'/home/ada/bin/' + id,version:'1.2.3',chat_version:null}))]);
    await openWithDisks(page,{agent:AGENTS[0],talks,session,disks:{'':createDisk(FOLDER,{})}});
    // From here on the host answers at once, before the page of the chat exists.
    if (!session) await reload(page);
    const app = appOf(page);
    await app.locator('#input:visible').waitFor();
    if (session) await app.locator('#chat',{hasText:'I am here.'}).waitFor();
    assert.equal(await page.evaluate(() => runner.agents.on('').news().length),TOLD.news.length);
    assert.equal(await app.getByText('Circus did not start').count(),0);
    assert.deepEqual(errors,[]);
    await app.locator('body').press('Control+Comma');
    await app.getByTitle('Settings of Claude Code').click();
    await app.locator('.settings-agent-page:visible',{hasText:'ada@example.com'}).waitFor();
    assert.deepEqual(errors,[]);
    await page.close();
  }
  await browser.close();
  console.log('The page starts with a host that knows everything already.');
})().catch(error => { console.error(error); process.exit(1); });
