// The name of the app opens its menu. The settings take the place of the sidebar and of all chats, which stay as they were.
const assert = require('node:assert/strict');
const {mkdtempSync,rmSync} = require('node:fs');
const {join} = require('node:path');
const {tmpdir} = require('node:os');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative} = require('./lib/native.cjs');
const {openView} = require('./lib/panel.cjs');

const errors = [];
async function openPage(browser, width = 1280) {
  const page = await browser.newPage({viewport:{width,height:800}});
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  return page;
}
async function openSample(browser, width) {
  const page = await openPage(browser,width);
  await page.goto(pathToFileURL('prototype.html').href+'#projects');
  const app = appOf(page);
  await app.locator('#chat').waitFor({state:'attached'});
  return {page,app};
}

async function openFromRow({page,app}) {
  // The name of the app is only a name.
  await app.locator('.circus-brand').click();
  assert.equal(await app.locator('.row-menu.show').count(),0);
  await app.locator('#foot button[title^="Settings"]').focus();
  await page.keyboard.press('Enter');
  await app.locator('#settings').waitFor();
}

async function checkSettings({page,app}) {
  const settings = app.locator('#settings'),field = name => settings.locator(`[data-field=${name}]`);
  const pi = settings.locator('.settings-agents > li').first();
  const button = name => pi.locator(`[data-do=${name}]`);
  assert.equal(await app.locator('#composer').isVisible(),false,'the chat shows through the settings');

  // A menu closes before the settings do.
  await button('model').click();
  await page.keyboard.press('Escape');
  assert.ok(await settings.isVisible());
  await button('model').click();
  await app.locator('.pop.show .pop-row',{hasText:'claude-sonnet'}).first().click();
  assert.match(await button('model').innerText(),/claude-sonnet/);
  await button('level').click();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  assert.equal((await button('level').innerText()).trim(),'medium');

  // The prompt for all agents applies until an agent has its own.
  await field('prompt').fill('One line, please');
  await button('own').click();
  assert.equal(await pi.locator('[data-field=own]').inputValue(),'One line, please');
  await pi.locator('[data-field=own]').fill('Only for this agent');
  await settings.locator('[data-do=default]').click();
  assert.notEqual(await field('prompt').inputValue(),'One line, please');
  await field('prompt').fill('');
  await field('prompt').blur();
  assert.notEqual(await field('prompt').inputValue(),'','an empty prompt stands for the default');

  // Esc keeps the text that is still in the field and goes back to the chat.
  await field('prompt').fill('Last words');
  await page.keyboard.press('Escape');
  assert.equal(await settings.isVisible(),false);
  assert.ok(await app.locator('#input').evaluate(input => input === document.activeElement));
  await page.keyboard.press('Control+,');
  assert.equal(await field('prompt').inputValue(),'Last words');
  assert.equal(await pi.locator('[data-field=own]').inputValue(),'Only for this agent');
  await button('own').click();
  assert.equal(await pi.locator('[data-field=own]').isVisible(),false);

  await app.locator('.back').click();
  assert.equal(await settings.isVisible(),false,'the button in the sidebar leads back');
}

// The sidebar has the sections. Without it they are next to the page.
async function checkSidebar({page,app}) {
  const tree = page.locator('#list'),back = app.locator('.back'),sections = app.locator('#sections button');
  const inside = app.locator('#settings .settings-body>nav'),title = app.locator('.settings-page h2');
  const seen = async () => [await tree.isVisible(),await back.isVisible(),await inside.isVisible()];
  const scroll = await tree.evaluate(box => {
    box.scrollTop = 40;
    return box.scrollTop;
  });
  assert.deepEqual(await seen(),[true,false,false]);
  // The Settings row of the sidebar opens the settings with the mouse and the keys, and stays at the edge while the list scrolls.
  const foot = page.locator('#foot').getByRole('button',{name:'Settings'});
  assert.ok(await page.locator('#foot').evaluate(box => Math.abs(box.getBoundingClientRect().bottom - box.closest('nav').getBoundingClientRect().bottom) < 1));
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/settings-row.png'});
  await foot.click();
  assert.deepEqual([...await seen(),await foot.isVisible()],[false,true,false,false]);
  await page.keyboard.press('Escape');
  await foot.focus();
  await page.keyboard.press('Enter');
  assert.deepEqual(await seen(),[false,true,false]);
  await page.keyboard.press('Escape');
  assert.deepEqual(await seen(),[true,false,false]);
  await page.keyboard.press('Control+,');
  assert.deepEqual(await seen(),[false,true,false]);
  assert.equal(await app.locator('.circus-brand').isVisible(),false);
  await sections.filter({hasText:'Questions'}).click();
  assert.equal(await title.innerText(),'Questions');
  assert.equal(await app.locator('#sections [aria-current]').innerText(),'Questions');

  await page.keyboard.press('Control+Alt+B');
  assert.deepEqual(await seen(),[false,false,true]);
  await inside.getByRole('button',{name:'Work summaries'}).click();
  assert.equal(await title.innerText(),'Work summaries');
  await page.keyboard.press('Control+Alt+B');
  assert.deepEqual(await seen(),[false,true,false]);

  // A group folds as a project does, and a section that opens from elsewhere unfolds its group.
  const group = name => app.locator('#sections .group button',{hasText:name}),section = sections.filter({hasText:'Work summaries'});
  await group('Chat').click();
  assert.deepEqual([await group('Chat').getAttribute('aria-expanded'),await section.isVisible()],['false',false]);
  await page.keyboard.press('ArrowRight');
  assert.equal(await section.isVisible(),true);
  // The keyboard reaches every group and section.
  // Work summaries, Tools, MCP servers, History, Memory, Limits, Extensions, Clowns, the group Sidebar, Questions.
  for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  assert.equal(await title.innerText(),'Questions');
  await sections.last().focus();
  await page.keyboard.press('Escape');
  assert.deepEqual(await seen(),[true,false,false]);
  assert.equal(await tree.evaluate(box => box.scrollTop),scroll,'the tree moved');
}

// The settings take the place of all chats of a split, not only of the one in use.
async function checkSplit({page,app}) {
  const row = name => page.locator('#tree .row.topic').filter({has:page.getByText(name,{exact:true})}).locator('.name');
  const frames = page.locator('iframe:visible'),strips = page.locator('.chat-strip:visible');
  const names = await page.locator('#tree .row.topic:has(.harness):not(#clowns *) .name').allTextContents();
  await row(names[2]).click();
  await page.locator('.chat-tab.current',{hasText:names[2]}).waitFor();
  const from = await row(names[1]).boundingBox(),area = await page.locator('.panes').boundingBox();
  await page.mouse.move(from.x + 20,from.y + 8);
  await page.mouse.down();
  await page.mouse.move(from.x + 28,from.y + 12);
  await page.mouse.move(area.x + area.width * .95,area.y + area.height / 2,{steps:4});
  await page.mouse.up();
  await strips.nth(1).waitFor();
  const places = () => frames.evaluateAll(all => all.map(frame => frame.getBoundingClientRect().toJSON()));
  await frames.nth(1).waitFor();
  const before = await places();
  await page.keyboard.press('Control+,');
  await app.locator('#settings').waitFor();
  assert.equal(await strips.count(),0);
  const [place,...others] = await places();
  assert.equal(others.length,0,'a chat is next to the settings');
  assert.ok(Math.abs(place.width - area.width) < 2,'the settings do not fill the workspace');
  await page.keyboard.press('Escape');
  assert.deepEqual(await places(),before);
  assert.equal(await strips.count(),2);
}

async function checkNarrow({page,app}) {
  await app.locator('#sidebarToggle').click();
  await app.locator('#foot button[title^="Settings"]').click();
  await app.locator('#settings').waitFor();
  assert.equal(await app.locator('#projects').first().isVisible(),false,'the sidebar covers the settings');
  const page_ = app.locator('.settings-page');
  assert.ok(await page_.evaluate(box => box.scrollWidth <= box.clientWidth),'the settings are wider than the window');
  await app.locator('#settings .page-back').click();
  assert.equal(await app.locator('#settings').isVisible(),false);
}

// Plays the app and an agent with two finished works. The host has written a line only for the first one.
function playAgent() {
  const content = text => [{type:'text',text}];
  const work = (n, line) => [
    {sessionUpdate:'user_message',messageId:'u'+n,content:content('Question '+n)},
    {sessionUpdate:'tool_call_update',toolCallId:'c'+n,title:'ls',kind:'execute',status:'completed',...(line && {_meta:{'app.circus/workLine':line}})},
    {sessionUpdate:'agent_message',messageId:'a'+n,content:content('Answer '+n)}
  ];
  const send = message => fromApp({type:'agents',message});
  const line = (direction, message) => send({op:'line',agent:'pi',session:'s1',line:{time:new Date().toISOString(),agent:'pi',direction,message}});
  const update = update => line('from_agent',{method:'session/update',params:{sessionId:'s1',update}});
  let settings = {instructions:'',summaries:{enabled:true,prompt:null,part_size:10,agents:{pi:{model:'small',effort:'low',prompt:null}}}};
  const ready = () => send({op:'ready',agents:[{id:'pi',name:'Pi',options:[]}],folders:['~'],settings,defaultPrompt:'Name the work'});
  window.nameWork = text => update({sessionUpdate:'tool_call_update',toolCallId:'c2',_meta:{'app.circus/workLine':text}});
  const call = (toolCallId, fields) => update({sessionUpdate:'tool_call_update',toolCallId,...fields});
  window.workLong = () => {
    update({sessionUpdate:'user_message',messageId:'u3',content:content('Question 3')});
    update({sessionUpdate:'state_update',state:'running'});
    for (const id of ['p1','p2','p3','p4']) call(id,{title:'ls',kind:'execute',status:'completed',content:[{type:'content',content:{type:'text',text:id}}]});
  };
  window.namePart = (line, first, last) => call(first,{_meta:{'app.circus/workPart':{line,last}}});
  window.savedSettings = [];
  // The instructions for all projects, the newest first.
  window.instructions = [];
  function keepInstructions({path,body}) {
    if (path === '/instructions') return {instructions:[]};
    if (path === '/instructions/change') instructions.unshift({version:instructions.length + 1,time:new Date().toISOString(),what:'changed',by:null,text:body.text,before:instructions[0]?.text ?? ''});
    return {steps:instructions};
  }
  window.playApp = message => {
    if (message.op === 'join') ready();
    if (message.op === 'page') send({op:'done',id:message.id,result:{updates:[],before:null}});
    if (message.op === 'history') send({op:'history',agent:'pi',session:'s1',lines:[]});
    if (message.op === 'list' && message.request.path.startsWith('/instructions')) {
      const isChange = message.request.path.endsWith('change'),answer = (status, body) => send({op:'done',id:message.id,result:{status,body}});
      if (isChange && window.delaySave) window.refuseSave = () => answer(500,{error:'Disk full'});
      else answer(200,keepInstructions(message.request));
    }
    if (message.op === 'change_settings') {
      savedSettings.push(settings = message.settings);
      ready();
      send({op:'done',id:message.id});
    }
    if (message.op !== 'send') return;
    const {id,method} = message.message;
    line('to_agent',message.message);
    if (method === 'session/resume') {
      [...work(1,'Looked around'),...work(2),{sessionUpdate:'replay_complete'}].forEach(update);
    }
    line('from_agent',{id,result:method === 'session/new' ? {sessionId:'empty'} : {}});
  };
  const {webview} = chrome,{postMessage} = webview;
  webview.postMessage = message => {
    postMessage(message);
    if (message.type === 'agents') setTimeout(playApp,0,message.message);
  };
  playApp({op:'join'});
  const [frame] = document.querySelectorAll('iframe');
  runner.openStored(frame.contentWindow,{title:'Two works',real:{session:'s1'},state:{harness:'pi',folder:'~'}});
}
async function checkRealChat(browser) {
  const page = await openPage(browser),app = appOf(page);
  await openNative(page,{agents:true});
  await page.evaluate(playAgent);
  await app.locator('#chat').getByText('Answer 2').waitFor();
  const lines = () => app.locator('#chat .work-summary').allInnerTexts();
  assert.deepEqual(await lines(),['Looked around']);
  await openView(app,'History');
  const blocks = app.locator('#activity .work-block');
  const isOpen = n => blocks.nth(n).evaluate(block => block.open);
  assert.deepEqual([await isOpen(0),await isOpen(1)],[false,true]);

  // The line comes long after the work, while the user reads its steps.
  await app.locator('#activity').evaluate(column => {column.follow = false;});
  await page.evaluate(() => nameWork('Looked again'));
  await app.locator('#chat').getByText('Looked again').waitFor();
  assert.equal(await isOpen(1),true,'the steps folded before the reader');

  const summarize = async on => {
    await page.keyboard.press('Control+,');
    // The sidebar with the sections can be in the page around this one.
    await app.locator('#settings [data-section=summaries]').dispatchEvent('click');
    await app.locator('#settings').getByRole('radio',{name:on ? 'With a summary' : 'Without a summary'}).check();
    await page.keyboard.press('Escape');
  };
  await summarize(false);
  assert.deepEqual(await lines(),[]);
  await summarize(true);
  assert.deepEqual(await lines(),['Looked around','Looked again']);
  // The page shows a change before it sends it.
  await page.waitForFunction(() => savedSettings.length >= 2);
  assert.deepEqual(await page.evaluate(() => savedSettings.map(({summaries}) => summaries.enabled)),[false,true]);
  await checkParts(page,app,summarize);
  await checkInstructions(page,app);
  await page.close();
}
async function checkInstructions(page, app) {
  await page.keyboard.press('Control+,');
  await app.locator('#sections button',{hasText:'Instructions'}).click();
  const form = app.locator('.settings-page form'),field = form.locator('textarea'),save = form.locator('.mainbtn');
  await form.locator('textarea:not([readonly])').waitFor();
  assert.equal(await field.inputValue(),'');
  assert.ok(await save.isDisabled());
  const rules = '# Checks\nRun the tests.\n';
  await field.fill(rules);
  await page.evaluate(() => {window.delaySave = true});
  await save.click();
  await page.waitForFunction(() => !!window.refuseSave);
  assert.ok(await save.isDisabled());
  assert.equal(await field.isEditable(),false);
  await page.evaluate(() => {window.delaySave = false; refuseSave()});
  await form.getByText('The instructions were not saved: Disk full').waitFor();
  assert.equal(await field.inputValue(),rules);
  await save.press('Enter');
  await page.waitForFunction(text => instructions[0]?.text === text,rules);
  await form.locator('.mainbtn:disabled').waitFor();
  await page.setViewportSize({width:420,height:800});
  await field.fill('Discard this');
  await form.getByText('Cancel').click();
  assert.equal(await field.inputValue(),rules);
  assert.ok(await form.evaluate(box => box.scrollWidth <= box.clientWidth));
  await field.fill('');
  await save.click();
  await page.waitForFunction(() => instructions[0].text === '');
  assert.equal(await page.evaluate(() => savedSettings.at(-1).summaries.part_size),20);
}
// A setting that changes something in sight shows all its results, and a press on one of them chooses it.
async function checkExamples({page,app}) {
  const EXAMPLES = {'Work summaries':5,Tools:2,Limits:2,Extensions:7,Questions:5,Notifications:1,Archive:2,Projects:2,Helpers:2,Themes:3,Terminals:2,'Voice messages':2,'Spoken messages':2,Tips:2};
  await openFromRow({page,app});
  for (const [name,count] of Object.entries(EXAMPLES)) {
    const section = app.locator('#sections button').filter({hasText:new RegExp(`^\\s*${name}\\s*$`)});
    await section.click();
    const shown = app.locator('.settings-page .example');
    assert.equal(await shown.count(),count,name);
    const sizes = await shown.evaluateAll(boxes => boxes.map(box =>
      ({height:box.offsetHeight,wide:box.scrollWidth > box.clientWidth + 1})));
    assert.ok(sizes.every(({height,wide}) => height > 20 && !wide),`${name}: ${JSON.stringify(sizes)}`);
    if (process.env.SHOTS) for (const width of [1280,420]) {
      await page.setViewportSize({width,height:1000});
      await page.waitForTimeout(150);
      await page.screenshot({path:`${process.env.SHOTS}/examples-${name.replaceAll(' ','-').toLowerCase()}-${width}.png`});
    }
    await page.setViewportSize({width:1280,height:800});
  }
  // The arrow keys go from one example to the next, and the choice applies at once.
  await app.locator('#sections button',{hasText:'Archive'}).click();
  const [keep,remove] = ['Keep closed chats','Delete them at once'].map(name => app.getByRole('radio',{name}));
  await keep.focus();
  await page.keyboard.press('ArrowRight');
  assert.deepEqual([await keep.isChecked(),await remove.isChecked()],[false,true]);
  await app.locator('.example-choice').first().click({position:{x:40,y:40}});
  assert.equal(await keep.isChecked(),true);
  await app.locator('#sections button',{hasText:'Work summaries'}).click();
  await page.keyboard.press('Escape');
}

// Long work gets a line for each part while the agent works.
// The field over the sections finds a field of a page that did not show yet, and a press leads to it.
async function checkFind({page,app}) {
  await openFromRow({page,app});
  const field = page.locator('.finder input[type=text]'),rows = app.locator('#sections [data-section]:not([data-hit])');
  const title = app.locator('.settings-page h2').first(),marked = app.locator('.settings-page .settings-found');
  await page.keyboard.press('Control+f');
  await page.keyboard.type('terminals font');
  assert.deepEqual((await rows.allInnerTexts()).map(text => text.trim()),['Terminals']);
  await page.keyboard.press('Enter');
  assert.equal(await title.innerText(),'Terminals');
  assert.match(await marked.innerText(),/^Font/);
  await field.fill('codex login');
  await app.locator('#sections [data-hit]').first().click();
  assert.equal(await title.innerText(),'Codex');
  await field.fill('nothing has this');
  assert.match(await app.locator('#sections').innerText(),/Nothing found/);
  await field.press('Escape');
  assert.equal(await field.inputValue(),'');
  assert.ok(await rows.count() > 10);
  await app.locator('#settings').focus();
  await page.keyboard.press('Escape');
}

async function checkParts(page, app, summarize) {
  await page.evaluate(() => workLong());
  const group = app.locator('#chat .work-group').last(),parts = group.locator('.work-part'),apart = group.locator(':scope > .work-list > .call');
  await app.locator('#chat').getByText('Question 3').waitFor();
  await apart.nth(3).waitFor();
  assert.equal(await parts.count(),0);

  await page.evaluate(() => namePart('Looked at two files','p1','p2'));
  await parts.first().waitFor();
  assert.deepEqual([await parts.first().evaluate(part => part.open),await apart.count()],[false,2]);
  await parts.first().locator('summary').first().click();
  assert.equal(await parts.first().locator('.call').first().isVisible(),true);

  // The reader looks at a step when its part gets the line.
  await apart.first().locator('summary').first().click();
  await page.evaluate(() => namePart('Looked at two more','p3','p4'));
  await parts.nth(1).waitFor();
  assert.deepEqual([await parts.nth(1).evaluate(part => part.open),await apart.count()],[true,0]);

  // The arrow opens the same part in History.
  await parts.first().locator('summary').first().hover();
  await parts.first().locator('.work-jump').click();
  const peer = app.locator('#activity .work-part').first();
  await peer.locator('.call').first().waitFor();
  assert.equal(await peer.evaluate(part => part.open && part.closest('.work-block').open),true);

  await summarize(false);
  assert.deepEqual([await parts.count(),await apart.count()],[0,4]);
  await summarize(true);
  assert.equal(await parts.count(),2);

  await page.keyboard.press('Control+,');
  const parts20 = app.getByRole('radio',{name:'Every 20 calls'});
  await app.locator('#settings .example-choice',{has:parts20}).click({position:{x:40,y:40}});
  await page.waitForFunction(() => savedSettings.at(-1).summaries.part_size === 20);
  assert.equal(await parts20.isChecked(),true);
  await page.keyboard.press('Escape');
}

async function checkShortcuts() {
  const profile = mkdtempSync(join(tmpdir(),'circus-shortcuts-'));
  let context;
  async function start() {
    if (context) await context.close();
    context = await chromium.launchPersistentContext(profile,{executablePath:process.env.CHROMIUM_PATH});
    return openSample(context);
  }
  try {
    await changeShortcuts(await start());
    await useShortcuts(await start());
  } finally {
    await context?.close();
    rmSync(profile,{recursive:true,force:true});
  }
}

async function changeShortcuts({page,app}) {
  await openFromRow({page,app});
  await app.locator('#sections button',{hasText:'Shortcuts'}).click();
  const row = id => app.locator('[data-shortcut="'+id+'"]');
  const edit = id => row(id).locator('button').first().click();
  const press = name => app.locator('[data-shortcut] form').getByRole('button',{name,exact:true}).click();
  const conflict = app.locator('[data-shortcut] [role=alert]');
  const ids = await app.locator('[data-shortcut]').evaluateAll(rows => rows.map(row => row.dataset.shortcut));
  assert.deepEqual(ids,require('../src/shortcuts.js').commands.map(({id}) => id));
  await edit('panel');
  await page.keyboard.press('Control+f');
  assert.match(await conflict.innerText(),/Find in This Chat/);
  await page.keyboard.press('Alt+F4');
  assert.match(await conflict.innerText(),/Windows/);
  await page.keyboard.press('Control+Enter');
  assert.match(await conflict.innerText(),/Send or steer/);
  for (const keys of ['Control+Alt+Tab','Control+ArrowLeft','Control+Shift+End','Control+Shift+F10']) {
    await page.keyboard.press(keys);
    assert.ok(await row('panel').locator('.mainbtn').isDisabled(),keys);
  }
  await page.keyboard.press('Control+Shift+j');
  await press('Apply');
  await edit('help');
  await page.keyboard.press('F7');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Escape');
  assert.match(await row('help').innerText(),/Not set/);
  await edit('help');
  await page.keyboard.press('F7');
  await press('Apply');
  await edit('comment');
  await row('comment').locator('input').click({modifiers:['Control']});
  assert.match(await conflict.innerText(),/Record a comment/);
  await row('comment').locator('input').click({modifiers:['Control','Shift']});
  await press('Apply');
  await edit('record');
  await press('Disable');
  // The standalone preview uses F8 and F9 to pause and step through a scene.
  for (const [id,keys] of [
    ['send','Control+Enter'],['newline','Control+Shift+Enter'],['find','Control+g'],['sidebar','Control+Alt+z'],['menu','F6'],
    ['recent','Control+Shift+r'],['zoomIn','Alt+z']
  ]) {
    await edit(id);
    await page.keyboard.press(keys);
    await press('Apply');
  }
}

async function useShortcuts({page,app}) {
  await app.locator('#projects').getByTitle(/^Open Backend( · |$)/).click();
  await app.locator('#chat .response').first().waitFor();
  assert.deepEqual(errors,[]);
  const draft = app.locator('#input'),toggle = app.locator('#sidebarToggle');
  await draft.pressSequentially('Keep this');
  await draft.press('Control+Alt+z');
  assert.equal(await draft.inputValue(),'Keep this');
  assert.equal(await toggle.getAttribute('aria-keyshortcuts'),'Control+Alt+Z');
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  await draft.press('Control+Alt+z');
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  // The sidebar forwards a key to the chat. An unused key reaches the window too.
  const sidebar = app.locator('#foot button[title^="Settings"]'),recent = app.locator('.pop.show input');
  await sidebar.dispatchEvent('keydown',{key:'r',code:'KeyR',ctrlKey:true});
  assert.equal(await recent.count(),0,'the window must not keep the old Open Recent shortcut');
  await sidebar.press('Control+Shift+r');
  await recent.waitFor();
  await page.keyboard.press('Escape');
  // The window can have focus outside the sidebar and the chat.
  const body = page.locator('body');
  await body.dispatchEvent('keydown',{key:'R',code:'KeyR',ctrlKey:true,shiftKey:true});
  await recent.waitFor();
  await page.keyboard.press('Escape');
  await body.dispatchEvent('keydown',{key:'z',code:'KeyZ',altKey:true});
  assert.equal(await app.locator('#zoomPanel output').innerText(),'110%');
  await draft.press('Control+0');
  assert.equal(await app.locator('#zoomPanel output').innerText(),'100%');
  await draft.press('Escape');
  await app.locator('#zoomPanel').waitFor({state:'hidden'});
  await draft.fill('');
  await page.keyboard.press('F7');
  const help = app.locator('#toolZoomText');
  await help.waitFor();
  assert.match(await help.innerText(),/Ctrl\+Shift\+J: Toggle Side Panel/);
  assert.match(await help.innerText(),/Ctrl\+Shift\+Click: Write a comment/);
  assert.doesNotMatch(await help.innerText(),/Ctrl\+Click: Record/);
  await page.keyboard.press('Escape');
  await help.waitFor({state:'hidden'});
  const panel = app.locator('#actToggle');
  await page.keyboard.press('Control+j');
  assert.match(await panel.getAttribute('title'),/Open.*Ctrl\+Shift\+J/);
  await app.locator('#input').dispatchEvent('keydown',{key:'О',code:'KeyJ',ctrlKey:true,shiftKey:true});
  await app.locator('#actToggle[title^="Close"]').waitFor({state:'attached'});
  await page.keyboard.press('Control+Shift+j');
  assert.match(await panel.getAttribute('title'),/Open/);
  await page.keyboard.press('Control+Shift+p');
  const command = app.locator('.pop.show .pop-row',{hasText:'Toggle Side Panel'});
  assert.match(await command.innerText(),/Ctrl\+Shift\+J/);
  await page.keyboard.press('Escape');
  const words = app.locator('#chat .response p').first();
  await words.click({button:'right',position:{x:10,y:10}});
  assert.match(await app.locator('.chat-text-menu.show').innerText(),/Ctrl\+G/);
  await page.keyboard.press('Escape');
  await words.evaluate(() => getSelection().removeAllRanges());
  await words.click({modifiers:['Control','Shift'],position:{x:10,y:10}});
  await app.locator('.feedback-popup textarea:focus').waitFor();
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:680,height:800});
  const input = app.locator('#input'),rich = app.locator('.ProseMirror');
  await input.fill('First line');
  assert.match(await app.locator('#send').getAttribute('title'),/Ctrl\+Enter/);
  await input.press('Control+Shift+Enter');
  await rich.pressSequentially('Second line');
  await rich.press('Enter');
  assert.match(await input.inputValue(),/First line[\s\S]*Second line/);
  await rich.press('Control+Enter');
  await app.locator('#chat .bubble',{hasText:'Second line'}).waitFor();
  await page.keyboard.press('Control+,');
  await app.locator('#settings .settings-body>nav button',{hasText:'Shortcuts'}).click();
  const panelRow = app.locator('[data-shortcut=panel]');
  await panelRow.locator('button').first().click();
  await panelRow.getByRole('button',{name:'Reset',exact:true}).click();
  assert.match(await panelRow.innerText(),/Ctrl\+J/);

  // The main menu belongs to a standalone chat, not to the window with the sidebar.
  await page.setViewportSize({width:600,height:800});
  await page.goto('about:blank');
  await page.goto(pathToFileURL('prototype.html').href+'#history');
  const menu = app.locator('#menuBtn');
  await menu.waitFor();
  assert.equal(await menu.getAttribute('title'),'Main menu (F6)');
  await app.locator('#input').press('F6');
  await app.locator('#menuBtn[aria-expanded=true]').waitFor();
  await page.close();
}

(async () => {
  await checkShortcuts();
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const wide = await openSample(browser);
    await checkExamples(wide);
    await checkFind(await openSample(browser));
    await openFromRow(wide);
    await checkSettings(wide);
    await checkSidebar(wide);
    await checkSplit(wide);
    await wide.page.close();
    const narrow = await openSample(browser,600);
    await checkNarrow(narrow);
    await narrow.page.close();
    await checkRealChat(browser);
    assert.deepEqual(errors,[]);
    console.log('The settings take the place of the sidebar and the chats, and the switch shows and hides the lines about the work.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
