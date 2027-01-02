// The states of agents: on the cards, in the chat, on the button of a hidden tree and in notifications.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {chooseIn} = require('./lib/projects.cjs');
(async () => {
  const browser = await chromium.launch();
  const shots = process.env.SHOTS;
  try {
    const page = await browser.newPage({viewport:{width:1360,height:860}});
    const errors = [];
    page.on('pageerror',error => errors.push(error.stack || error.message));
    page.setDefaultTimeout(5000);
    await page.goto(pathToFileURL('prototype.html').href+'#projects');
    const app = appOf(page),at = selector => app.locator(selector);
    const tree = at('#projects'),row = name => tree.locator('.row').filter({has:page.locator('.name',{hasText:new RegExp('^'+name+'$')})});
    const word = name => row(name).locator('.word');
    const shot = name => shots && page.screenshot({path:`${shots}/${name}.png`});
    const event = async (chat,name) => {
      await page.locator('#agentChat').focus();
      await page.locator('#agentChat').selectOption({label:chat});
      await page.locator('#agentEvent').selectOption({label:name});
    };
    const open = async name => {
      await row(name).locator('.primary').click();
      await at('#paneTitle').filter({hasText:name}).waitFor();
    };
    await tree.waitFor();

    // The cards of the sample chats. Every state is in the tooltip too.
    assert.equal(await word('Budget').textContent(),'Needs you');
    assert.equal(await word('Invoices').textContent(),'Failed');
    assert.equal(await word('Competitor research').textContent(),'Silent 8 min');
    assert.equal(await word('Release notes').count(),0);
    assert.match(await row('Release notes').locator('.primary').getAttribute('title'),/Reading CHANGELOG\.md/);
    await row('Renovation').locator('..').locator('.crew .dot.s-done').waitFor();
    assert.match(await row('Tax return').getAttribute('class'),/asleep/);
    const moving = name => row(name).locator('.harness').evaluate(el => el.getAnimations().length);
    // A performer rests between two acts for up to 400 ms.
    let performs = 0;
    for (let i = 0; i < 40 && !performs; i++) {
      performs = await moving('Release notes');
      await page.waitForTimeout(50);
    }
    assert.equal(performs,1,'a working icon performs');
    assert.equal(await moving('Website'),0);
    await shot('tree');

    // Agents work on when the user opens another chat, and nothing asks to stop them.
    await open('Release notes');
    await at('#chat .now .harness').waitFor();
    assert.equal(await at('#chat .work-group').last().locator('.work-summary').innerText(),'Work so far');
    await shot('working');

    // The tooltip stands at the side of the list. It has the words of the agent and never a command, also a very long one.
    const tip = page.locator('.shell .tooltip:popover-open'),part = name => tip.locator('.tip-'+name);
    const point = async name => {
      await page.mouse.move(900,500);
      await row(name).locator('.primary').hover();
      await part('name').filter({hasText:new RegExp('^'+name+'$')}).waitFor();
    };
    await point('Budget');
    assert.equal(await part('words').innerText(),'Which hosting plan should I count in?');
    assert.equal(await part('state').innerText(),'Needs you');
    await shot('tip-needs');
    await point('Invoices');
    assert.equal(await part('words').innerText(),'Lost the connection to the model');
    assert.equal(await part('state').innerText(),'Failed');
    await point('Release notes');
    const [box,list] = [await tip.boundingBox(),await tree.boundingBox()];
    assert.ok(box.x >= list.x + list.width,'the tooltip covers the list');
    assert.ok(box.height < 120,'the tooltip is ' + box.height + ' px high');
    assert.match(await part('state').innerText(),/^(Reading|Running a command|Searching|Editing|Thinking|Writing)/);
    await shot('tip-working');
    // The open tooltip follows the work, up to the command at the end of it.
    await part('state').filter({hasText:/^Running a command/}).waitFor({timeout:20000});
    await page.locator('#play').click();
    assert.match(await at('#chat .now .doing').innerText(),/npm run docs:check/);
    assert.doesNotMatch(await row('Release notes').locator('.primary').getAttribute('title'),/npm/);
    await open('Website');
    assert.ok(await tree.locator('dialog').isHidden());
    await page.locator('#rate').selectOption('5');
    await page.locator('#play').click();
    await tree.locator('.row.s-done').filter({hasText:'Release notes'}).waitFor({timeout:15000});
    await open('Release notes');
    assert.doesNotMatch(await row('Release notes').getAttribute('class'),/s-done|unread/);

    // The answer to a question is a message, and the question stays in the chat. The clock stands still from here:
    // the work of this chat is short, and on a busy machine it would end before the next event.
    await open('Budget');
    await page.locator('#rate').selectOption('1');
    await page.locator('#play').click();
    assert.equal(await at('#input').getAttribute('placeholder'),'Or write your own answer…');
    await shot('question');
    await at('[data-answer]').filter({hasText:'Starter'}).click();
    await at('#chat .bubble').filter({hasText:'Starter, $108 a year'}).waitFor();
    assert.ok(await at('#chat').getByText('Which hosting plan should I count in?').isVisible());
    assert.equal(await at('.ask').count(),0);

    // A permission goes on with the same turn. A failure keeps the work.
    await event('Budget','Asks for permission');
    await at('.ask pre').waitFor();
    const turns = await at('#chat .turn').count();
    await shot('permission');
    await at('.ask .mainbtn').click();
    await at('#chat .now').waitFor();
    assert.equal(await at('#chat .turn').count(),turns);
    await event('Budget','Exits');
    await at('.launch-error').waitFor();
    assert.equal(await word('Budget').textContent(),'Failed');
    await shot('failed');
    await at('[data-retry]').click();
    await at('#chat .now').waitFor();

    // Only work in progress asks before the chat closes. It comes back from the archive and wakes with a message.
    const names = () => tree.locator('.row .name').allTextContents();
    const order = await names();
    await chooseIn(row('Budget'),'Archive');
    await tree.locator('.confirm').waitFor();
    await shot('confirm');
    await page.keyboard.press('Escape');
    assert.equal(await tree.locator('.confirm').count(),0);
    await chooseIn(row('Budget'),'Archive');
    await tree.locator('[data-yes]').click();
    await page.locator('#play').click();
    assert.equal(await row('Budget').count(),0);
    await tree.getByTitle('Show or hide archived chats in Product launch').click();
    await row('Budget').locator('.primary').click();
    await at('#paneTitle').filter({hasText:'Budget'}).waitFor();
    assert.match(await row('Budget').getAttribute('class'),/asleep/);
    assert.deepEqual(await names(),order);
    assert.match(await at('#input').getAttribute('placeholder'),/wake the agent/);
    await at('#input').fill('Go on');
    await at('#input').press('Enter');
    await at('#chat .now').filter({hasText:'Starting'}).waitFor();
    assert.doesNotMatch(await row('Budget').getAttribute('class'),/asleep/);

    // The button of the hidden tree calls. A notification comes only while another window is in front.
    await at('#sidebarToggle').click();
    assert.equal(await at('#sidebarToggle').getAttribute('data-waits'),'failed');
    assert.equal(await page.locator('#toasts button').count(),0);
    await page.locator('#otherWindow').click();
    await event('Website','Asks a question');
    await page.locator('#toasts button').filter({hasText:'Website'}).waitFor();
    await shot('toast');
    await page.locator('#toasts button').click();
    await at('#paneTitle').filter({hasText:'Website'}).waitFor();
    assert.ok(await page.locator('#other').isHidden());
    assert.ok(await at('.ask').isVisible());
    assert.deepEqual(errors,[]);

    // An agent that waits for the user jumps and blinks until the answer, also after a redraw of the tree. This takes some
    // seconds, so it has a page of its own: the work of the other agents goes on meanwhile.
    const calls = await browser.newPage();
    await calls.goto(pathToFileURL('prototype.html').href+'#projects');
    const rows = appOf(calls).locator('#projects .row'),budget = rows.filter({hasText:'Budget'});
    const jumps = async () => {
      for (let i = 0; i < 80; i++) {
        const [icon,light] = await budget.evaluate(row => ['.harness','.light'].map(part => row.querySelector(part).getAnimations().length));
        if (icon) return light === 1;
        await calls.waitForTimeout(50);
      }
      return false;
    };
    await budget.waitFor();
    await calls.waitForTimeout(5000);
    assert.ok(await jumps(),'a call goes on');
    await rows.filter({hasText:'Website'}).locator('.primary').click();
    assert.ok(await jumps(),'a redraw does not end a call');
    // Each start of a motion costs the whole window a new drawing, so the acts of an agent that works are one long motion.
    const times = await rows.and(calls.locator('.s-working')).locator('.harness').evaluateAll(icons =>
      icons.flatMap(icon => icon.getAnimations()).map(motion => motion.effect.getTiming().duration));
    assert.ok(times.length && times.every(time => time >= 30_000),'the motions of agents that work: ' + times);
    const marks = await rows.and(calls.locator('.s-working')).locator('.harness,.project-icon').evaluateAll(icons => icons.map(icon => icon instanceof SVGElement));
    assert.ok(marks.length && !marks.includes(true),'the browser cannot move an SVG element without the page');

    const still = await browser.newPage({reducedMotion:'reduce'});
    await still.goto(pathToFileURL('prototype.html').href+'#projects');
    const icon = appOf(still).locator('#projects .s-working .harness').first();
    await icon.waitFor();
    await still.waitForTimeout(500);
    assert.equal(await icon.evaluate(el => el.getAnimations().length),0,'no motion for a user who asked for none');
    console.log('Agents show their state on the cards, work in parallel, ask, fail, sleep and wake.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
