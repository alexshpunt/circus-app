// A chat that an agent started stands under the chat that asked for it: as an icon in its second line, in a stack, or as a card of its own.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {chooseIn} = require('./lib/projects.cjs');
const {openNative,reloadNative} = require('./lib/native.cjs');
const {followOperations,checkAllOperations} = require('./lib/operations.cjs');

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
  // Folded: an icon for each helper, and no rows of the helpers.
  assert.deepEqual([await namesIn('Backend'),await icons.count(),await card('Backend').locator('.rest').count()],[['Backend'],3,0]);
  await shot(page,'folded');
  await tree.getByTitle('Show 3 helpers of Backend').click();
  assert.deepEqual(await namesIn('Backend'),['Backend','Retry tests','Payment logs','Provider docs']);
  assert.equal(await icons.count(),0);
  await shot(page,'open');
  await tree.getByTitle('Hide 3 helpers of Backend').click();

  // The icon opens its helper, and the owner stays folded.
  await icons.first().click();
  const back = app.locator('#chatOrigin button:visible');
  await back.filter({hasText:/^Backend$/}).waitFor();
  await tree.locator('.dot.on').waitFor();
  assert.equal(await row('Retry tests').count(),0);
  await shot(page,'helper');
  await back.click();
  await tree.locator('.row.topic.current',{hasText:'Backend'}).waitFor();
  await app.locator('#paneTitle',{hasText:'Backend'}).waitFor();
  assert.ok(await app.locator('#chatOrigin').isHidden(),'a chat of the user belongs to no other one');
}

// The settings put the helpers under the card, as a stack.
async function stackOfCards(page) {
  const {app,tree,row,card} = sidebarOf(page);
  const choose = async name => {
    await page.keyboard.press('Control+,');
    await app.locator('#sections button',{hasText:'Helpers'}).click();
    await shot(page,'settings');
    // A press on the picture chooses it too.
    await app.locator('.example-choice',{hasText:name}).click({position:{x:40,y:20}});
    assert.equal(await app.getByRole('radio',{name}).isChecked(),true);
    await page.keyboard.press('Escape');
  };
  await choose('Stack of cards');
  const edges = card('Backend').locator('.edge');
  assert.deepEqual([await edges.count(),await card('Backend').locator('.dot').count(),await row('Backend').locator('.count').innerText()],[2,0,'3']);
  await page.locator('#agentChat').focus();
  await page.locator('#agentChat').selectOption({label:'Payment logs'});
  await page.locator('#agentEvent').selectOption({label:'Asks a question'});
  await row('Backend').locator('.calls',{hasText:'1 needs you'}).waitFor();
  const lit = card('Backend').locator('.edge.s-needs');
  assert.equal(await lit.getAttribute('title'),'Show 3 helpers of Backend · Payment logs: Asks a question');
  await shot(page,'stack');
  // Only the lower end of an edge is in sight.
  const place = await lit.boundingBox();
  await page.mouse.click(place.x + 60,place.y + place.height - 3);
  await tree.getByTitle('Hide 3 helpers of Backend').click();
  await choose('Second line');
  assert.deepEqual([await edges.count(),await card('Backend').locator('.dot').count()],[0,3]);
  await card('Backend').locator('.crew .calls',{hasText:'1 needs you'}).waitFor();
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
  await press(fold,fold.x + fold.width + 8);
  await press(first,(first.x + first.width + second.x) / 2);
  assert.equal(await isOpen(),'false','the press opens the chat and not its helpers');
  await row('Backend').locator('.fold').click();
  await press(fold,fold.x + fold.width + 8);
  assert.equal(await isOpen(),'true');
  await row('Backend').locator('.fold').click();
}

async function archiveTogether(page) {
  const {tree,row,namesIn} = sidebarOf(page);
  const archive = () => chooseIn(row('Backend'),'Archive');
  await page.locator('#agentChat').focus();
  await page.locator('#agentChat').selectOption({label:'Retry tests'});
  await page.locator('#agentEvent').selectOption({label:'Asks a question'});
  await archive();
  // Helpers at work stop only after a question. This one waits for an answer, so its work does not end before the click.
  await tree.locator('.confirm').getByRole('button',{name:'Stop and archive'}).click();
  await row('Backend').waitFor({state:'detached'});
  await tree.getByText('Archived Backend and 3 helpers').waitFor();
  await tree.getByRole('button',{name:'Undo'}).click();
  await row('Backend').waitFor();
  await tree.getByTitle('Show 3 helpers of Backend').waitFor();

  // From the archive the owner comes back with its helpers.
  await archive();
  await row('Backend').waitFor({state:'detached'});
  await tree.getByTitle('Show or hide archived chats in Development').click();
  await row('Backend').locator('.primary').click();
  await tree.locator('.row.topic.current',{hasText:'Backend'}).waitFor();
  await tree.getByTitle('Show 3 helpers of Backend').waitFor();

  // One helper alone goes to the archive as a chat of its own.
  await tree.getByTitle('Show 3 helpers of Backend').click();
  await chooseIn(row('Provider docs'),'Archive');
  await tree.getByTitle('Hide 2 helpers of Backend').waitFor();
  assert.deepEqual(await namesIn('Backend'),['Backend','Retry tests','Payment logs']);
  assert.equal(await row('Provider docs').count(),1,'the open archive shows it');
}

// Plays the app and an agent that starts helpers.
function playAgent() {
  if (window !== top) return;
  const {webview} = chrome,{postMessage} = webview;
  window.met = [];
  const send = message => fromApp({type:'agents',message});
  const line = (session,message) =>
    send({op:'line',agent:'pi',session,line:{time:new Date().toISOString(),agent:'pi',direction:'from_agent',message}});
  const place = session => ({agent:'pi',session});
  const helper = (session,owner,with_user = false) => ({...place(session),folder:'~/app',title:session,owner:owner ? place(owner) : null,with_user});
  // The second helper belongs to the first one and comes before it. The owner of the last one is in another window.
  const started = [helper('Deeper','Scout'),helper('Scout','Owner'),helper('Free'),helper('Stray','Elsewhere')];
  window.resumed = [];
  window.stopped = [];
  // The host of a later start knows what was closed meanwhile.
  const closedBefore = JSON.parse(sessionStorage.getItem('closed') ?? '[]');
  window.tell = (helpers,closed = closedBefore) => {
    const runs = ({session}) => !closed.includes(session);
    return send({op:'ready',agents:[{id:'pi',name:'Pi',options:[]}],folders:['~'],helpers:helpers.filter(runs),closed:closed.map(place),...(window.done && {done:window.done})});
  };
  window.closeHelpers = (...sessions) => tell(started,sessions);
  window.startHelpers = () => tell(started);
  // An agent claims or releases Free, or the user writes to Scout.
  window.follow = ({freeOwner,scoutWithUser}) => tell([started[0],helper('Scout','Owner',scoutWithUser),helper('Free',freeOwner),started[3]]);
  window.work = (session,state) => {
    const update = facts => line(session,{method:'session/update',params:{sessionId:session,update:facts}});
    if (state === 'running') update({sessionUpdate:'user_message',messageId:crypto.randomUUID(),content:[{type:'text',text:'Go on'}]});
    update({sessionUpdate:'state_update',state,...(state === 'idle' && {stopReason:'end_turn'})});
  };
  window.askFor = session => line(session,{id:'ask',method:'session/request_permission',params:{sessionId:session,title:'Run a command?',
    subject:{toolCall:{toolCallId:'c1',title:'npm test'}},options:[{optionId:'yes',name:'Allow',kind:'allow_once'}]}});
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
    if (message.method === 'session/close') stopped.push(chat);
    if (message.method === 'session/resume') {
      resumed.push(chat);
      line(chat,{method:'session/update',params:{sessionId:chat,update:{sessionUpdate:'replay_complete'}}});
    }
    const told = line(chat,{id:message.id,result:message.method === 'session/new' ? {sessionId:chat} : {}});
    // The chats that heard of their agent.
    if (message.method === 'session/resume') Promise.resolve(told).then(() => met.push(chat));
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
  await app.locator('#chatOrigin button:visible',{hasText:'Owner'}).waitFor();
  assert.ok(await back.isHidden(),'nobody took the helper from its owner');
  await page.evaluate(() => follow({scoutWithUser:true}));
  await back.waitFor();
  await shot(page,'give-back');
  await back.click();
  await app.locator('#toast',{hasText:'Owner did not get the helper: The core does not run'}).waitFor();
  await back.click();
  await back.waitFor({state:'hidden'});
  assert.deepEqual(await page.evaluate(() => givenBack),['Scout','Scout']);
  await app.locator('#chatOrigin button:visible').click();
  await tree.locator('.row.topic.current',{hasText:'Owner'}).waitFor();
  for (const name of ['Scout','Owner']) await tree.getByTitle(`Hide 1 helper of ${name}`).click();

  await page.addInitScript(playAgent);
  await reloadNative(page);
  await row('Owner').waitFor();
  await openAll();
  await closedHelpers(page,sidebarOf(page));
}

// An earlier version named a helper after its first message with the tag of its sender, and saved this name.
async function savedWithTag(page) {
  await openNative(page,{agents:true});
  await page.evaluate(playAgent);
  await page.evaluate(() => playApp({op:'join'}));
  const {app,tree,row} = sidebarOf(page);
  await page.evaluate(() => runner.openStored(document.querySelector('iframe').contentWindow,
    {title:'<circus from="t5 owner">Paint the shop',real:{session:'Painter'},state:{harness:'pi',folder:'~'}}));
  await tree.locator('.row.topic.current',{hasText:'<circus from="t5 owner">Paint the shop'}).waitFor();
  await page.addInitScript(playAgent);
  await reloadNative(page);
  await row('Paint the shop').waitFor();
  await app.locator('#paneTitle',{hasText:/^Paint the shop$/}).waitFor();
  await shot(page,'saved-with-tag');
}

// Two levels stand before the name. Without room the names go into a list, and the name of the chat stays.
async function wayOfHelper(page, app) {
  const parts = app.locator('#chatOrigin button:visible'),names = page.locator('.chat-strip:visible'),size = page.viewportSize();
  await parts.filter({hasText:'Scout'}).waitFor();
  assert.deepEqual(await parts.allTextContents(),['Owner','Scout']);
  assert.match(await parts.last().getAttribute('title'),/Scout, the owner of this helper/);
  assert.equal(await parts.locator('.harness').count(),2,'each name has the icon of its chat');
  await shot(page,'levels');
  // With less room the outermost name shows only its icon, and its tooltip still has the name.
  for (let width = 600; width > 390 && !await app.locator('#chatOrigin .is-bare:visible').count(); width -= 10) {
    await page.setViewportSize({width,height:700});
    await page.waitForTimeout(50);
  }
  assert.equal(await parts.first().innerText(),'');
  assert.match(await parts.first().getAttribute('title'),/Owner/);
  await shot(page,'levels-icon');
  await page.setViewportSize({width:390,height:700});
  await parts.filter({hasText:'…'}).waitFor();
  assert.ok(await names.evaluate(({scrollWidth,clientWidth}) => scrollWidth <= clientWidth),'the name of the chat is whole');
  await parts.first().click();
  assert.deepEqual((await app.locator('.pop .pop-row:visible').allInnerTexts()).map(text => text.trim()).slice(0,1),['Owner']);
  assert.equal(await app.locator('.pop .pop-row:visible .harness').count(),2,'the list has the icons too');
  await shot(page,'levels-narrow');
  await page.keyboard.press('Escape');
  await page.setViewportSize(size);
  await parts.filter({hasText:'Owner'}).waitFor();
  await tabsStay(page,app);
}
// The breadcrumbs of two chats in one group are not the same, and still no tab moves.
async function tabsStay(page, app) {
  const tab = name => page.locator('.chat-tab',{hasText:name}),places = () => page.locator('.chat-strip:visible .chat-tab').evaluateAll(all => all.map(one => Math.round(one.getBoundingClientRect().left)));
  const card = await page.locator('#projects .row.topic',{has:page.locator('.name',{hasText:/^Owner$/})}).first().locator('.name').boundingBox(),area = await page.locator('.panes').boundingBox();
  await page.mouse.move(card.x + 5,card.y + card.height / 2);
  await page.mouse.down();
  await page.mouse.move(card.x + 15,card.y + card.height / 2 + 4);
  await page.mouse.move(area.x + area.width / 2,area.y + area.height / 2,{steps:4});
  await page.mouse.up();
  await tab('Owner').waitFor();
  await app.locator('#chatOrigin').waitFor({state:'hidden'});
  const before = await places();
  await tab('Deeper').getByRole('tab').click();
  const way = app.locator('#chatOrigin');
  await way.getByText('Scout',{exact:true}).waitFor();
  assert.deepEqual(await places(),before);
  const [names,strip] = [await way.boundingBox(),await page.locator('.chat-strip:visible').boundingBox()];
  assert.ok(names.x >= strip.x + strip.width,'the breadcrumbs stand after the tabs');
  await shot(page,'levels-tabs');
  // Without the sidebar too, and the row stays clear of the button that brings it back.
  await page.keyboard.press('Control+Alt+b');
  for (let tries = 0; tries < 50 && (await places())[0] > 60; tries++) await page.waitForTimeout(100);
  await page.waitForTimeout(300);
  const hidden = await places();
  await tab('Owner').getByRole('tab').click();
  await way.waitFor({state:'hidden'});
  await page.waitForTimeout(300);
  assert.deepEqual(await places(),hidden);
  await tab('Deeper').getByRole('tab').click();
  await page.keyboard.press('Control+Alt+b');
  await way.getByText('Scout',{exact:true}).waitFor();
  // Only this chat stays, as before.
  await tab('Owner').locator('.dismiss').click();
  await tab('Owner').waitFor({state:'detached'});
}

// An agent closes its helpers for good.
async function closedHelpers(page, {app,tree,row,namesIn}) {
  const current = name => tree.locator('.row.topic.current',{hasText:name}).waitFor();
  const frames = () => page.locator('iframe').count();
  const closeHelpers = (...sessions) => page.evaluate(names => closeHelpers(...names),sessions);
  // The user reads the lower one, and the owner takes its place. The archived one goes too.
  // The archive asks first while a chat is not connected yet.
  await page.waitForFunction(() => met.includes('Free'));
  await chooseIn(row('Free'),'Archive');
  await row('Free').waitFor({state:'detached'});
  await row('Deeper').locator('.primary').click();
  await current('Deeper');
  await wayOfHelper(page,app);
  const before = await frames();
  await closeHelpers('Deeper','Free');
  await row('Deeper').waitFor({state:'detached'});
  await current('Scout');
  assert.deepEqual(await namesIn('Owner'),['Owner','Scout']);
  assert.equal(await tree.getByTitle(/Show or hide archived chats/).count(),0,'the archive is empty');
  assert.equal(await frames(),before-2,'the pages of the closed chats are gone');
  assert.deepEqual(await page.evaluate(() => stopped.filter(name => name !== 'empty')),['Free'],'only Archive asks the host to stop an agent');
  await shot(page,'closed');

  // Another chat is on the screen, and it keeps the focus.
  await row('Owner').locator('.primary').click();
  await current('Owner');
  const draft = app.locator('#input');
  await draft.fill('Half a thought');
  await closeHelpers('Deeper','Free','Scout');
  await row('Scout').waitFor({state:'detached'});
  await page.keyboard.type(' more');
  assert.equal(await draft.inputValue(),'Half a thought more');
  assert.equal(await tree.locator('.fold').count(),0);
}

// The window was closed while an agent closed its helper.
async function closedMeanwhile(page) {
  await openNative(page,{agents:true});
  await page.evaluate(playAgent);
  await page.evaluate(() => playApp({op:'join'}));
  const {tree,row,card} = sidebarOf(page);
  await page.evaluate(() => runner.openStored(document.querySelector('iframe').contentWindow,
    {title:'Owner',real:{session:'Owner'},state:{harness:'pi',folder:'~'}}));
  await row('Owner').waitFor();
  await page.evaluate(() => startHelpers());
  // The closed helper is on the screen when the window closes.
  await card('Owner').locator('.dot').click();
  await tree.locator('.dot.on').waitFor();
  await page.evaluate(() => sessionStorage.setItem('closed',JSON.stringify(['Scout','Deeper'])));
  await page.addInitScript(playAgent);
  await reloadNative(page);
  await tree.locator('.row.topic.current',{hasText:'Owner'}).waitFor();
  await page.waitForFunction(() => resumed.includes('Owner') && resumed.includes('Free'));
  assert.equal(await tree.locator('.fold').count(),0);
  assert.deepEqual(await page.evaluate(() => resumed.filter(name => ['Scout','Deeper'].includes(name))),[],'a closed chat does not start its agent');

  // Undo does not bring back a helper that an agent closed after the archive.
  await page.evaluate(() => follow({freeOwner:'Owner'}));
  await tree.getByTitle('Show 1 helper of Owner').waitFor();
  await chooseIn(row('Owner'),'Archive');
  const undo = tree.locator('#notice',{hasText:'Archived Owner and 1 helper'});
  await undo.waitFor();
  await page.evaluate(() => closeHelpers('Scout','Deeper','Free'));
  // Later it goes away by itself.
  await undo.waitFor({state:'hidden',timeout:2000});
}

// A folded chat has its next level only, but it tells what happens at any depth.
async function fromAnyDepth(page) {
  await openNative(page,{agents:true});
  await page.evaluate(playAgent);
  await page.evaluate(() => playApp({op:'join'}));
  const {tree,row,card} = sidebarOf(page);
  await page.evaluate(() => runner.openStored(document.querySelector('iframe').contentWindow,
    {title:'Owner',real:{session:'Owner'},state:{harness:'pi',folder:'~'}}));
  await row('Owner').waitFor();
  const crew = Array.from({length:14},(_,at) => 'Helper '+(at + 1));
  await page.evaluate(crew => {
    const helper = (session,owner) => ({agent:'pi',session,folder:'~/app',title:session,owner:{agent:'pi',session:owner},with_user:false});
    tell([helper('Scout','Owner'),helper('Deeper','Scout'),...crew.map(name => helper(name,'Owner'))]);
  },crew);
  // Each of them loads a chat of its own.
  await page.waitForFunction(names => names.every(name => resumed.includes(name)),['Scout','Deeper',...crew],{timeout:60000});
  const icons = card('Owner').locator('.dot'),rest = card('Owner').locator('.rest');
  const icon = name => card('Owner').locator(`.dot[title^="Open ${name}"]`);
  const isWhole = async () => assert.equal(await icons.count() + Number(await rest.innerText()),15);
  await isWhole();
  assert.equal(await card('Owner').locator('.dot[title*="Deeper"]').count(),0);

  await page.evaluate(() => work('Deeper','running'));
  await card('Owner').locator('.dot.s-working[title^="Open Scout · Deeper: "]').waitFor();
  assert.ok(await icon('Scout').locator('.harness').evaluate(async image => {
    for (let i = 0; i < 40 && !image.getAnimations().length; i++) await new Promise(done => setTimeout(done,50));
    return image.getAnimations().length;
  }),'the icon moves for the work below it');
  // One of those without a place gets one while it works.
  assert.equal(await icon('Helper 14').count(),0);
  await page.evaluate(() => work('Helper 14','running'));
  await icon('Helper 14').waitFor();
  await isWhole();

  // The focus stays on the icon, and the light and the words come from the third level.
  await icon('Scout').focus();
  await page.evaluate(() => askFor('Deeper'));
  await card('Owner').locator('.dot.s-needs[title="Open Scout · Deeper: Asks for permission"]').waitFor();
  assert.equal(await card('Owner').locator('.calls').innerText(),'1 needs you');
  assert.match(await tree.evaluate(mount => mount.shadowRoot.activeElement.title),/^Open Scout/);
  assert.doesNotMatch(await row('Owner').getAttribute('class'),/s-needs/);
  await shot(page,'depth');

  const width = async size => {
    await tree.evaluate((mount,size) => {mount.style.width = size+'px'},size);
    await page.waitForTimeout(200);
    await isWhole();
    const [line,last] = await Promise.all([card('Owner').boundingBox(),card('Owner').locator('.calls').boundingBox()]);
    const end = await rest.boundingBox();
    assert.ok(end.x + end.width <= last.x && last.x + last.width <= line.x + line.width,`${size} px: the line does not fit`);
    await shot(page,'width-'+size);
    return icons.count();
  };
  const [narrow,wide] = [await width(240),await width(420)];
  assert.ok(narrow >= 2 && narrow < wide,`${narrow} icons in a narrow sidebar and ${wide} in a wide one`);
  assert.equal(await icon('Scout').count(),1);

  // The one in the middle asks nothing itself. Its own line leads further.
  await rest.click();
  await row('Scout').waitFor();
  assert.doesNotMatch(await row('Scout').getAttribute('class'),/s-needs/);
  await card('Scout').locator('.dot.s-needs[title^="Open Deeper"]').click();
  await tree.getByTitle('Hide 15 helpers of Owner').click();
  await card('Owner').locator('.dot.on[title^="Open Scout"]').waitFor();
}

// An agent also stops to wait. Only its own word makes the chat green.
async function doneByItsWord(page) {
  await openNative(page,{agents:true});
  await page.evaluate(playAgent);
  await page.evaluate(() => {window.done = [];playApp({op:'join'})});
  const {tree,row} = sidebarOf(page);
  for (const title of ['First','Second']) {
    await page.evaluate(title => runner.openStored(document.querySelector('iframe').contentWindow,
      {title,real:{session:title},state:{harness:'pi',folder:'~'}}),title);
    await row(title).waitFor();
    await page.waitForFunction(title => resumed.includes(title),title);
  }
  const state = async name => /s-\w+/.exec(await row(name).getAttribute('class'))?.[0];
  const work = async (name,now) => {
    await page.evaluate(told => work(...told),[name,now]);
    await page.waitForTimeout(300);
    return state(name);
  };
  const mark = (...sessions) => page.evaluate(sessions => {
    window.done = sessions.map(([session,time]) => ({agent:'pi',session,time}));
    return tell([]);
  },sessions);
  assert.equal(await work('First','running'),'s-working');
  assert.equal(await work('First','idle'),undefined,'a stop alone says nothing');

  await work('First','running');
  await mark(['First','1']);
  assert.equal(await state('First'),'s-working','the agent still writes its last words');
  assert.equal(await work('First','idle'),'s-done');
  // A late message of a helper wakes the agent, and the user still has not looked.
  await work('First','running');
  assert.equal(await work('First','idle'),'s-done');
  await row('First').locator('.primary').click();
  await tree.locator('.row.topic.current',{hasText:'First'}).waitFor();
  await row('Second').locator('.primary').click();
  await tree.locator('.row.topic.current',{hasText:'Second'}).waitFor();
  await mark(['First','1'],['Second','2']);
  assert.deepEqual([await state('First'),await state('Second')],[undefined,undefined],'the user saw both');

  await mark(['First','3'],['Second','2']);
  assert.equal(await state('First'),'s-done','the next task is news again');
  await mark(['Second','2']);
  assert.equal(await state('First'),undefined,'the user gave it another task');
}

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await newPage(browser);
    await page.goto(pathToFileURL('prototype.html').href+'#projects');
    await page.waitForFunction(() => [...document.querySelectorAll('iframe')].some(frame => frame.openStored));
    await followOperations(page);
    await foldAndOpen(page);
    await pressBeside(page);
    await stackOfCards(page);
    await archiveTogether(page);
    await realHelpers(await newPage(browser));
    await savedWithTag(await newPage(browser));
    await closedMeanwhile(await newPage(browser));
    await fromAnyDepth(await newPage(browser));
    await doneByItsWord(await newPage(browser));
    await checkAllOperations(browser);
    assert.deepEqual(errors,[]);
    console.log('A helper stands under its owner, goes to the archive with it, comes back, and leaves when its owner closes it. A folded chat tells what happens at any depth. A chat is green when its agent says that it is done.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
