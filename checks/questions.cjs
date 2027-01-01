// The questions of all agents: in the chat, in the tab Resources and in the Inbox. One chat sleeps on another machine, so
// its questions come from the history, and an answer wakes its agent. The other things of the tab are in resources.cjs.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openView} = require('./lib/panel.cjs');
const {reloadNative} = require('./lib/native.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const uneven = require('./lib/gaps.cjs');
const {remember,lost} = require('./lib/kept.cjs');

const SHOP = '/home/ada/shop',SITE = '/srv/site',shots = process.env.SHOTS;
const PLAN = '# Payments\n\nThe ledger keeps each entry for ten years.\n\nThe webhook tells us about a payment in a second.\n';
const block = (...lines) => ['```question' + lines[0],...lines.slice(1),'```'].join('\n');
const PAY = 'Which way to pay?',PLANS = 'Which plans get it?',NAME = 'What do we call the third plan?',OLD = 'May I delete the old site?';
// Everything that an answer can show, also above a question.
const RICH = '<table><tr><th>Way</th><th>Sound</th></tr><tr><td>Ledger</td><td><audio src="tune.wav"></audio></td></tr></table>\n\n## Costs\n\n| Way | Cost |\n| --- | --- |\n| Webhook | `12` |\n\n```html live\n<p>A live page</p>\n```';
const at = time => `2026-12-27T${time}:00.000Z`;
const talks = {
  shop:[{from_user:true,text:'Plan the payments',time:at('09:00')},{from_user:false,time:at('09:10'),text:['There are **two** ways. The ledger is safer.',RICH,
    block('',PAY,'Context: plan.md','- Ledger | keeps each entry (recommended)','- Webhook | faster'),
    block('',PLANS,'- [ ] Start','- [ ] Team','- [ ] Pair'),
    block(' background',NAME,'For now: I write Team')].join('\n\n')}],
  site:[{from_user:true,text:'Move the site',time:at('10:00')},{from_user:false,time:at('10:20'),text:['The new site works. The old one costs money until it is gone. See [the log](log.md:3).',
    block(' background',OLD,'Urgent: the lease ends tonight','Context: notes.md','- Yes | nothing links to it','- No')].join('\n\n')}]
};

let failed;
(async () => {
  const photo = execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','testsrc=size=320x240','-frames:v','1','-f','image2pipe','-c:v','png','-']);
  const tune = execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=duration=1','-f','wav','-']);
  const disks = {'':createDisk(SHOP,{'plan.md':PLAN,'photo.png':photo,'tune.wav':tune}),
    far:createDisk(SITE,{'notes.md':'# Old site\n\nNobody opened it in a month.\n','log.md':'# Log\n\nThe last visit was in May.\n'})};
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1500,height:950},reducedMotion:'reduce'}),errors = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror',error => errors.push(error.stack));
  const app = appOf(page),find = selector => app.locator(selector);
  const shot = async name => {if (shots) await page.screenshot({path:`${shots}/questions-${name}.png`})};
  // The same view in the dark theme and in a narrow window.
  async function looks(name) {
    if (!shots) return;
    await shot(name);
    const paint = theme => Promise.all([page,app].map(place => place.locator('html').first().evaluate((root,theme) => {root.dataset.theme = theme},theme)));
    await paint('ink');
    await shot(name + '-dark');
    await paint('paper');
    await page.setViewportSize({width:620,height:950});
    await shot(name + '-narrow');
    await page.setViewportSize({width:1500,height:950});
  }
  // Nothing disappears in a narrow window, as in checks/narrow.cjs. The window is high, so the chat does not scroll below its field.
  async function keepsAll(selector) {
    const body = find('body'),problems = [];
    await page.mouse.move(1498,948);
    assert.ok(await remember(body,selector),selector + ' shows something');
    for (const width of [1000,800,680,560,480,420,380,340]) {
      await page.setViewportSize({width,height:2000});
      await page.waitForTimeout(150);
      problems.push(...(await lost(body)).map(text => `${text} at ${width}`));
    }
    await page.setViewportSize({width:1500,height:950});
    await page.waitForTimeout(150);
    assert.deepEqual(problems,[]);
  }
  failed = async () => {
    await shot('failed');
    console.error(errors.join('\n'));
  };
  const lastOf = session => page.evaluate(session => talks[session].at(-1),session);
  const answered = (session, words) => page.waitForFunction(([session,words]) => talks[session].at(-1).from_user && talks[session].at(-1).text.includes(words),[session,words]);

  await openWithDisks(page,{disks,talks});
  await openChat(page,{title:'Old site',session:'site',folder:SITE,machine:'far'});
  await find('#chat .reply').first().waitFor();
  await openChat(page,{title:'Payments',session:'shop',folder:SHOP});
  await find('#chat .reply',{hasText:'The ledger is safer'}).first().waitFor();
  await page.evaluate(() => {
    const {captureSession} = window;
    window.captureSession = () => JSON.parse(JSON.stringify(captureSession(),(_,value) => value?.name === 'Old site' ? {...value,awake:false} : value));
  });
  await page.waitForTimeout(600);
  await reloadNative(page);

  // The agents know how to ask, and the button counts the groups of all chats.
  const inbox = page.locator('#projects .head-count[title^=Inbox]');
  await inbox.filter({hasText:'3'}).waitFor();
  assert.equal(await inbox.getAttribute('title'),'Inbox: 1 urgent, 1 waits for you, 1 when you have time');
  assert.equal(await inbox.getAttribute('data-tone'),'urgent');
  assert.equal(await inbox.evaluate(button => Math.round(button.getBoundingClientRect().left - button.parentElement.querySelector('.circus-brand').getBoundingClientRect().right)),0,'the plates stand 4px apart');
  // Both chats need the user, also the one that sleeps.
  const needy = async (...names) => {
    const cards = page.locator('#projects #tree .row.s-needs'),wanted = names.map(name => name + ' Needs you').join();
    const read = async () => (await cards.allTextContents()).map(words => words.replace(/\s+/g,' ').replace(/ ?Needs you/,' Needs you').trim()).join();
    for (let left = 50; await read() !== wanted && left; left--) await page.waitForTimeout(100);
    assert.equal(await read(),wanted);
  };
  await needy('Old site','Payments');
  await page.locator('#projects .row.s-needs').first().click({button:'right'});
  assert.match(await page.locator('.sidebar-menu.show').getByRole('menuitem',{name:/^Hide/}).textContent(),/Waits for you/,'a chat with a question stays in sight');
  await page.keyboard.press('Escape');
  assert.match(JSON.stringify(await page.evaluate(() => brought)),/```question background/);
  const resumed = () => page.evaluate(() => messages.filter(({type,message}) => type === 'agents' && message.message?.method === 'session/resume').map(({message}) => message.message.params.sessionId));
  const resumes = session => page.waitForFunction(session => messages.some(({message}) =>
    message?.message?.method === 'session/resume' && message.message.params.sessionId === session),session);
  await resumes('shop');
  assert.deepEqual(await resumed(),['shop'],'the agent on the other machine sleeps');

  // The questions stand in the text of the agent. One button sends those that belong together, and a background one has
  // its own. When all have an answer, each button sends all.
  const chat = find('#chat'),ask = (place, words) => place.locator('.ask',{hasText:words});
  await ask(chat,PAY).waitFor();
  assert.equal(await chat.locator('.ask').count(),3);
  assert.match(await ask(chat,NAME).innerText(),/Until you answer:\s*I write Team/);
  const both = chat.getByRole('button',{name:'Send 2 answers'}),all = chat.getByRole('button',{name:'Send all 3 answers'});
  assert.ok(await both.isDisabled());
  await ask(chat,PAY).getByRole('radio',{name:/Ledger/}).click();
  await chat.locator('button[title="1 question without answer"]').waitFor();
  assert.ok(await both.isDisabled(),'the answers go only together');
  await ask(chat,PLANS).getByRole('checkbox',{name:/Start/}).click();
  await ask(chat,PLANS).getByRole('checkbox',{name:/Pair/}).click();
  assert.ok(await both.isEnabled());
  assert.deepEqual((await find('body').evaluate(uneven)).problems,[]);
  await looks('chat');
  await ask(chat,NAME).locator('.answer-input').fill('Trio');
  await all.nth(1).waitFor();
  assert.equal(await all.count(),2);
  assert.equal(await both.count(),0);
  await looks('chat-all');
  // Not needed ends with the field above it, and Send with the card.
  const form = ask(chat,NAME),rightOf = async place => {const {x,width} = await place.boundingBox();return Math.round(x + width)};
  assert.equal(await rightOf(form.getByRole('button',{name:'Not needed'})),await rightOf(form.locator('.answer-field')));
  assert.equal(await rightOf(all.last()),await rightOf(form));
  // The field of an answer grows and shrinks with its words.
  const field = ask(chat,NAME).locator('.answer-input'),heightOf = async () => (await field.boundingBox()).height,oneLine = await heightOf();
  await field.fill('Trio\nor Team\nor Pair');
  assert.ok(await heightOf() > oneLine * 2,'the field did not grow with its lines');
  await field.fill('');
  assert.equal(await heightOf(),oneLine);
  await both.waitFor();
  assert.equal(await all.count(),0);
  await keepsAll('#chat');

  // The row over the message field opens to the open questions, and a press on one goes to it.
  const row = find('.ask-call'),head = row.locator('summary'),listed = row.locator('.ask-found');
  assert.match(await row.innerText(),/3 open/);
  await find('#chat').evaluate(chat => {chat.scrollTop = 0});
  await head.click();
  assert.deepEqual((await listed.allInnerTexts()).map(words => words.replace(/\s+/g,' ').trim()),[`${PAY} Not sent`,`${PLANS} Not sent`,NAME]);
  assert.deepEqual((await find('body').evaluate(uneven)).problems,[]);
  await looks('row-open');
  await listed.filter({hasText:NAME}).locator('.view-row').click();
  await ask(chat,NAME).click({trial:true});
  // The cross takes a question away without an answer. The agent hears nothing, and Answer in the chat brings it back.
  const sent = await page.evaluate(() => messages.length),bringBack = () => chat.getByRole('button',{name:'Answer',exact:true}).click();
  const countOf = number => row.filter({hasText:`${number} open`}).waitFor();
  await listed.filter({hasText:NAME}).getByRole('button',{name:/^Close/}).click();
  await countOf(2);
  assert.equal(await ask(chat,NAME).count(),0);
  // The keys are at the cross that took its place.
  assert.ok(await listed.last().locator('.ask-close').evaluate(cross => cross.matches(':focus')));
  await bringBack();
  await countOf(3);
  await ask(chat,NAME).getByRole('button',{name:/^Close/}).click();
  await countOf(2);
  await bringBack();
  await countOf(3);
  assert.ok(!(await page.evaluate(from => messages.slice(from).some(({message}) => message?.message?.method === 'session/prompt'),sent)),'the agent hears nothing');
  await head.click();
  await openView(app,'Resources');
  const tab = find('#docExtension-questions'),list = tab.locator('.ask-list'),cardOf = name => list.locator('.fold-card.carrier',{has:page.locator(`summary:has-text("${name}")`)});
  const found = words => cardOf('Questions').locator('.ask-found',{hasText:words});
  assert.match(await cardOf('Questions').innerText(),/^Questions\s*3\s*Which way to pay\?\s*Not sent\s*Which plans get it\?\s*Not sent\s*What do we call the third plan\?\s*Open$/);
  assert.deepEqual((await find('body').evaluate(uneven)).problems,[]);
  await looks('resources');
  await keepsAll('#docExtension-questions');
  await found(PAY).getByRole('button').click();
  await ask(chat,PAY).click({trial:true});

  // The Inbox is a list in the sidebar, and the urgent question is the first. The chat stays, and no other one opens.
  await inbox.click();
  const rows = page.locator('#sections [data-section]'),sections = page.locator('#sections'),marked = page.locator('#sections .row.current .name');
  const names = async () => (await rows.allInnerTexts()).map(words => words.split('\n')[0]);
  await page.locator('#sections :focus').waitFor();
  assert.deepEqual(await names(),[OLD,PAY,NAME]);
  assert.match(await rows.first().innerText(),/Old site · the lease ends tonight/);
  assert.equal(await marked.count(),0);
  assert.ok(await ask(chat,PAY).isVisible());
  assert.deepEqual(await resumed(),['shop']);
  await shot('inbox');

  // A row opens the chat that asked, as a press on the chat does, and the list stays.
  const inUse = async () => (await page.locator('.chat-tab.current [role=tab]').textContent()).trim(),files = find('#docFiles .file-tree');
  const go = async words => {
    await rows.filter({hasText:words}).click();
    await ask(chat,words).last().waitFor();
  };
  await go(OLD);
  await resumes('site');
  assert.deepEqual(await resumed(),['shop','site'],'the chat that asks opens');
  assert.equal(await inUse(),'Old site');
  assert.equal(await marked.textContent(),OLD);
  assert.deepEqual(await names(),[OLD,PAY,NAME]);
  await find('.dockwrap :focus').waitFor();
  await openView(app,'Files');
  await files.locator('.tree-row').getByText('log.md',{exact:true}).last().waitFor({state:'attached'});
  await shot('inbox-chat');
  await go(PAY);
  assert.equal(await inUse(),'Payments');
  assert.equal(await marked.textContent(),PAY);
  assert.ok(await list.isVisible(),'the panel is as the user left it in this chat');
  // Esc in the chat belongs to the chat.
  await find('#input').press('Escape');
  assert.equal(await rows.count(),3);
  // The keys: from this row over the name of its group to the urgent one.
  await rows.filter({hasText:PAY}).focus();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await ask(chat,OLD).waitFor();
  assert.equal(await marked.textContent(),OLD);

  // The way back leads to the list of the chats, and the user stays in this chat.
  const chosen = page.locator('#projects #tree .row.current .name'),back = page.locator('#projects .back');
  await back.click();
  await sections.waitFor({state:'hidden'});
  await page.locator('#projects #tree .row.current :focus').waitFor();
  assert.equal(await chosen.textContent(),'Old site');
  assert.ok(await ask(chat,OLD).isVisible());
  await inbox.click();
  await page.keyboard.press('Escape');
  await sections.waitFor({state:'hidden'});
  assert.equal(await inUse(),'Old site');
  // Another chat from the tree takes the mark away.
  await page.locator('#projects #tree .row.topic',{hasText:'Payments'}).locator('.primary').click();
  await ask(chat,PAY).waitFor();
  await inbox.click();
  assert.equal(await marked.count(),0);
  // The settings lie over the list and go away again.
  await find('body').evaluate(() => window.demo.openSettings('extensions'));
  await rows.filter({hasText:OLD}).waitFor({state:'detached'});
  // The field of the sidebar searches the settings there, and not the Inbox.
  assert.equal(await page.locator('#projects .finder input[type=text]').getAttribute('placeholder'),'Search settings…');
  await back.click();
  await rows.filter({hasText:OLD}).waitFor();
  assert.deepEqual(await names(),[OLD,PAY,NAME]);
  // Over a narrow window the sidebar goes away with the choice, as after the choice of a chat.
  const sidebar = page.locator('#projects'),toggle = page.locator('#sidebarToggle');
  await page.setViewportSize({width:700,height:950});
  await sidebar.waitFor({state:'hidden'});
  await toggle.click();
  await shot('inbox-narrow');
  await go(OLD);
  await sidebar.waitFor({state:'hidden'});
  await toggle.click();
  assert.equal(await marked.textContent(),OLD);
  await page.setViewportSize({width:1500,height:950});
  await rows.first().waitFor();
  // The button of a row, by the keys. The row that takes its place has the focus.
  await rows.first().focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await rows.filter({hasText:OLD}).waitFor({state:'detached'});
  await page.locator('#sections :focus').waitFor();
  await page.locator('#projects #notice').getByRole('button',{name:'Undo'}).click();
  await rows.filter({hasText:OLD}).waitFor();
  // The field over the rows finds the question, its options and the name of the chat.
  const search = page.locator('#projects .finder input[type=text]');
  await page.keyboard.press('Control+Shift+f');
  await page.locator('#projects .finder input:focus').waitFor();
  assert.equal(await search.getAttribute('placeholder'),'Search the Inbox…');
  await search.fill('webhook');
  assert.deepEqual(await names(),[PAY]);
  await shot('inbox-search');
  await search.fill('old site');
  assert.deepEqual(await names(),[OLD]);
  await search.fill('e');
  const groupButtons = () => page.locator('#sections .row.group [data-button]').evaluateAll(all => all.map(({title}) => title));
  const whole = await groupButtons();
  await search.fill('third plan');
  assert.deepEqual([await names(),await groupButtons()],[[NAME],['Clear all 1. The questions stay in the chats']],'a group clears only what the field shows');
  assert.ok(whole.length);
  await search.fill('nowhere');
  await page.locator('#sections').getByText('Nothing found for “nowhere”.').waitFor();
  await page.keyboard.press('Escape');
  assert.deepEqual(await names(),[OLD,PAY,NAME]);

  // A comment alone is an answer. One on the message, one on the file of the question and one on a file of the message go together.
  const popup = find('.review-thread').filter({visible:true}),onText = find('.feedback-popup'),file = find('.ask-user-tab .review-page:not([hidden])').filter({visible:true});
  async function write(box, note, press) {
    await box.waitFor();
    if (!await box.locator('textarea').isVisible()) await box.locator('[data-act=comment]').click();
    await box.locator('textarea').fill(note);
    if (press) await box.getByRole('button',{name:press}).click();
    else await box.locator('textarea').press('Enter');
    await box.waitFor({state:'hidden'});
  }
  async function comment(place, words, note, press) {
    await place.getByText(words).first().click({clickCount:3});
    await write(place === chat ? onText : popup,note,press);
  }
  const annotated = (question, words) => ask(chat,question).last().locator('.annotations',{hasText:words}).waitFor();
  const goes = find('.ask-goes').filter({visible:true}),openFileOf = (question, name) => ask(chat,question).locator('.ask-link',{hasText:name}).click();
  await go(OLD);
  await openFileOf(OLD,'notes.md');
  assert.equal(await goes.innerText(),'Comments go with your next message');
  // An annotation goes into the field with the cursor, or the last one that had it. Without a choice this is the message field.
  const inMessage = find('.annotations:not(.ask *)').filter({visible:true}),inAnswer = ask(chat,OLD).locator('.annotations').filter({visible:true});
  const fieldOf = question => ask(chat,question).last().locator('.answer-input'),chosenField = find('.gets-comments');
  const react = async () => {
    await chat.getByText('The new site works.').first().click({clickCount:3});
    await onText.locator('[data-act="👍"]').click();
  };
  const tag = chat.locator('.quote-tag'),removeTag = async () => {
    await tag.click();
    await onText.getByRole('button',{name:'Remove'}).click();
    await tag.waitFor({state:'detached'});
  };
  await react();
  await inMessage.getByText('1 annotation').waitFor();
  assert.equal(await inAnswer.count(),0,'a reaction went into the answer');
  assert.ok(await chat.getByRole('button',{name:'Send answer'}).isDisabled(),'a reaction is an answer');
  assert.equal(await chosenField.count(),0);
  await removeTag();
  // The field of the answer stays chosen after a press on a text, and it shows this.
  await fieldOf(OLD).click();
  assert.equal(await goes.innerText(),`Comments go to your answer: ${OLD}`);
  await react();
  await annotated(OLD,'1 annotation');
  assert.equal(await inMessage.count(),0,'the reaction is in both places');
  await looks('chosen');
  assert.equal(await chosenField.evaluate(el => getComputedStyle(el,'::after').outlineWidth),'1px');
  // A comment stays in its place when the user goes to the message field.
  await find('#input').click();
  await chosenField.waitFor({state:'detached'});
  assert.equal(await goes.innerText(),'Comments go with your next message');
  await tag.click();
  await write(onText,'Good');
  await annotated(OLD,'1 annotation');
  assert.equal(await inMessage.count(),0,'an edit moved the comment');
  await removeTag();
  // The same in a file, for the message and for the answer.
  await comment(file,'Nobody opened it','Since when?');
  await inMessage.getByText('1 annotation').waitFor();
  await inMessage.locator('[data-click=toggle]').click();
  await inMessage.locator('.remove-note').click();
  await inMessage.waitFor({state:'detached'});
  await fieldOf(OLD).click();
  await comment(file,'Nobody opened it','Not even a robot?');
  await annotated(OLD,'1 annotation');
  await comment(chat,'The new site works.','On phones too?');
  await annotated(OLD,'2 annotations');
  await openView(app,'Resources');
  await cardOf('Files').getByRole('button',{name:/^log\.md/}).click();
  await comment(file,'The last visit was in May.','Of which year?');
  await annotated(OLD,'3 annotations');
  assert.equal(await inMessage.count(),0,'nothing goes with the message');
  assert.deepEqual((await find('body').evaluate(uneven)).problems,[]);
  await looks('comments');

  // A message that does not arrive keeps the answer.
  await page.evaluate(() => {window.fails = 'No connection'});
  await chat.getByRole('button',{name:'Send answer'}).click();
  const fault = chat.locator('.launch-error');
  await fault.waitFor();
  assert.match(await fault.innerText(),/No connection/);
  assert.match(await rows.first().innerText(),/Failed/);
  await shot('failed-answer');
  await page.evaluate(() => {window.fails = ''});
  await fault.getByRole('button',{name:'Try again'}).click();
  await answered('site',OLD);
  const {text:first} = await lastOf('site');
  for (const words of [`**${OLD}**`,'Not even a robot?','On phones too?','Of which year?','notes.md','log.md']) assert.ok(first.includes(words),`${words} is not in:\n${first}`);

  // The row goes, and the user is at the next one, in the other chat. The way back takes the place of the button while the list is open.
  await rows.filter({hasText:OLD}).waitFor({state:'detached'});
  assert.deepEqual(await names(),[PAY,NAME]);
  await marked.filter({hasText:PAY}).waitFor();
  assert.equal(await inUse(),'Payments');
  await inbox.filter({hasText:'2'}).waitFor({state:'attached'});
  assert.equal(await inbox.getAttribute('data-tone'),'calls');
  // The next one has what the user chose before, and the background question stays.
  assert.equal(await ask(chat,PAY).getByRole('radio',{name:/Ledger/}).getAttribute('aria-checked'),'true');
  await ask(chat,PAY).getByRole('radio',{name:/Webhook/}).click();
  await chat.getByRole('button',{name:'Send 2 answers'}).click();
  await answered('shop',PAY);
  await marked.filter({hasText:NAME}).waitFor();
  await back.click();
  // The background question still calls the user.
  await needy('Payments');
  await inbox.click();
  assert.equal((await lastOf('shop')).text,`**${PAY}** Webhook\n\n**${PLANS}** Start, Pair`);
  await go(NAME);
  await inbox.filter({hasText:/^1$/}).waitFor({state:'attached'});

  // "Not needed" goes to the agent. Another agent asks meanwhile, and only the answer leads there.
  await page.evaluate(([words]) => say('site',words,'far'),['Done.\n\n' + block('','Shall I tell the team?','Context: notes.md')]);
  await rows.filter({hasText:'Shall I tell the team?'}).waitFor();
  assert.equal(await marked.textContent(),NAME);
  await ask(chat,NAME).getByRole('button',{name:'Not needed'}).click();
  await chat.getByRole('button',{name:'Send answer'}).click();
  await answered('shop',NAME);
  await marked.filter({hasText:'Shall I tell the team?'}).waitFor();
  assert.equal(await inUse(),'Old site');
  assert.equal((await lastOf('shop')).text,`**${NAME}** Not needed`);

  // "Send now" sends only the comment, also from the chosen field, and the question stays open.
  await go('Shall I tell the team?');
  await openFileOf('Shall I tell the team?','notes.md');
  // The user came here from the answer before, so the cursor is in the field.
  assert.equal(await goes.innerText(),'Comments go to your answer: Shall I tell the team?');
  await comment(file,'Nobody opened it','Tell them this','Send now');
  await answered('site','Tell them this');
  assert.doesNotMatch((await lastOf('site')).text,/Shall I tell the team/);
  await ask(chat,'Shall I tell the team?').getByRole('button',{name:'Not needed'}).click();
  await chat.getByRole('button',{name:'Send answer'}).click();
  await answered('site','Not needed');
  // It was the last one: the Inbox closes, and its button is gone until an agent asks again.
  await sections.waitFor({state:'hidden'});
  await inbox.waitFor({state:'hidden'});
  assert.equal(await inbox.count(),1);
  assert.equal(await chosen.textContent(),'Old site');
  await shot('empty');

  await page.locator('#projects #tree .row.topic',{hasText:'Payments'}).locator('.primary').click();
  await find('#chat .reply',{hasText:'The ledger is safer'}).first().waitFor();
  // Another message does not close a question. An ordinary one does not need the user any more, but a background one does.
  await page.evaluate(words => say('shop',words),[block('','Now or later?'),block(' background','Which color?')].join('\n\n'));
  await inbox.filter({hasText:'2'}).waitFor();
  await needy('Payments');
  await shot('needs');
  await ask(chat,'Now or later?').locator('.answer-input').fill('Later');
  // The answer field draws the edge and the focus, so its text has no frame, no plate and no empty lines of its own.
  assert.deepEqual(await ask(chat,'Now or later?').locator('.answer-input').evaluate(field => {
    const {outlineStyle,boxShadow,backgroundColor} = getComputedStyle(field);
    return {outlineStyle,boxShadow,backgroundColor,isLow:field.offsetHeight < 40};
  }),{outlineStyle:'none',boxShadow:'none',backgroundColor:'rgba(0, 0, 0, 0)',isLow:true});
  await find('#input').fill('Something else');
  await find('#input').press('Enter');
  await inbox.and(page.locator('[title="Inbox: 2 when you have time"]')).waitFor();
  assert.equal(await inbox.getAttribute('data-tone'),'calls');
  await needy('Payments');
  await inbox.click();
  await rows.nth(1).filter({hasText:'Now or later?'}).waitFor();
  assert.equal(await rows.count(),2);
  await shot('inbox-passed');
  // The buttons of a row and of a group take the place of the word under the pointer.
  const press = async (row, name) => {
    await row.hover();
    await row.getByRole('button',{name}).click();
  };
  const cards = page.locator('#sections .row.section'),group = page.locator('#sections .row.group'),notice = page.locator('#projects #notice');
  const asked = await page.evaluate(() => messages.length);
  for (const row of [cards.first(),group]) {
    await row.hover();
    const gaps = await page.evaluate(uneven);
    assert.ok(gaps.measured);
    assert.deepEqual(gaps.problems,[]);
  }
  await shot('inbox-buttons');
  await press(cards.nth(1),/^Close/);
  await cards.nth(1).waitFor({state:'detached'});
  assert.match(await notice.innerText(),/Closed Now or later\?/);
  await notice.getByRole('button',{name:'Undo'}).click();
  await cards.nth(1).filter({hasText:'Now or later?'}).waitFor();
  // The keys reach the buttons too. After the last question the Inbox closes, and Undo stays.
  await group.locator('.primary').focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await sections.waitFor({state:'hidden'});
  await inbox.waitFor({state:'hidden'});
  assert.match(await notice.innerText(),/Cleared 2 from the Inbox/);
  assert.ok(!(await page.evaluate(from => messages.slice(from).some(({message}) => message?.message?.method === 'session/prompt'),asked)),'the agent hears nothing');
  await notice.getByRole('button',{name:'Undo'}).click();
  await inbox.filter({hasText:'2'}).waitFor();
  await inbox.click();
  await go('Now or later?');
  assert.equal(await ask(chat,'Which color?').count(),1);
  assert.equal(await ask(chat,'Now or later?').locator('.answer-input').inputValue(),'Later');
  await openView(app,'Resources');
  assert.match(await row.innerText(),/^\s*Questions\s*2 open\s*$/);
  assert.match(await cardOf('Questions').innerText(),/^Questions\s*5\s*Which color\?\s*Open\s*Now or later\?\s*Not sent[^]*Webhook[^]*$/);
  await ask(chat,'Now or later?').locator('.answer-input').fill('Later. ' + 'The release is close. '.repeat(20));
  await ask(chat,'Now or later?').locator('..').getByRole('button',{name:'Send answer'}).click();
  await answered('shop','**Now or later?** Later');
  // A long answer makes its row neither tall nor wider than its card.
  await found('Now or later?').getByText('Later. The release').waitFor();
  assert.equal(await found('Now or later?').evaluate(row => row.getBoundingClientRect().height),36);
  assert.equal(await list.evaluate(box => box.scrollWidth - box.clientWidth),0);
  await looks('long-answer');

  // Clear takes the answered ones off the list, and Undo brings them back. The open one stays, and so does the chat.
  await cardOf('Questions').getByRole('button',{name:/^Clear the answered/}).click();
  await found(PAY).waitFor({state:'detached'});
  assert.equal(await found('Which color?').count(),1);
  assert.ok(await chat.getByText(PAY).count());
  await looks('cleared');
  await cardOf('Questions').getByRole('button',{name:'Bring them back'}).click();
  await found(PAY).waitFor();
  await cardOf('Questions').getByRole('button',{name:/^Clear the answered/}).click();
  await head.filter({hasText:/^\s*Questions\s*1 open\s*$/}).waitFor();

  // The page of a new tab has it too, and the text of the user is there after a restart.
  await ask(chat,'Which color?').locator('.answer-input').fill('Coral');
  await openView(app,'Resources');
  await page.waitForTimeout(600);
  await reloadNative(page);
  await ask(chat,'Which color?').waitFor();
  assert.equal(await ask(chat,'Which color?').locator('.answer-input').inputValue(),'Coral');

  // A comment on a picture from before a restart still has its picture, also when the chat sends it.
  await page.evaluate(words => say('shop',words),block(' background','Is this the logo?','Context: photo.png'));
  await inbox.click();
  await go('Is this the logo?');
  await openFileOf('Is this the logo?','photo.png');
  await file.locator('img').first().click();
  await popup.locator('[data-act=comment]').click();
  await popup.locator('textarea').fill('Move it');
  // Esc closes the comment, and the tab stays.
  await page.keyboard.press('Escape');
  await popup.waitFor({state:'hidden'});
  assert.ok(await file.isVisible());
  await fieldOf('Is this the logo?').click();
  await file.locator('img').first().click();
  await write(popup,'Move it up');
  await annotated('Is this the logo?','1 annotation');
  await shot('picture');
  await page.waitForTimeout(600);
  await reloadNative(page);
  await ask(chat,'Is this the logo?').locator('.annotations',{hasText:'1 annotation'}).waitFor();
  await ask(chat,'Is this the logo?').locator('..').getByRole('button',{name:'Send answer'}).click();
  await answered('shop','Move it up');
  const kinds = await page.evaluate(() => messages.findLast(({type,message}) => type === 'agents' && message.message?.method === 'session/prompt').message.message.params.prompt.map(({type,data}) => type + (data?.length > 1000 ? ' with data' : '')));
  assert.ok(kinds.includes('image with data'),'the picture goes with the comment: ' + kinds);

  // The same question again takes the comments on its new message.
  const again = block(' background','Which one stays?');
  await page.evaluate(words => say('shop',words),'The red one is gone.\n\n' + again);
  await ask(chat,'Which one stays?').waitFor();
  await page.evaluate(words => say('shop',words),'The blue one is gone too.\n\n' + again);
  await fieldOf('Which one stays?').click();
  await comment(chat,'The blue one is gone too.','And the green one?');
  await annotated('Which one stays?','1 annotation');
  await looks('message');

  // Ctrl+Enter sends what the user chose or wrote in the chat, also when a press on a text took the focus away.
  const asks = async (...questions) => {
    await page.evaluate(words => say('shop',words),'Go on.\n\n' + questions.map(question => block('',question,'- Red','- Blue')).join('\n\n'));
    await ask(chat,questions[0]).waitFor();
  };
  const choose = (question, name) => ask(chat,question).getByRole('radio',{name}).click();
  await asks('Which door?');
  await choose('Which door?','Blue');
  await page.keyboard.press('Control+Enter');
  await answered('shop','**Which door?** Blue');
  await asks('Which roof?');
  await ask(chat,'Which roof?').locator('.answer-input').fill('Green');
  await page.keyboard.press('Control+Enter');
  await answered('shop','**Which roof?** Green');
  await asks('Which wall?');
  await choose('Which wall?','Red');
  await chat.getByText('Go on.').last().click();
  await page.evaluate(() => {window.fails = 'No connection'});
  await page.keyboard.press('Control+Enter');
  await chat.locator('.launch-error').waitFor();
  await page.evaluate(() => {window.fails = ''});
  await page.keyboard.press('Control+Enter');
  await answered('shop','**Which wall?** Red');
  // In the message field it sends the message.
  await asks('Which gate?');
  await choose('Which gate?','Red');
  await find('#input').fill('Wait a day');
  await page.keyboard.press('Control+Enter');
  await answered('shop','Wait a day');
  assert.doesNotMatch((await lastOf('shop')).text,/gate/);
  // The answers of a group go only together. While one is missing, the key goes to its question.
  const last = () => lastOf('shop').then(({from_user:isUser}) => isUser);
  await asks('Which lock?','Which key?');
  await choose('Which key?','Blue');
  await page.keyboard.press('Control+Enter');
  await ask(chat,'Which lock?').locator('[role=radio]:focus').waitFor();
  assert.equal(await last(),false);
  await page.keyboard.press('0');
  await page.keyboard.press('Control+Enter');
  await answered('shop','**Which lock?** Not needed\n\n**Which key?** Blue');

  // The agent dismisses a question. It leaves the Inbox and the row above the field, and the chat shows why. The user can
  // still answer it, with what they began.
  const SHED = 'Do we need the shed?',open = row.locator('summary small'),before = await open.innerText();
  const dismiss = reason => page.evaluate(reason => addEntry('shop','question-dismissal',{question:`m${talks.shop.findLastIndex(({text}) => text.includes('the shed'))}#0`,reason}),reason);
  await page.evaluate(words => say('shop',words),block(' background',SHED,'For now: I leave it out'));
  await ask(chat,SHED).locator('.answer-input').fill('Perhaps');
  await open.filter({hasNotText:before}).waitFor();
  const heard = await page.evaluate(() => messages.length);
  await dismiss('The user sold it');
  const gone = chat.locator('.md').filter({hasText:/^\s*Closed by the agent: The user sold it\s*$/});
  await gone.waitFor();
  await gone.scrollIntoViewIfNeeded();
  await looks('dismissed');
  await open.filter({hasText:before}).waitFor();
  assert.equal(await ask(chat,SHED).locator('.answer-input').count(),0);
  assert.ok(!(await page.evaluate(from => messages.slice(from).some(({message}) => message?.message?.method === 'session/prompt'),heard)),'the agent hears nothing');
  await gone.locator('..').getByRole('button',{name:'Answer'}).click();
  assert.equal(await ask(chat,SHED).locator('.answer-input').inputValue(),'Perhaps');
  await page.waitForTimeout(1500);
  assert.equal(await ask(chat,SHED).locator('.answer-input').inputValue(),'Perhaps','it stays open');
  await dismiss();
  await open.filter({hasText:before}).waitFor();

  // Off: the open question is a text in the chat, and nothing else is left. The list goes too.
  await inbox.click();
  await find('body').evaluate(() => window.demo.openSettings('extensions'));
  await find('[data-extension=questions]').uncheck();
  await inbox.waitFor({state:'detached'});
  await find('body').evaluate(() => window.demo.pages.close());
  assert.ok(await chat.locator('.reply pre',{hasText:'Which color?'}).count());
  for (const rest of ['.ask','.ask-call','#docExtension-questions']) assert.equal(await find(rest).count(),0,rest + ' stays');
  assert.ok(await chosen.isVisible());
  await shot('off');
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The questions of all agents wait in one Inbox, and each answer reaches its chat.');
})().catch(async error => {
  console.error(error);
  await failed?.();
  process.exit(1);
});
