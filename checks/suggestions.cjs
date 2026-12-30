// The agent suggests the next message. The buttons stand above the message field, and a press only fills the field.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const FOLDER = '/home/ada/shop',time = new Date().toISOString(),shots = process.env.SHOTS;
const LONG = 'Write a check that fails when the gap of the message field changes again, also in a narrow window and in the dark theme';
const OFFERS = ['Fix the height of the field','Show me both pictures',LONG];

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1200,height:760}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  const talks = {gaps:[{from_user:true,text:'Compare the gaps',time},{from_user:false,text:'The field is 2 px higher.',time}]};
  await openWithDisks(page,{talks,disks:{'':createDisk(FOLDER,{})}});
  await openChat(page,{title:'Gaps',session:'gaps',folder:FOLDER});
  const chat = page.frameLocator('iframe:visible'),at = selector => chat.locator(selector);
  const input = at('#input'),group = at('.suggestions'),buttons = group.locator('button');
  const tell = update => page.evaluate(update => tell('gaps',update),update);
  const suggest = (...texts) => tell({sessionUpdate:'prompt_suggestions_update',suggestions:texts.map(text => ({prompt:[{type:'text',text}]}))});
  const state = state => tell({sessionUpdate:'state_update',state});
  const shot = name => shots && page.screenshot({path:`${shots}/suggestions-${name}.png`});
  const draft = () => input.inputValue();
  const isInField = () => at('body').evaluate(body => body.ownerDocument.activeElement.matches('#input,.ProseMirror'));
  const sent = () => page.evaluate(() => prompts);
  try {
    await at('#chat').getByText('The field is 2 px higher.').waitFor();

    // The agent can suggest before its work ends. The buttons come after it.
    await state('running');
    await at('.now.s-working').waitFor();
    await suggest(...OFFERS);
    assert.equal(await group.isVisible(),false,'no buttons during the work');
    await state('idle');
    await group.waitFor();
    assert.deepEqual(await buttons.allTextContents(),OFFERS);
    await shot('wide');
    const above = await group.evaluate(element => {
      const field = element.ownerDocument.querySelector('#composer').getBoundingClientRect(),own = element.getBoundingClientRect();
      return {gap:field.top - own.bottom,left:own.left - field.left,right:field.right - own.right};
    });
    assert.ok(above.gap >= 0 && above.gap <= 8 && above.left >= -2 && above.right >= -2,JSON.stringify(above));

    // A press fills the field and sends nothing.
    await buttons.first().click();
    assert.equal(await draft(),OFFERS[0]);
    assert.ok(await isInField());

    // What the user wrote stays, and the suggestion comes below it. Also with the keyboard.
    await input.fill('Look at the header too');
    await buttons.nth(1).focus();
    await shot('focus');
    await page.keyboard.press('Enter');
    assert.equal(await draft(),'Look at the header too\n\n' + OFFERS[1]);
    assert.ok(await isInField());
    await shot('draft');

    assert.deepEqual(await sent(),[]);

    // Nothing stands out of a narrow window, and a long suggestion has one line.
    await page.setViewportSize({width:380,height:700});
    const narrow = await group.evaluate(element => ({over:element.scrollWidth - element.clientWidth,heights:[...element.children].map(button => button.offsetHeight)}));
    assert.ok(narrow.over <= 0 && Math.max(...narrow.heights) < 32,JSON.stringify(narrow));
    await shot('narrow');
    await page.setViewportSize({width:1200,height:760});
    await at('html').evaluate(root => {root.dataset.theme = 'ink'});
    await shot('ink');

    // The next message ends them.
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await group.waitFor({state:'hidden'});
    await page.waitForFunction(() => prompts.length === 1);
    assert.equal((await sent())[0],'Look at the header too\n\n' + OFFERS[1]);
    await state('idle');
    await at('.now.s-working').waitFor({state:'detached'});
    assert.equal(await group.isVisible(),false,'the old ones do not come back');

    // A file in a suggestion shows only its name.
    await tell({sessionUpdate:'prompt_suggestions_update',suggestions:[{prompt:[{type:'text',text:'Go on with '},{type:'resource_link',name:'plan [new].md',uri:'file:///home/ada/shop/plan (1).md'}]}]});
    await group.waitFor();
    assert.deepEqual(await buttons.allTextContents(),['Go on with plan [new].md']);

    // The agent takes its own suggestions back.
    await suggest('Commit it');
    await group.waitFor();
    await suggest();
    await group.waitFor({state:'hidden'});

    // A draft of several lines keeps its selection.
    await input.fill('First line\nSecond line');
    await at('.ProseMirror').waitFor();
    await suggest(...OFFERS);
    await page.keyboard.press('Control+A');
    await buttons.first().click();
    assert.equal(await draft(),'First line\nSecond line\n\n' + OFFERS[0]);
    assert.deepEqual(errors,[]);
    console.log('suggestions passed');
  } catch (error) {
    await shot('failure');
    throw error;
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
