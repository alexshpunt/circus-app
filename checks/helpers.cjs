// A chat that an agent started stands under the chat that asked for it, folded into icons or open as a card of its own.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative,reloadNative} = require('./lib/native.cjs');

const errors = [];
async function newPage(browser) {
  const page = await browser.newPage({viewport:{width:1280,height:900}});
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.stack ?? error.message));
  return page;
}
function sidebarOf(page) {
  const app = appOf(page),tree = page.locator('#projects').first();
  const row = name => tree.locator('.row.topic').filter({has:page.locator('.name',{hasText:new RegExp('^'+name+'$')})});
  const card = name => row(name).locator('..');
  const namesIn = name => card(name).locator('.name').allTextContents();
  return {app,tree,row,card,namesIn};
}
const shot = (page,name) => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/helpers-${name}.png`});

async function foldAndOpen(page) {
  const {app,tree,row,card,namesIn} = sidebarOf(page);
  await row('Backend').waitFor();
  const icons = card('Backend').locator('.dot');
  // Folded: two icons and the number, and no rows of the helpers.
  assert.deepEqual([await namesIn('Backend'),await icons.count(),await card('Backend').locator('.number').innerText()],[['Backend'],2,'3']);
  await shot(page,'folded');
  await tree.getByTitle('Show 3 helpers of Backend').click();
  assert.deepEqual(await namesIn('Backend'),['Backend','Retry tests','Payment logs','Provider docs']);
  assert.equal(await icons.count(),0);
  await shot(page,'open');
  await tree.getByTitle('Hide 3 helpers of Backend').click();

  // The icon opens its helper, and the owner stays folded.
  await icons.first().click();
  const back = app.locator('#ownerButton');
  await back.filter({hasText:'Helper of Backend'}).waitFor();
  await tree.locator('.dot.on').waitFor();
  assert.equal(await row('Retry tests').count(),0);
  await shot(page,'helper');
  await back.click();
  await tree.locator('.row.topic.current',{hasText:'Backend'}).waitFor();
  await app.locator('#paneTitle',{hasText:'Backend'}).waitFor();
  assert.ok(await app.locator('#ownerButton').isHidden(),'a chat of the user has no owner');
}

// A press on the row opens the chat of the owner, also beside its name and between the icons.
async function pressBeside(page) {
  const {tree,row,card} = sidebarOf(page);
  const current = name => tree.locator('.row.topic.current',{hasText:name}).waitFor();
  const isOpen = () => row('Backend').locator('.fold').getAttribute('aria-expanded');
  const press = async (box,x) => {
    await row('Website').locator('.primary').click();
    await current('Website');
    await page.mouse.click(x,box.y + box.height / 2);
    await current('Backend');
  };
  const fold = await row('Backend').locator('.fold').boundingBox();
  const [first,second] = await Promise.all([0,1].map(at => card('Backend').locator('.dot').nth(at).boundingBox()));
  await press(fold,(fold.x + fold.width + first.x) / 2);
  await press(first,(first.x + first.width + second.x) / 2);
  assert.equal(await isOpen(),'false','the press opens the chat and not its helpers');
  await row('Backend').locator('.fold').click();
  await press(fold,(fold.x + fold.width + first.x) / 2);
  assert.equal(await isOpen(),'true');
  await row('Backend').locator('.fold').click();
}

async function archiveTogether(page) {
  const {tree,row,card,namesIn} = sidebarOf(page);
  const archive = tree.getByTitle('Archive Backend with its helpers');
  await page.locator('#agentChat').focus();
  await page.locator('#agentChat').selectOption({label:'Retry tests'});
  await page.locator('#agentEvent').selectOption({label:'Asks a question'});
  await row('Backend').hover();
  await archive.click();
  // Helpers at work stop only after a question. This one waits for an answer, so its work does not end before the click.
  await tree.locator('.confirm').getByRole('button',{name:'Stop and archive'}).click();
  await row('Backend').waitFor({state:'detached'});
  await tree.getByText('Archived Backend and 3 helpers').waitFor();
  await tree.getByRole('button',{name:'Undo'}).click();
  await row('Backend').waitFor();
  assert.equal(await card('Backend').locator('.number').textContent(),'3');

  // From the archive the owner comes back with its helpers.
  await row('Backend').hover();
  await archive.click();
  await row('Backend').waitFor({state:'detached'});
  await tree.getByTitle('Show or hide archived chats in Development').click();
  await row('Backend').locator('.primary').click();
  await tree.locator('.row.topic.current',{hasText:'Backend'}).waitFor();
  assert.equal(await card('Backend').locator('.number').textContent(),'3');

  // One helper alone goes to the archive as a chat of its own.
  await tree.getByTitle('Show 3 helpers of Backend').click();
  await row('Provider docs').hover();
  await row('Provider docs').locator('[data-action=park]').click();
  await tree.getByTitle('Hide 2 helpers of Backend').waitFor();
  assert.deepEqual(await namesIn('Backend'),['Backend','Retry tests','Payment logs']);
  assert.equal(await row('Provider docs').count(),1,'the open archive shows it');
}

// Plays the app and an agent that starts helpers.
function playAgent() {
  if (window !== top) return;
  const {webview} = chrome,{postMessage} = webview;
  const send = message => fromApp({type:'agents',message});
  const line = (session,message) =>
    send({op:'line',agent:'pi',session,line:{time:new Date().toISOString(),agent:'pi',direction:'from_agent',message}});
  const place = session => ({agent:'pi',session});
  const helper = (session,owner,with_user = false) => ({...place(session),folder:'~/app',title:session,owner:owner ? place(owner) : null,with_user});
  // The second helper belongs to the first one and comes before it. The owner of the last one is in another window.
  const started = [helper('Deeper','Scout'),helper('Scout','Owner'),helper('Free'),helper('Stray','Elsewhere')];
  window.resumed = [];
  window.tell = helpers => send({op:'ready',agents:[{id:'pi',name:'Pi',options:[]}],folders:['~'],helpers});
  window.startHelpers = () => tell(started);
  // An agent claims or releases Free, or the user writes to Scout.
  window.follow = ({freeOwner,scoutWithUser}) => tell([started[0],helper('Scout','Owner',scoutWithUser),helper('Free',freeOwner),started[3]]);
  window.givenBack = [];
  function playApp({op,id,session,message}) {
    if (op === 'join') tell(sessionStorage.getItem('restore') ? started : []);
    if (op === 'history') send({op,agent:'pi',session,lines:[]});
    if (op === 'page') send({op:'done',id,result:{updates:[],before:null}});
    if (op === 'give_back') {
      givenBack.push(session);
      if (givenBack.length === 1) return send({op:'error',id,message:'The core does not run'});
      send({op:'done',id});
      startHelpers();
    }
    if (op !== 'send' || !message.id) return;
    const chat = message.params.sessionId ?? 'empty';
    if (message.method === 'session/resume') {
      resumed.push(chat);
      line(chat,{method:'session/update',params:{sessionId:chat,update:{sessionUpdate:'replay_complete'}}});
    }
    line(chat,{id:message.id,result:message.method === 'session/new' ? {sessionId:chat} : {}});
  }
  webview.postMessage = message => {
    postMessage(message);
    if (message.type === 'agents') setTimeout(playApp,0,message.message);
  };
  window.playApp = playApp;
}

async function realHelpers(page) {
  await openNative(page,{agents:true});
  await page.evaluate(playAgent);
  await page.evaluate(() => playApp({op:'join'}));
  const {app,tree,row,card,namesIn} = sidebarOf(page);
  await page.evaluate(() => runner.openStored(document.querySelector('iframe').contentWindow,
    {title:'Owner',real:{session:'Owner'},state:{harness:'pi',folder:'~'}}));
  await row('Owner').waitFor();
  await page.evaluate(() => startHelpers());
  await card('Owner').locator('.dot').waitFor();
  await page.waitForFunction(() => ['Scout','Deeper','Free'].every(name => resumed.includes(name)));
  assert.ok(!await page.evaluate(() => resumed.includes('Stray')),'a helper of another window stays there');
  assert.match(await row('Owner').getAttribute('class'),/current/,'a new helper does not take the screen');

  // The same list again adds nothing.
  await page.evaluate(() => startHelpers());
  const openAll = async () => {
    for (const name of ['Owner','Scout']) await tree.getByTitle(`Show 1 helper of ${name}`).click();
    assert.deepEqual(await namesIn('Owner'),['Owner','Scout','Deeper']);
    assert.deepEqual([await row('Free').count(),await row('Stray').count()],[1,0]);
  };
  await openAll();

  // An agent claims a chat that runs already, and releases it.
  await page.evaluate(() => follow({freeOwner:'Owner'}));
  await tree.getByTitle('Hide 2 helpers of Owner').waitFor();
  assert.deepEqual(await namesIn('Owner'),['Owner','Scout','Deeper','Free']);
  await page.evaluate(() => follow({}));
  await tree.getByTitle('Hide 1 helper of Owner').waitFor();
  assert.equal(await row('Free').count(),1,'a released chat stays in the window');

  // The user talks with the helper, and gives it back. The first attempt fails.
  await row('Scout').locator('.primary').click();
  const back = app.getByRole('button',{name:'Give back'});
  await app.locator('#ownerButton',{hasText:'Helper of Owner'}).waitFor();
  assert.ok(await back.isHidden(),'nobody took the helper from its owner');
  await page.evaluate(() => follow({scoutWithUser:true}));
  await back.waitFor();
  await shot(page,'give-back');
  await back.click();
  await app.locator('#toast',{hasText:'Owner did not get the helper: The core does not run'}).waitFor();
  await back.click();
  await back.waitFor({state:'hidden'});
  assert.deepEqual(await page.evaluate(() => givenBack),['Scout','Scout']);
  await app.locator('#ownerButton').click();
  await tree.locator('.row.topic.current',{hasText:'Owner'}).waitFor();
  for (const name of ['Scout','Owner']) await tree.getByTitle(`Hide 1 helper of ${name}`).click();

  await page.addInitScript(playAgent);
  await reloadNative(page);
  await row('Owner').waitFor();
  await openAll();
}

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await newPage(browser);
    await page.goto(pathToFileURL('prototype.html').href+'#projects');
    await foldAndOpen(page);
    await pressBeside(page);
    await archiveTogether(page);
    await realHelpers(await newPage(browser));
    assert.deepEqual(errors,[]);
    console.log('A helper stands under its owner, goes to the archive with it and comes back.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
