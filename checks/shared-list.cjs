// Two apps on one computer with the real Circus Core: they show the same projects, chats and drafts, and do nothing two times.
const assert = require('node:assert/strict');
const path = require('node:path');
const {writeFileSync} = require('node:fs');
const {chromium} = require('./lib/browser.cjs');
const playScenarios = require('./lib/scenarios.cjs');
const {projectRow,chooseIn} = require('./lib/projects.cjs');

const LIMIT_MS = 15000;
const rowsIn = page => page.evaluate(() => [...frames.keys()].find(frame => frame.projects).projects.rows()
  .map(({kind,parent,fields:{name,archived,harness,clown}}) => ({kind,name,inside:!!parent,archived:!!archived,harness,isClown:!!clown})));
// Circus Core has a clown from the start, which is a chat with Pi too.
const isPiChat = ({kind,harness,isClown}) => kind === 'chat' && harness === 'pi' && !isClown;
const projects = page => page.locator('#projects');
/** Waits until the value of read() is the wanted one. */
async function becomes(read, wanted, what) {
  const end = Date.now() + LIMIT_MS;
  for (;;) {
    const value = await read();
    try {return assert.deepEqual(value,wanted,what)}
    catch (error) {if (Date.now() > end) throw error}
    await new Promise(done => setTimeout(done,100));
  }
}
const isSame = async (one, other) => {
  const end = Date.now() + LIMIT_MS;
  for (;;) {
    const [here,there] = [await rowsIn(one.page),await rowsIn(other.page)];
    if (JSON.stringify(here) === JSON.stringify(there)) return here;
    if (Date.now() > end) assert.deepEqual(there,here);
    await new Promise(done => setTimeout(done,100));
  }
};
const select = (window, name) => projects(window.page).locator('.topic .primary',{hasText:name}).first().click();
const typed = window => window.app.locator('#input').inputValue();
const rowOf = (window, name) => projects(window.page).locator('.row.topic .primary').filter({has:window.page.locator('.name').getByText(name,{exact:true})});
async function addProject(window, name) {
  const tree = projects(window.page);
  await tree.getByRole('button',{name:'New project',exact:true}).click();
  await tree.locator('#new-name').fill(name);
  await tree.locator('#new-name').press('Enter');
  await projectRow(tree,name).waitFor();
}
async function rename(window, row, name) {
  await row.press('F2');
  await window.page.keyboard.press('Control+a');
  await window.page.keyboard.type(name);
  await window.page.keyboard.press('Enter');
}
async function remove(window, name) {
  const tree = projects(window.page);
  await chooseIn(projectRow(tree,name),'Delete');
  await tree.locator('.confirm').getByRole('button',{name:'Delete'}).click();
}
const namesOf = rows => rows.map(({name,inside,archived}) => (inside ? '  ' : '') + name + (archived ? ' (archived)' : ''));
const stateOf = async (one, other) => namesOf(await isSame(one,other));
/** Starts a chat, and gives it a name of the user. */
async function startChat({chat,model,page,app}, name) {
  model.answer(name,'About ' + name);
  await chat.open();
  await chat.send(name);
  await chat.answered('About ' + name);
  const row = projects(page).locator('.row.topic.current .primary');
  await rename({page,app},row,name);
  await rowOf({page},name).waitFor();
}

const question = words => `\`\`\`question\n${words}\n- Red\n- Blue\n\`\`\``;

// An extension asks its own local server for a sign of life, and the browser of the checks refuses that.
const LOCAL = /^http:\/\/localhost:\d+\//;
const isProbe = message => LOCAL.test(message.location().url) || LOCAL.test(message.text().match(/^Access to fetch at '([^']+)'/)?.[1]);

async function getAnotherSession(circus, isFirst) {
  const {chat,model,folder} = circus;
  writeFileSync(path.join(folder,'plan.md'),'# Plan\n\n**Mugs** cost 12 euros.\n');
  model.answer('Show the plan',`![Plan](${path.join(folder,'plan.md')})`);
  if (!isFirst) await chat.open();
  await chat.send('Show the plan');
  const plan = ({app}) => app.locator('#chat .reply-embed[data-path$="plan.md"]'),count = window => plan(window).locator('.review-count').innerText();
  await plan(circus).locator('strong').waitFor();
  // The page of the first chat of a window also holds the sidebar, so it takes another way.
  const other = await circus.openApp();
  await select(other,'Show the plan');
  await plan(other).locator('strong').waitFor();
  await plan(circus).locator('strong').dblclick({position:{x:8,y:8}});
  const popup = circus.app.locator('.feedback-popup:visible');
  await popup.locator('[data-act=comment]').click();
  await popup.locator('textarea').fill('Which price?');
  await popup.locator('textarea').press('Enter');
  await becomes(() => count(other),'1','the comment');
  await other.app.locator('#input').fill('A draft');
  await becomes(() => typed(circus),'A draft','the draft');

  // An agent without a way back to before the first message begins a new session when this message changes.
  const change = await other.page.evaluate(async folder => {
    const agents = runner.agents.on(),{id,fields} = [...frames.keys()].find(frame => frame.projects).projects.rows().find(({fields}) => fields.session);
    const {sessionId:session} = await agents.request('pi','session/new',{cwd:folder,mcpServers:[]});
    const identity = JSON.stringify(['',fields.harness,session]);
    const answer = await agents.list({method:'POST',path:'/list/changes',body:{id:crypto.randomUUID(),window:'check',name:'Again',changes:[{op:'set',id,identity,fields:{session}}]}});
    return {session,answer};
  },folder);
  assert.equal(change.answer.status,200,JSON.stringify(change));
  const sessionIn = ({page}) => page.evaluate(() => [...frames.keys()].find(frame => frame.projects).projects.rows().find(({fields}) => fields.session).fields.session);
  for (const window of [circus,other]) await becomes(() => sessionIn(window),change.session,'the new session');
  await circus.page.waitForTimeout(4000);
  const kept = await circus.page.evaluate(async () => (await runner.agents.on().list({method:'GET',path:'/list?after=0'})).body.parts.map(({key,value}) => [key.split('/')[0],value?.text ?? value?.note ?? !!value]).sort());
  assert.deepEqual(kept.map(([kind]) => kind),['comment','draft'],JSON.stringify(kept));
  assert.ok(kept.every(([,value]) => value),'a part is empty: ' + JSON.stringify(kept));
  for (const window of [circus,other]) {
    assert.equal(await typed(window),'A draft');
    assert.equal(await window.app.locator('.annotations:visible').count(),1,'the comment is gone');
  }
  const rows = await isSame(circus,other);
  // The page that held the first chat still holds the sidebar.
  await circus.page.evaluate(() => {runner.keep()});
  await circus.reload();
  await select(circus,'Show the plan');
  await becomes(() => typed(circus),'A draft','the draft after a reload');
  assert.deepEqual(await isSame(circus,other),rows);
}

/** Ends the first app as a crash does, and starts it with `profile`: what its disk had at that time. */
async function startAgain(circus, profile) {
  await circus.page.context().close();
  return circus.openApp(profile);
}
/** Changes the stored window in a profile. */
function changeWindow(profile, change) {
  const [entry] = profile.origins.flatMap(({localStorage:kept}) => kept).filter(({name}) => name.startsWith('circus.window')),state = JSON.parse(entry.value);
  change(state);
  entry.value = JSON.stringify(state);
  return profile;
}
const nextStart = async (circus, window) => {
  const profile = await window.storage();
  await window.close();
  return circus.openApp(profile);
};
const listOf = ({page}) => page.evaluate(async () => (await runner.agents.on().list({method:'GET',path:'/list?after=0'})).body);
/** Ends when Core has the chat too, so that a hard end after it loses only what the window kept. */
const askMugs = async ({chat,model,page}) => {
  model.answer('How many mugs?','There are twelve mugs.');
  await chat.send('How many mugs?');
  await chat.answered('There are twelve mugs.');
  await becomes(async () => (await listOf({page})).rows.some(({fields}) => fields.session && fields.name === 'How many mugs?'),true,'the row in Core');
};
const chatNames = async window => (await rowsIn(window.page)).filter(isPiChat).map(({name,archived}) => name + (archived ? ' (archived)' : ''));
// Without the reminder of `circus work` after an answer.
const answersIn = app => app.locator('#chat .reply').filter({hasNotText:'You stopped, and Circus'});
const hasMugs = ({app}) => app.locator('#chat .reply',{hasText:'There are twelve mugs.'}).waitFor();
const newChat = window => projects(window.page).getByRole('button',{name:'New chat',exact:true}).first();

const scenarios = {
  // The disk has the window from before the first message, and the list in Core has the chat with the same ID.
  async 'the first chat is there after a hard end'(circus) {
    const old = await circus.storage();
    await askMugs(circus);
    const [name] = await chatNames(circus);
    let next = await startAgain(circus,old);
    await becomes(() => chatNames(next),[name],'the chat after the hard end');
    await rowOf(next,name).waitFor();
    await select(next,name);
    await hasMugs(next);
    next = await nextStart(circus,next);
    await rowOf(next,name).waitFor();
    await hasMugs(next);
    assert.deepEqual(await chatNames(next),[name],'the chat after one more start');
  },

  // Such a start happened before, so the copy of the list is new and only the window is old.
  async 'a first chat that is missing already comes back'(circus) {
    const old = await circus.storage();
    await askMugs(circus);
    const [name] = await chatNames(circus),profile = await circus.storage(),windowOf = ({origins}) => origins[0].localStorage.find(({name}) => name.startsWith('circus.window')).value;
    changeWindow(profile,state => Object.assign(state,{session:undefined},JSON.parse(windowOf(old))));
    const next = await startAgain(circus,profile);
    await becomes(() => chatNames(next),[name],'the missing chat');
    await rowOf(next,name).waitFor();
    await select(next,name);
    await hasMugs(next);
  },

  async 'a second new chat is there after a hard end too'(circus) {
    await startChat(circus,'Plates');
    await newChat(circus).click();
    await becomes(() => typed(circus),'','the new chat');
    const old = await circus.storage();
    await askMugs(circus);
    const names = (await chatNames(circus)).sort(),name = names.find(name => name !== 'Plates');
    const next = await startAgain(circus,old);
    await becomes(async () => (await chatNames(next)).sort(),names,'both chats');
    await rowOf(next,name).waitFor();
    await select(next,name);
    await hasMugs(next);
  },

  async 'a draft in the empty chat stays after a hard end'(circus) {
    const old = await circus.storage();
    await askMugs(circus);
    const [name] = await chatNames(circus);
    changeWindow(old,state => {state.draft = {text:'And the plates',start:14,end:14,attached:[],refs:[]}});
    const next = await startAgain(circus,old);
    await rowOf(next,name).waitFor();
    assert.equal(await typed(next),'And the plates');
    assert.deepEqual(await chatNames(next),[name]);
    await select(next,name);
    await hasMugs(next);
    await next.page.waitForTimeout(1500);
    const drafts = (await listOf(next)).parts.filter(({key,value}) => key === 'draft' && value).map(({value}) => value.text);
    assert.deepEqual(drafts,['And the plates'],'the draft is there once');
  },

  async 'a new chat stays empty beside the others'(circus) {
    const old = await circus.storage();
    await askMugs(circus);
    const [name] = await chatNames(circus);
    let empty;
    changeWindow(old,({projects:tree}) => {
      const main = tree.root.children.find(({main}) => main);
      empty = tree.selected = main.id = crypto.randomUUID();
      delete tree.groups;
    });
    let next = await startAgain(circus,old);
    for (const start of ['first','second']) {
      if (start === 'second') next = await nextStart(circus,next);
      await rowOf(next,name).waitFor();
      assert.equal(await next.app.locator('#chat .reply').count(),0,'the new chat is not empty');
      assert.equal(await next.page.evaluate(() => [...frames.keys()].find(frame => frame.offsetParent).topic.id),empty);
      assert.deepEqual(await chatNames(next),[name]);
    }
  },

  async 'an archived or deleted chat does not come back after a hard end'(circus) {
    const old = await circus.storage();
    await askMugs(circus);
    const [name] = await chatNames(circus);
    await chooseIn(rowOf(circus,name),'Archive');
    // The window asks when it does not know yet that the agent of this new chat rests.
    const confirm = projects(circus.page).locator('.confirm').getByRole('button',{name:'Stop and archive'});
    await confirm.or(rowOf(circus,'New chat')).first().waitFor();
    if (await confirm.isVisible()) await confirm.click();
    await becomes(() => chatNames(circus),[name + ' (archived)'],'the archive');
    await becomes(async () => (await listOf(circus)).rows.some(({fields}) => fields.session && fields.archived),true,'the archive in Core');
    let next = await startAgain(circus,structuredClone(old));
    await becomes(() => chatNames(next),[name + ' (archived)'],'the archived chat');
    assert.equal(await next.app.locator('#chat .reply').count(),0,'the archived chat is on the screen');
    // A chat of the archive can be deleted for good.
    const {id} = await next.page.evaluate(() => [...frames.keys()].find(frame => frame.projects).projects.rows().find(({fields}) => fields.session && fields.archived));
    await next.page.evaluate(id => runner.agents.on().list({method:'POST',path:'/list/changes',body:{id:crypto.randomUUID(),window:'check',name:'Delete',changes:[{op:'remove',id}]}}),id);
    await becomes(() => chatNames(next),[],'the end of the chat');
    await next.close();
    next = await circus.openApp(old);
    await next.page.waitForTimeout(2500);
    assert.deepEqual(await chatNames(next),[],'the deleted chat is there again');
    circus.model.answer('And bowls?','There are six bowls.');
    await next.app.locator('#input').fill('And bowls?');
    await next.app.locator('#input').press('Enter');
    await next.app.locator('#chat .reply',{hasText:'There are six bowls.'}).waitFor();
    await next.page.waitForTimeout(2500);
    assert.equal((await chatNames(next)).length,1,'the next chat got lost');
  },

  async 'chats and drafts of one app come to the other'(circus) {
    const {chat,model,app,page} = circus;
    model.answer('How many mugs?','There are twelve mugs.');
    await chat.open();
    await chat.send('How many mugs?');
    await chat.answered('There are twelve mugs.');
    const other = await circus.openApp();
    const rows = await isSame(circus,other);
    assert.equal(rows.filter(isPiChat).length,1,JSON.stringify(rows));
    const {name} = rows.find(isPiChat);
    await select(other,name);
    await other.app.locator('#chat .reply',{hasText:'There are twelve mugs.'}).waitFor();

    await app.locator('#input').fill('And the plates');
    await becomes(() => typed(other),'And the plates','the draft did not come');
    await other.app.locator('#input').fill('And the plates?');
    await becomes(() => typed(circus),'And the plates?','the draft did not come back');

    model.answer('And the plates?','I count nine plates.');
    await app.locator('#input').press('Enter');
    await chat.answered('I count nine plates.');
    await other.app.locator('#chat .reply',{hasText:'I count nine plates.'}).waitFor();
    await becomes(() => typed(other),'','the sent draft stays');
    await page.waitForTimeout(1500);
    assert.deepEqual([await typed(circus),await typed(other)],['','']);
    assert.equal(model.asked.filter(text => text.includes('And the plates?')).length,1,'the message went out two times');
  },

  async 'each action in the sidebar shows in the other app'(circus) {
    await startChat(circus,'Mugs');
    const other = await circus.openApp();
    await rowOf(other,'Mugs').waitFor();
    for (const [here,there,prefix] of [[circus,other,'A'],[other,circus,'B']]) {
      const [first,second] = [prefix + ' shop',prefix + ' garden'],tree = projects(here.page);
      await addProject(here,first);
      await addProject(here,second);
      await projectRow(projects(there.page),second).waitFor();
      await rowOf(here,'Mugs').dragTo(projectRow(tree,first));
      await becomes(async () => (await stateOf(here,there)).slice(-3).includes('  Mugs'),true,'the move');
      await rename(here,projectRow(tree,first),prefix + ' store');
      await projectRow(projects(there.page),prefix + ' store').waitFor();
      await rename(here,rowOf(here,'Mugs'),prefix + ' mugs');
      await rowOf(there,prefix + ' mugs').waitFor();
      await rename(here,rowOf(here,prefix + ' mugs'),'Mugs');
      await rowOf(there,'Mugs').waitFor();
      await remove(here,second);
      await projectRow(projects(there.page),second).waitFor({state:'detached'});
      await isSame(here,there);
    }
    await chooseIn(rowOf(circus,'Mugs'),'Archive');
    await becomes(async () => (await stateOf(circus,other)).includes('  Mugs (archived)'),true,'the archive');
  },

  async 'comments, their pictures and questions show in the other app'(circus) {
    const {chat,model,page} = circus;
    writeFileSync(path.join(circus.folder,'plan.md'),'# The plan\n\nEvery lamp gets a **price tag** today.\n');
    model.answer('Show the plan',['Here it is.','![Plan](plan.md)'].join('\n\n'));
    await chat.open();
    await chat.send('Show the plan');
    const plan = ({app}) => app.locator('#chat .reply-embed[data-path="plan.md"]'),count = window => plan(window).locator('.review-count').innerText();
    await plan(circus).locator('strong').waitFor();
    const other = await circus.openApp();
    await select(other,'Show the plan');
    await plan(other).locator('strong').waitFor();
    const comment = async (window, text) => {
      const popup = window.app.locator('.feedback-popup:visible');
      await popup.locator('[data-act=comment]').click();
      await popup.locator('textarea').fill(text);
      await popup.locator('textarea').press('Enter');
      await popup.waitFor({state:'hidden'});
    };
    await plan(circus).locator('strong').dblclick({position:{x:8,y:8}});
    await comment(circus,'Which price?');
    await becomes(() => count(other),'1','the comment');
    await plan(other).getByTitle('Draw on the view').click();
    const {x,y,width,height} = await plan(other).locator('p').first().boundingBox();
    await other.page.mouse.move(x + width * .2,y + height * .5);
    await other.page.mouse.down();
    await other.page.mouse.move(x + width * .6,y + height * .6,{steps:6});
    await other.page.mouse.up();
    await comment(other,'This one');
    await becomes(() => count(circus),'2','the drawing');
    // The drawing comes first, and about a second later its words come as a new comment in its place. A message that goes
    // between them has only the drawing, and the words stay in the other app for the next message.
    const comments = ({page}) => page.evaluate(() => [...frames.values()].flatMap(({session = {}, annotations = session.annotations}) => annotations ?? [])
      .map(({comment,anchor}) => ({comment,hasPicture:anchor?.shot?.url?.length > 1000})));
    await becomes(() => comments(circus),[{comment:'Which price?',hasPicture:false},{comment:'This one',hasPicture:true}],'the words and the picture');

    // The message takes the comments with it in both apps.
    model.answer('Look at these','I looked.\n\n' + question('Which color?'));
    await chat.send('Look at these');
    await chat.answered('I looked.');
    for (const words of ['Which price?','This one']) assert.ok(model.asked.at(-1).includes(words),'the model did not get: ' + words);
    await becomes(() => other.app.locator('.annotations:visible').count(),0,'the sent comments');
    await page.waitForTimeout(1500);
    assert.equal(await circus.app.locator('.annotations:visible').count(),0);

    // An answer that is not sent yet, and the end of a question.
    const inbox = window => projects(window.page).getByRole('button',{name:/^Inbox/}),red = ({app}) => app.locator('#chat').locator('.ask-row',{hasText:'Red'});
    for (const window of [circus,other]) await inbox(window).filter({hasText:'1'}).waitFor();
    await red(circus).click();
    await becomes(() => red(other).getAttribute('aria-checked'),'true','the answer');
    await inbox(other).click();
    const close = projects(other.page).getByRole('button',{name:/^Close. The question/}).first();
    await close.locator('xpath=ancestor::*[contains(@class,"row")][1]').hover();
    await close.click();
    await inbox(circus).waitFor({state:'hidden'});
    await isSame(circus,other);
  },

  async 'the last word before a start stays, and a sent draft stays away'(circus) {
    await startChat(circus,'Mugs');
    const {app,chat,model} = circus;
    await app.locator('#input').fill('One');
    await circus.page.waitForTimeout(2500);
    await circus.reload('One two three');
    await becomes(() => typed(circus),'One two three','the draft');
    await circus.page.waitForTimeout(1500);
    assert.equal(await typed(circus),'One two three');
    model.answer('One two three','Counted.');
    await app.locator('#input').press('Enter');
    await app.locator('#chat .bubble',{hasText:'One two three'}).waitFor();
    await circus.reload();
    await chat.answered('Counted.');
    await circus.page.waitForTimeout(2500);
    assert.equal(await typed(circus),'');
  },

  async 'a chat that is silent in one app is silent in the other too'(circus) {
    await startChat(circus,'Mugs');
    const other = await circus.openApp();
    await isSame(circus,other);
    // As the menu of the chat does it. The menu itself needs a model that speaks, see speaker.test.mjs.
    const change = ({page}, value) => page.evaluate(value => {
      const list = [...frames.keys()].find(frame => frame.projects),{id} = list.projects.rows().find(({fields}) => fields.name === 'Mugs');
      list.contentWindow.eval('require')('extensions/stored').set('voice',JSON.stringify(['muted',id]),value);
    },value);
    const isSilent = ({page}) => page.evaluate(() => {
      const {id} = [...frames.keys()].find(frame => frame.projects).projects.rows().find(({fields}) => fields.name === 'Mugs');
      return localStorage.getItem(`circus.extension.voice/${JSON.stringify(['muted',id])}`) === 'true';
    });
    await change(circus,true);
    await becomes(() => isSilent(other),true,'the silence');
    await change(other,undefined);
    await becomes(() => isSilent(circus),false,'the end of the silence');
  },

  'comments and drafts stay when a chat gets another session':circus => getAnotherSession(circus,false),
  'comments and drafts stay when the first chat of a window gets another session':circus => getAnotherSession(circus,true),

  async 'two windows of one app show the same answer to a question'(circus) {
    const {chat,model} = circus;
    model.answer('Which color?',question('Which color?'));
    await chat.open();
    await chat.send('Which color?');
    const option = ({app}, text) => app.locator('#chat').locator('.ask-row',{hasText:text}),isOn = (window, text) => option(window,text).getAttribute('aria-checked');
    await option(circus,'Red').click();
    const other = await circus.openWindow();
    await select(other,'Which color?');
    await becomes(() => isOn(other,'Red'),'true','the answer');
    await option(circus,'Blue').click();
    await becomes(() => isOn(other,'Blue'),'true','the other answer');
    await option(other,'Red').click();
    await becomes(() => isOn(circus,'Red'),'true','the answer back');
  },

  async 'a result that the user read in one app is read in the other'(circus) {
    await startChat(circus,'Mugs');
    circus.model.answer('Count them',{run:['sleep 4; circus agents done']});
    const other = await circus.openApp();
    await select(other,'Mugs');
    await circus.chat.send('Count them');
    // Nobody looks at the chat when the agent finishes.
    for (const window of [circus,other]) await projects(window.page).getByRole('button',{name:'New chat',exact:true}).first().click();
    const unread = window => projects(window.page).locator('.row.topic.unread').count();
    for (const window of [circus,other]) await becomes(() => unread(window),1,'the result');
    await select(other,'Mugs');
    await becomes(() => unread(circus),0,'the read result');
    assert.equal(await unread(other),0);
  },

  async 'a second window of one app shows the same, also after both start again'(circus) {
    await startChat(circus,'Mugs');
    const other = await circus.openWindow();
    await rowOf(other,'Mugs').waitFor();
    await addProject(other,'Shop');
    await projectRow(projects(circus.page),'Shop').waitFor();
    await select(other,'Mugs');
    await becomes(() => answersIn(other.app).count(),1,'the chat');
    await other.app.locator('#input').fill('From the second window');
    await becomes(() => typed(circus),'From the second window','the draft');
    const names = await stateOf(circus,other);
    await Promise.all([circus.reload(),other.reload()]);
    assert.deepEqual(await stateOf(circus,other),names);
    await remove(circus,'Shop');
    await projectRow(projects(other.page),'Shop').waitFor({state:'detached'});
    await isSame(circus,other);
  },

  async 'an app that starts later has the draft of one that closed'(circus) {
    await startChat(circus,'Mugs');
    const other = await circus.openApp();
    await select(other,'Mugs');
    await becomes(() => answersIn(other.app).count(),1,'the chat');
    await other.app.locator('#input').fill('Two lines\nof a draft');
    await other.page.waitForTimeout(1500);
    const profile = await other.storage();
    await other.close();
    await becomes(() => typed(circus),'Two lines\nof a draft','the draft of the closed app');
    const next = await circus.openApp(profile);
    assert.equal((await isSame(circus,next)).filter(({name}) => name === 'Mugs').length,1,'the chat is there once');
    await select(next,'Mugs');
    await becomes(() => typed(next),'Two lines\nof a draft','the draft after the start');
  },

  async 'two apps with lists of their own get both, once'(circus) {
    await startChat(circus,'Mugs');
    // The profile from before the list was shared.
    const old = await circus.storage();
    for (const {localStorage:kept} of old.origins) for (const entry of kept) {
      if (!entry.name.startsWith('circus.window')) continue;
      const state = JSON.parse(entry.value),forget = item => {
        delete item.listed;
        item.children.forEach(forget);
      };
      delete state.projects.root.shared;
      forget(state.projects.root);
      state.projects.root.children.push({id:'n7',type:'group',name:'Old project',path:'/tmp',children:[],expanded:true});
      entry.value = JSON.stringify(state);
    }
    for (const origin of old.origins) origin.localStorage = origin.localStorage.filter(({name}) => !name.startsWith('circus.list/'));
    const other = await circus.openApp(old);
    await projectRow(projects(circus.page),'Old project').waitFor();
    const names = await stateOf(circus,other);
    assert.equal(names.filter(name => name.trim() === 'Mugs').length,1,names.join());
    await other.reload();
    assert.deepEqual(await stateOf(circus,other),names);
  },

  async 'a restart of the host shows each answer once, and nobody loses a change'(circus) {
    await startChat(circus,'Mugs');
    const other = await circus.openApp();
    await select(other,'Mugs');
    await becomes(() => answersIn(other.app).count(),1,'the chat');
    circus.killHost();
    await addProject(other,'Later');
    await projectRow(projects(circus.page),'Later').waitFor();
    circus.model.answer('And spoons?','There are thirty spoons.');
    await circus.chat.send('And spoons?');
    for (const {app} of [circus,other]) {
      await app.locator('#chat .reply',{hasText:'There are thirty spoons.'}).waitFor();
      assert.equal(await answersIn(app).count(),2);
    }
    await isSame(circus,other);
  },

  async 'the archive in one app stops the agent once, and the other app stops nothing'(circus) {
    await startChat(circus,'Mugs');
    const other = await circus.openApp();
    await rowOf(other,'Mugs').waitFor();
    const asked = await other.page.evaluate(() => messages.filter(({type}) => type === 'agents').length);
    await chooseIn(rowOf(circus,'Mugs'),'Archive');
    await becomes(async () => (await rowsIn(other.page)).some(({name,archived}) => name === 'Mugs' && archived),true,'the archive');
    await other.page.waitForTimeout(1500);
    const sent = await other.page.evaluate(from => messages.filter(({type}) => type === 'agents').slice(from).map(({message}) => message.message?.method ?? message.op),asked);
    assert.deepEqual(sent.filter(name => /close|end_shell|cancel/.test(name)),[]);
  }
};

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  await playScenarios(browser,scenarios,{name:'shared-list',isError:message => message.type() === 'error' && !isProbe(message)});
  await browser.close();
})().catch(error => {console.error(error);process.exitCode = 1;process.exit()});
