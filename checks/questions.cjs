// The questions of all agents: in the chat, in the tab Questions and in the Inbox. One chat sleeps on another machine, so
// its questions come from the history, and an answer wakes its agent.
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
  const inbox = page.locator('#projects .head-count');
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

  // The questions stand in the text of the agent. One button sends those that belong together.
  const chat = find('#chat'),ask = (place, words) => place.locator('.ask',{hasText:words});
  await ask(chat,PAY).waitFor();
  assert.equal(await chat.locator('.ask').count(),3);
  assert.match(await ask(chat,NAME).innerText(),/Until you answer:\s*I write Team/);
  const both = chat.getByRole('button',{name:'Send 2 answers'});
  assert.ok(await both.isDisabled());
  await ask(chat,PAY).getByRole('radio',{name:/Ledger/}).click();
  await chat.locator('button[title="1 question without answer"]').waitFor();
  assert.ok(await both.isDisabled(),'the answers go only together');
  await ask(chat,PLANS).getByRole('checkbox',{name:/Start/}).click();
  await ask(chat,PLANS).getByRole('checkbox',{name:/Pair/}).click();
  assert.ok(await both.isEnabled());
  assert.deepEqual((await find('body').evaluate(uneven)).problems,[]);
  await looks('chat');
  await keepsAll('#chat');

  // The row over the message field opens the tab with the same answers.
  const tab = find('#docExtension-questions'),row = find('.ask-call');
  assert.match(await row.innerText(),/3 open/);
  await row.click();
  await ask(tab,NAME).waitFor();
  await looks('tab');
  await keepsAll('#docExtension-questions');
  await ask(chat,PAY).getByRole('button',{name:'Open in Questions'}).click();
  await ask(tab,PAY).locator('[role=radio][aria-checked=true]',{hasText:'Ledger'}).waitFor();
  await tab.getByRole('button',{name:'All',exact:true}).click();
  const list = tab.locator('.ask-list'),card = words => list.locator('.fold-card:not(.carrier)',{hasText:words});
  assert.match(await list.innerText(),/Not answered\s*3[^]*Ledger · not sent[^]*Start, Pair · not sent[^]*for now: I write Team/);
  assert.equal(await list.locator('.mainbtn').count(),0,'a folded question has no button');
  // A question unfolds in its place, and its own button sends it.
  await card(PLANS).locator('summary').click();
  assert.equal(await card(PLANS).locator('.mainbtn').textContent(),'Send 2 answers');
  await card(PLANS).locator('[role=checkbox][aria-checked=true]',{hasText:'Pair'}).waitFor();
  assert.deepEqual((await find('body').evaluate(uneven)).problems,[]);
  await looks('all');

  // The Inbox: the urgent one is first, with the message of the agent and the file of its machine.
  await inbox.click();
  const view = find('.ask-inbox'),rows = page.locator('#sections [data-section]'),context = view.locator('.ask-context');
  await ask(view,OLD).waitFor();
  assert.deepEqual((await rows.allInnerTexts()).map(words => words.split('\n')[0]),[OLD,PAY,NAME]);
  assert.match(await rows.first().innerText(),/Old site · the lease ends tonight/);
  await context.getByText('The new site works.').waitFor();
  await shot('inbox');

  // The question stands in the chat that asked it, with the side panel of that chat. The user stays in theirs.
  const chosen = page.locator('#projects #tree .row.current .name'),tree = find('#docFiles .file-tree'),fileNamed = name => tree.locator('.tree-row').getByText(name,{exact:true});
  await resumes('site');
  assert.deepEqual(await resumed(),['shop','site'],'the chat that asks opens');
  await openView(app,'Files');
  await fileNamed('log.md').waitFor({state:'attached'});
  assert.equal(await fileNamed('plan.md').count(),0,'not the files of the chat below');
  await shot('files-of-the-agent');
  await rows.filter({hasText:PAY}).click();
  await ask(view,PAY).waitFor();
  await openView(app,'Files');
  await fileNamed('plan.md').waitFor({state:'attached'});
  await openView(app,'Questions');
  await find('.ask-inbox').focus();
  await rows.first().click();
  await ask(view,OLD).waitFor();
  await fileNamed('log.md').waitFor({state:'attached'});
  await find('.ask-inbox:focus').waitFor();
  assert.ok(await find('#panelHeader').isVisible(),'the panel is as the user left it');
  await page.keyboard.press('Escape');
  await view.waitFor({state:'hidden'});
  await ask(chat,PAY).waitFor();
  assert.equal(await chosen.textContent(),'Payments','the way back leads to the chat of the user');
  assert.equal(await page.locator('.chat-tab.current').getAttribute('data-chat'),await page.locator('#projects #tree .row.current').first().getAttribute('data-id'));
  await find('.dockwrap :focus').waitFor();
  await inbox.click();
  await ask(view,OLD).waitFor();
  // The keys of the list go on in the list when the next question is in another chat.
  await rows.first().focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await ask(view,PAY).waitFor();
  await page.locator('#sections :focus').waitFor();
  await page.locator('#projects #notice').getByRole('button',{name:'Undo'}).click();
  await rows.filter({hasText:OLD}).click();
  await ask(view,OLD).waitFor();
  // The field over the rows finds the question, its options and the name of the chat.
  const search = page.locator('#projects .finder input[type=text]'),names = async () => (await rows.allInnerTexts()).map(words => words.split('\n')[0]);
  await page.keyboard.press('Control+f');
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
  await context.getByRole('button',{name:'notes.md'}).click();
  await context.getByText('Nobody opened it in a month.').waitFor();
  assert.deepEqual((await find('body').evaluate(uneven)).problems,[]);

  // A comment alone is an answer. One on the message and one on the file go together.
  const popup = context.locator('.review-thread');
  async function writeIn(note, box = popup) {
    await box.waitFor();
    if (!await box.locator('textarea').isVisible()) await box.locator('[data-act=comment]').click();
    await box.locator('textarea').fill(note);
  }
  async function comment(words, note, press = 'Add to answer', place = context) {
    const box = place.locator('.review-thread');
    await place.locator('.review-page:not([hidden])').getByText(words).first().click({clickCount:3});
    await writeIn(note,box);
    await box.getByRole('button',{name:press}).click();
    await box.waitFor({state:'hidden'});
  }
  await comment('Nobody opened it','Not even a robot?');
  await context.getByRole('button',{name:'Message'}).click();
  await comment('The new site works.','On phones too?');
  await view.locator('.annotations',{hasText:'2 annotations'}).waitFor();

  // The side panel stays beside the Inbox. A file that the message names opens there, and its comments go to the answer.
  const panel = find('#panelHeader'),named = find('.ask-user-tab .file-view:not(.window-page *)').filter({visible:true}),boxOf = item => item.boundingBox();
  await page.keyboard.press('Control+j');
  await panel.waitFor({state:'hidden'});
  const wide = await boxOf(view);
  await view.getByRole('button',{name:'Open side panel'}).click();
  await panel.waitFor();
  const beside = await boxOf(view),shown = await boxOf(panel);
  assert.equal(beside.x,wide.x);
  assert.ok(beside.x + beside.width <= shown.x && shown.x + shown.width <= wide.x + wide.width + 1,'the panel stands beside the page');
  await context.getByRole('link',{name:'the log'}).click();
  await named.getByText('The last visit was in May.').waitFor();
  assert.ok(await context.locator('.response',{hasText:'The new site works.'}).isVisible(),'the message stays');
  await comment('The last visit was in May.','Of which year?','Add to answer',named);
  await view.locator('.annotations',{hasText:'3 annotations'}).waitFor();
  assert.deepEqual((await find('body').evaluate(uneven)).problems,[]);
  await looks('beside');
  // Esc goes from the panel to the page first.
  await named.locator('.review-page:not([hidden])').focus();
  await page.keyboard.press('Escape');
  await find('.ask-inbox:focus').waitFor();
  assert.ok(await panel.isVisible());
  // In a narrow window one of them takes the place of the other.
  await page.setViewportSize({width:640,height:950});
  await view.waitFor({state:'hidden'});
  await page.keyboard.press('Control+j');
  await view.waitFor();
  assert.ok(await panel.isHidden());
  await context.getByRole('link',{name:'the log'}).click();
  await named.waitFor();
  assert.ok(await view.isHidden());
  await page.keyboard.press('Control+j');
  await page.setViewportSize({width:1500,height:950});
  await looks('comments');
  await keepsAll('.ask-inbox');
  await page.keyboard.press('Control+j');
  await panel.waitFor();

  // A message that does not arrive keeps the answer.
  await page.evaluate(() => {window.fails = 'No connection'});
  await view.getByRole('button',{name:'Send answer'}).click();
  const fault = view.locator('.launch-error');
  await fault.waitFor();
  assert.match(await fault.innerText(),/No connection/);
  assert.match(await rows.first().innerText(),/Failed/);
  await shot('failed-answer');
  await page.evaluate(() => {window.fails = ''});
  await fault.getByRole('button',{name:'Try again'}).click();
  await answered('site',OLD);
  const {text:first} = await lastOf('site');
  for (const words of [`**${OLD}**`,'Not even a robot?','On phones too?','Of which year?','notes.md','log.md']) assert.ok(first.includes(words),`${words} is not in:\n${first}`);

  // The next question comes up with what the user chose in the chat. Enter sends, and the background question stays.
  await ask(view,PAY).waitFor();
  // The way back takes the place of the button while the page is open.
  await inbox.filter({hasText:'2'}).waitFor({state:'attached'});
  assert.equal(await inbox.getAttribute('data-tone'),'calls');
  assert.equal(await view.getByRole('radio',{name:/Ledger/}).getAttribute('aria-checked'),'true');
  await page.keyboard.press('2');
  await view.locator('[role=radio][aria-checked=true]',{hasText:'Webhook'}).waitFor();
  // The message above a question has the renderer of the chat.
  assert.equal(await find('.ask-user-tab .file-view:not(.window-page *)').count(),0,'the file goes with its question');
  const lookOf = place => place.locator('.response',{hasText:'The ledger is safer'}).first().evaluate(box => {
    const parts = [box,...box.querySelectorAll('p,h2,table,th,td,code,.reply-embed')].filter(part => !part.closest('.ask,.reply-block'));
    return parts.map(part => {
      const {font,color,padding,margin,borderTopWidth,backgroundColor} = getComputedStyle(part);
      return [part.tagName,part.className,font,color,padding,margin,borderTopWidth,backgroundColor].join(' · ');
    });
  });
  await context.locator('td .reply-embed audio').waitFor({state:'attached'});
  await context.frameLocator('.embed-page iframe').getByText('A live page').waitFor();
  const drawn = await lookOf(context),inChat = await lookOf(chat);
  assert.ok(drawn.length > 12);
  assert.deepEqual(drawn.slice(1),inChat.slice(1,drawn.length));
  await shot('second');
  await page.keyboard.press('Enter');
  await answered('shop',PAY);
  await page.keyboard.press('Escape');
  // The background question still calls the user.
  await needy('Payments');
  await inbox.click();
  assert.equal((await lastOf('shop')).text,`**${PAY}** Webhook\n\n**${PLANS}** Start, Pair`);
  await ask(view,NAME).waitFor();
  assert.equal(await inbox.textContent(),'1');

  // "Not needed" goes to the agent. Another agent asks meanwhile, and the view of the user stays.
  await page.evaluate(([words]) => say('site',words,'far'),['Done.\n\n' + block('','Shall I tell the team?','Context: notes.md')]);
  await rows.filter({hasText:'Shall I tell the team?'}).waitFor();
  assert.ok(await ask(view,NAME).isVisible());
  await ask(view,NAME).getByRole('button',{name:'Not needed'}).click();
  await view.getByRole('button',{name:'Send answer'}).click();
  await answered('shop',NAME);
  assert.equal((await lastOf('shop')).text,`**${NAME}** Not needed`);

  // "Send now" sends the comment at once, and the question is over.
  await ask(view,'Shall I tell the team?').waitFor();
  await context.getByRole('button',{name:'notes.md'}).click();
  await comment('Nobody opened it','Tell them this','Send now');
  await answered('site','Tell them this');
  // It was the last one: the Inbox closes, and its button is gone until an agent asks again.
  await view.waitFor({state:'hidden'});
  await inbox.waitFor({state:'hidden'});
  assert.equal(await inbox.count(),1);
  assert.ok(await chat.isVisible());
  await shot('empty');

  // Another message does not close a question. An ordinary one does not need the user any more, but a background one does.
  await page.evaluate(words => say('shop',words),[block('','Now or later?'),block(' background','Which color?')].join('\n\n'));
  await inbox.filter({hasText:'2'}).waitFor();
  await needy('Payments');
  await shot('needs');
  await ask(chat,'Now or later?').locator('.answer-input').fill('Later');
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
  await view.waitFor({state:'hidden'});
  await inbox.waitFor({state:'hidden'});
  assert.match(await notice.innerText(),/Cleared 2 from the Inbox/);
  assert.ok(!(await page.evaluate(from => messages.slice(from).some(({message}) => message?.message?.method === 'session/prompt'),asked)),'the agent hears nothing');
  await notice.getByRole('button',{name:'Undo'}).click();
  await inbox.filter({hasText:'2'}).waitFor();
  await inbox.click();
  await press(cards.first(),'Go to the chat');
  await view.waitFor({state:'hidden'});
  await inbox.click();
  await rows.nth(1).click();
  assert.equal(await ask(view,'Now or later?').locator('.answer-input').inputValue(),'Later');
  await view.getByRole('button',{name:'Go to the chat'}).click();
  assert.equal(await ask(chat,'Which color?').count(),1);
  assert.equal(await ask(chat,'Now or later?').locator('.answer-input').inputValue(),'Later');
  assert.match(await list.innerText(),/Not answered\s*2\s*Clear[^]*Now or later\?\s*Later · not sent[^]*Answered\s*3\s*Clear[^]*Webhook[^]*Not needed/);
  assert.match(await row.innerText(),/^\s*Questions\s*2 open\s*$/);
  await card(PAY).locator('summary').click();
  await card(PAY).locator('.card-body').getByText('Webhook').waitFor();
  await card('Now or later?').locator('summary').click();
  assert.deepEqual((await find('body').evaluate(uneven)).problems,[]);
  await looks('over');
  await keepsAll('#docExtension-questions');

  // Clear takes it away, and Undo brings it back with the text.
  const waiting = list.locator('.ask-waiting>summary'),done = list.locator('.ask-answered>summary');
  await waiting.getByRole('button',{name:'Clear'}).click();
  await ask(chat,'Now or later?').waitFor({state:'detached'});
  await shot('over-chat');
  await waiting.getByRole('button',{name:'Undo'}).click();
  await ask(chat,'Now or later?').waitFor();
  await card('Now or later?').locator('.answer-input').fill('Later. ' + 'The release is close. '.repeat(20));
  await card('Now or later?').getByRole('button',{name:'Send answer'}).click();
  await answered('shop','**Now or later?** Later');
  // A long answer makes its row neither tall nor wider than its card, and only the header has an icon.
  await list.locator('.ask-answered').getByText('Now or later?').waitFor();
  assert.equal(await card('Now or later?').locator('summary').evaluate(row => row.getBoundingClientRect().height),36);
  assert.equal(await list.evaluate(box => box.scrollWidth - box.clientWidth),0);
  assert.equal(await list.locator('.ask-answered svg.color-icon').count(),1);
  await looks('long-answer');

  // The answered ones have the same way out and back.
  await list.getByText('Webhook').first().waitFor();
  await done.getByRole('button',{name:'Clear'}).click();
  await card(PAY).waitFor({state:'detached'});
  // An empty card says so, as an empty project does.
  await done.locator('..').getByText('No answered questions').waitFor();
  assert.deepEqual((await find('body').evaluate(uneven)).problems,[]);
  await looks('cleared');
  await done.getByRole('button',{name:'Undo'}).click();
  await card(PAY).waitFor();
  await done.getByRole('button',{name:'Clear'}).click();
  await row.filter({hasText:/^\s*Questions\s*1 open\s*$/}).waitFor();

  // The page of a new tab has it too, and the text of the user is there after a restart.
  await ask(chat,'Which color?').locator('.answer-input').fill('Coral');
  await openView(app,'Questions');
  await page.waitForTimeout(600);
  await reloadNative(page);
  await ask(chat,'Which color?').waitFor();
  assert.equal(await ask(chat,'Which color?').locator('.answer-input').inputValue(),'Coral');

  // A comment on a picture from before a restart still has its picture, also when the chat sends it.
  await page.evaluate(words => say('shop',words),block(' background','Is this the logo?','Context: photo.png'));
  await inbox.click();
  await ask(view,'Which color?').waitFor();
  await rows.filter({hasText:'Is this the logo?'}).click();
  await context.getByRole('button',{name:'photo.png'}).click();
  async function onPhoto(note) {
    await context.locator('.review-page:not([hidden]) img').first().click();
    await writeIn(note);
  }
  await onPhoto('Move it up');
  // Esc closes the comment first, and the page stays.
  await page.keyboard.press('Escape');
  await popup.waitFor({state:'hidden'});
  assert.ok(await view.isVisible());
  await onPhoto('Move it up');
  await popup.getByRole('button',{name:'Add to answer'}).click();
  await view.locator('.annotations',{hasText:'1 annotation'}).waitFor();
  await shot('picture');
  await page.waitForTimeout(600);
  await reloadNative(page);
  await ask(chat,'Is this the logo?').locator('.annotations',{hasText:'1 annotation'}).waitFor();
  await ask(chat,'Is this the logo?').locator('..').getByRole('button',{name:'Send answer'}).click();
  await answered('shop','Move it up');
  const kinds = await page.evaluate(() => messages.findLast(({type,message}) => type === 'agents' && message.message?.method === 'session/prompt').message.message.params.prompt.map(({type,data}) => type + (data?.length > 1000 ? ' with data' : '')));
  assert.ok(kinds.includes('image with data'),'the picture goes with the comment: ' + kinds);

  // The same question again has the new message of the agent above it.
  const again = block(' background','Which one stays?');
  await page.evaluate(words => say('shop',words),'The red one is gone.\n\n' + again);
  await inbox.click();
  await rows.filter({hasText:'Which one stays?'}).click();
  await context.getByText('The red one is gone.').waitFor();
  await page.evaluate(words => say('shop',words),'The blue one is gone too.\n\n' + again);
  await context.getByText('The blue one is gone too.').waitFor();
  // Without files the question follows a short message, and the message has room for a comment.
  await comment('The blue one is gone too.','And the green one?');
  await view.locator('.annotations',{hasText:'1 annotation'}).waitFor();
  await looks('message');
  // A long message scrolls, and the question stays in the window.
  await page.evaluate(words => say('shop',words),Array.from({length:80},(_,index) => `Reason ${index + 1}.`).join('\n\n') + '\n\n' + again);
  await context.getByText('Reason 80.').click({trial:true});
  const end = await view.getByRole('button',{name:'Not needed'}).boundingBox();
  assert.ok(end.y + end.height <= 950,'the question is below the window');
  await shot('long-message');
  await page.keyboard.press('Escape');
  await view.waitFor({state:'hidden'});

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
  await asks('Which lamp?','Which rug?');
  await ask(chat,'Which lamp?').getByRole('button',{name:'Open in Questions'}).click();
  await page.keyboard.press('1');
  await page.keyboard.press('Control+Enter');
  await ask(tab,'Which rug?').waitFor();
  assert.equal(await last(),false);
  await page.keyboard.press('2');
  await page.keyboard.press('Control+Enter');
  await answered('shop','**Which lamp?** Red\n\n**Which rug?** Blue');
  await tab.locator('.ask-list').waitFor();
  await asks('Which sofa?','Which desk?');
  await inbox.click();
  await rows.filter({hasText:'Which sofa?'}).click();
  await ask(view,'Which sofa?').locator('.answer-input').fill('None');
  await page.keyboard.press('Control+Enter');
  await ask(view,'Which desk?').waitFor();
  assert.equal(await last(),false);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  assert.equal(await last(),false,'a question without an answer holds the others');
  await page.keyboard.press('1');
  await page.keyboard.press('Control+Enter');
  await answered('shop','**Which sofa?** None\n\n**Which desk?** Red');
  await page.keyboard.press('Escape');
  await view.waitFor({state:'hidden'});

  // Off: the open question is a text in the chat, and nothing else is left.
  await find('body').evaluate(() => window.demo.openSettings('extensions'));
  await find('[data-extension=questions]').uncheck();
  await inbox.waitFor({state:'detached'});
  await find('body').evaluate(() => window.demo.pages.close());
  assert.ok(await chat.locator('.reply pre',{hasText:'Which color?'}).count());
  for (const rest of ['.ask','.ask-call','.ask-inbox','#docExtension-questions']) assert.equal(await find(rest).count(),0,rest + ' stays');
  await shot('off');
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The questions of all agents wait in one Inbox, and each answer reaches its chat.');
})().catch(async error => {
  console.error(error);
  await failed?.();
  process.exit(1);
});
