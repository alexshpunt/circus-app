// Settings → History: the chats that the user deleted. One opens without its agent, comes back to its project or loses its
// history for good, with the forks that need it. The first part plays the agent host, the second one looks at the samples.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {chooseIn} = require('./lib/projects.cjs');
const {openNative} = require('./lib/native.cjs');

const shoot = (page, name) => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/deleted-chats-${name}.png`});

// Plays a host with closed chats: some of the user, helpers of agents, and an empty one without a name.
function playHost() {
  const send = message => fromApp({type:'agents',message});
  const user = (session, title, day) => ({agent:'pi',session,title,time:`2026-01-${day}T10:00:00Z`,folder:'~',owner:null});
  const helper = n => ({...user('helper'+n,'Helper '+n,'02'),owner:{agent:'pi',session:'kept'}});
  let closed = [user('plan','Harbor plan','09'),user('lamp','Lamp <b>shop</b>','08'),user('empty',null,'07'),...Array.from({length:22},(_,n) => helper(n))];
  // The forks that need the messages of a chat.
  window.forks = {plan:[{agent:'pi',session:'fork',title:'Second plan',closed:true}]};
  Object.assign(window,{requests:[],resumed:[],stopped:[]});
  const fail = (status, error) => ({status,body:{error}});
  const routes = {
    'POST /chats/closed'(_, chats) {
      closed = [...chats.map(chat => ({...chat,time:new Date().toISOString(),owner:null})),...closed.filter(({session}) => !chats.some(chat => chat.session === session))];
      for (const {session} of chats) for (const fork of Object.values(forks).flat()) if (fork.session === session) fork.closed = true;
    },
    'GET /chats/closed/sizes':() => closed.map(({agent,session}) => ({agent,session,bytes:{plan:5_000_000,empty:0}[session] ?? 2048})),
    'GET /chats/deleted':() => ({clearing:!!window.isClearing}),
    'GET /chats/forks':query => forks[query.get('session')] ?? [],
    'POST /chats/deleted'(_, {session,forks:named}) {
      if (window.breaks) return fail(500,'The disk is full');
      const family = forks[session] ?? [];
      if (family.some(({closed}) => !closed) || family.map(({session}) => session).sort().join() !== named.sort().join()) return fail(409,'The forks are other ones');
      closed = closed.filter(chat => ![session,...named].includes(chat.session));
    }
  };
  window.closeLate = () => {
    closed.unshift({...helper('Late'),title:'Late helper',time:'2026-01-10T10:00:00Z'});
    send({op:'ready',agents:[{id:'pi',name:'Pi',options:[]}],folders:['~'],helpers:[],closed:[{agent:'pi',session:'helperLate'}]});
  };
  window.playApp = message => {
    const done = result => send({op:'done',id:message.id,result});
    if (message.op === 'join') send({op:'ready',agents:[{id:'pi',name:'Pi',options:[]}],folders:['~'],helpers:[],closed:[]});
    else if (message.op === 'history') send({op:'history',agent:'pi',session:message.session,lines:[]});
    else if (message.op === 'closed_chats') done(closed);
    else if (message.op === 'page') done({before:null,updates:[{sessionUpdate:'user_message',messageId:'u',content:[{type:'text',text:'Words of '+message.session}],_meta:{'app.circus/time':'2026-01-05T09:00:00Z'}}]});
    else if (message.op === 'list') {
      const {method,path,body} = message.request,[place,query] = path.split('?'),route = routes[`${method} ${place}`];
      if (!route) return;
      if (method === 'POST') requests.push([place,body]);
      if (window.isOld) return done(fail(404,'Not found'));
      const answer = route(new URLSearchParams(query),body);
      done(answer?.status ? answer : {status:200,body:answer});
    } else if (message.op === 'send') {
      const {id,method,params} = message.message;
      if (method === 'session/resume') resumed.push(params.sessionId);
      if (method === 'session/close') stopped.push(params.sessionId);
      const line = (direction, message) => send({op:'line',agent:'pi',session:params?.sessionId,line:{time:new Date().toISOString(),agent:'pi',direction,message}});
      line('to_agent',message.message);
      line('from_agent',{id,result:method === 'session/new' ? {sessionId:'new'} : {}});
    }
  };
}
const visible = async page => {
  for (const end = Date.now() + 8000; Date.now() < end; await page.waitForTimeout(50)) {
    for (const frame of page.frames()) {
      const settings = frame.locator('.settings-history');
      if (await settings.isVisible().catch(() => false)) return settings;
    }
  }
  throw new Error('Settings → History is not there');
};
const openSettings = async page => {
  await page.evaluate(() => {
    const frame = [...document.querySelectorAll('iframe')].find(frame => frame.checkVisibility() && frame.contentWindow.demo?.projects);
    frame.contentWindow.demo.openSettings('history');
  });
  return visible(page);
};

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH}),errors = [];
  const open = async () => {
    const page = await browser.newPage({viewport:{width:1440,height:900}});
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.stack));
    return page;
  };
  let page = await open();
  try {
    await openNative(page,{agents:true});
    await page.evaluate(playHost);
    await page.evaluate(() => {
      const {webview} = chrome,{postMessage} = webview;
      webview.postMessage = message => {
        postMessage(message);
        if (message.type === 'agents') setTimeout(playApp,0,message.message);
      };
      playApp({op:'join'});
      const [frame] = document.querySelectorAll('iframe');
      for (const [session,title] of [['kept','Kept chat'],['open','Open fork']]) runner.openStored(frame.contentWindow,{title,real:{session},state:{harness:'pi',folder:'~'}});
    });
    const side = page.locator('#projects'),row = name => side.locator('#tree .row').filter({hasText:name});
    await row('Open fork').waitFor();
    const back = () => side.getByRole('button',{name:'Back'}).click();
    let settings = await openSettings(page);
    const chats = () => settings.locator('[data-chat]'),names = () => settings.locator('.who').allInnerTexts();
    const chatOf = name => chats().filter({hasText:name}),press = (name, action) => chatOf(name).locator(`[data-do=${action}]`).click();
    const dialog = () => settings.locator('dialog');
    await chatOf('Harbor plan').getByText('deleted Jan 9, 2026 · 4.8 MB').waitFor();
    assert.deepEqual((await names()).slice(0,3).map(name => name.trim()),['Harbor plan','Lamp <b>shop</b>','Helper 0']);
    await chatOf('Helper 0').getByText('closed Jan 2, 2026').waitFor();
    assert.equal(await chats().count(),20);
    await shoot(page,'list');
    await settings.locator('[data-more]').click();
    assert.equal(await chats().count(),24,'the empty one is not there');
    assert.equal(await settings.locator('[data-more]').isVisible(),false);

    // Delete in the sidebar stops the agent, and then the host keeps the chat as deleted.
    await back();
    await chooseIn(row('Kept chat'),'Delete');
    await side.getByText('You can restore it in Settings → History.').waitFor();
    await shoot(page,'delete');
    await side.getByRole('button',{name:'Delete',exact:true}).click();
    await page.waitForFunction(() => requests.length === 1);
    assert.deepEqual(await page.evaluate(() => [stopped.at(-1),requests[0]]),['kept',['/chats/closed',[{agent:'pi',session:'kept',title:'Kept chat',folder:'~'}]]]);
    settings = await openSettings(page);
    await chatOf('Kept chat').waitFor();
    assert.match((await names())[0],/Kept chat/);

    // Open shows it without a start of the agent.
    const before = await page.evaluate(() => resumed.length);
    await press('Lamp','open');
    await page.waitForFunction(() => [...document.querySelectorAll('iframe')].some(frame => frame.checkVisibility() && frame.contentDocument.querySelector('#chat')?.textContent.includes('Words of lamp')));
    assert.equal(await page.evaluate(() => resumed.length),before,'a look starts no agent');
    settings = await openSettings(page);

    // Cancel changes nothing. A failure stays in the question, and the user can try again.
    await press('Lamp','erase');
    await dialog().getByText('The agent keeps its own copy of the session.').waitFor();
    await dialog().getByRole('button',{name:'Cancel'}).click();
    await page.evaluate(() => {window.breaks = true});
    await press('Lamp','erase');
    await dialog().getByRole('button',{name:'Delete history'}).click();
    await dialog().getByText('The history was not deleted: The disk is full').waitFor();
    await shoot(page,'failure');
    assert.equal(await chatOf('Lamp').count(),1);
    await page.evaluate(() => {window.breaks = false});
    await dialog().getByRole('button',{name:'Delete history'}).click();
    // The open chat goes, and its settings page with it.
    await page.waitForFunction(() => requests.filter(([path]) => path === '/chats/deleted').length === 2);
    settings = await openSettings(page);
    await chatOf('Lamp').waitFor({state:'detached'});

    // A fork that came after the question: nothing goes, and the question names it.
    await press('Harbor plan','erase');
    await dialog().getByText('Second plan').waitFor();
    await page.evaluate(() => forks.plan.push({agent:'pi',session:'open',title:null,closed:false}));
    await dialog().getByRole('button',{name:'Delete with its forks'}).click();
    await dialog().getByText('The forks of this chat changed.').waitFor();
    await dialog().getByText('Open fork (not deleted yet)').waitFor();
    await shoot(page,'forks');
    await dialog().getByRole('button',{name:'Delete with its forks'}).click();
    await page.waitForFunction(() => requests.filter(([path]) => path === '/chats/deleted').length === 4);
    const [closing,last] = await page.evaluate(() => requests.slice(-2));
    assert.deepEqual([closing[0],closing[1][0].session,last],['/chats/closed','open',['/chats/deleted',{agent:'pi',session:'plan',forks:['fork','open']}]]);
    await page.evaluate(() => {window.isClearing = true});
    settings = await openSettings(page);
    const clearing = settings.getByText('Circus still removes the rest of its text from the disk.');
    await clearing.waitFor();
    await shoot(page,'clearing');
    await page.evaluate(() => {window.isClearing = false});
    await clearing.waitFor({state:'hidden'});
    await chatOf('Harbor plan').waitFor({state:'detached'});
    assert.equal(await chatOf('Open fork').count(),0);
    assert.equal(await row('Open fork').count(),0);

    // An agent closes a helper after the first look at the page.
    await back();
    await page.evaluate(() => closeLate());
    settings = await openSettings(page);
    await chatOf('Late helper').getByText('closed Jan 10, 2026 · 2.0 KB').waitFor();

    // Restore brings the row back, and its agent starts.
    await press('Kept chat','restore');
    await row('Kept chat').waitFor({state:'attached'});
    await page.waitForFunction(() => resumed.at(-1) === 'kept');
    assert.equal(await chatOf('Kept chat').count(),0);
    await settings.locator('[data-do=restore]:focus').waitFor();

    await page.evaluate(() => {window.isOld = true});
    await press('Helper 5','erase');
    const isTold = () => Promise.all(page.frames().map(frame => frame.locator('#toast').filter({hasText:'This needs a newer Circus Core.'}).isVisible().catch(() => false)));
    for (const end = Date.now() + 8000; !(await isTold()).includes(true); await page.waitForTimeout(50)) assert.ok(Date.now() < end,'an older host cannot delete');
    assert.equal(await dialog().isVisible(),false);
    await page.setViewportSize({width:560,height:800});
    await shoot(page,'narrow');
    await page.close();

    page = await open();
    await page.goto(pathToFileURL('prototype.html').href+'#projects');
    const sample = page.frameLocator('.window iframe:visible').first();
    await sample.locator('#input').waitFor();
    settings = await openSettings(page);
    await settings.getByText('No deleted chats.').waitFor();
    await shoot(page,'empty');
    await page.keyboard.press('Escape');
    const chosen = page.locator('#tree .row.topic').filter({hasText:'Tax return'});
    await chooseIn(chosen,'Delete');
    await page.getByRole('button',{name:'Delete',exact:true}).click();
    settings = await openSettings(page);
    await press('Tax return','restore');
    await chosen.waitFor({state:'attached'});
    assert.deepEqual(errors,[]);
  } catch (error) {
    await shoot(page,'failed-here');
    console.error(errors);
    throw error;
  }
  await browser.close();
  console.log('Settings → History opens and restores deleted chats, and deletes a history with its forks.');
})().catch(error => {console.error(error);process.exit(1)});
