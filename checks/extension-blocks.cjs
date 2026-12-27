// What an extension adds beside a view in the chat: blocks in the text of the agent, a tab in the side panel with the
// elements of Circus, a draft, and a message to the agent.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {openWithExtensions} = require('./lib/extension-agent.cjs');
const {reloadNative} = require('./lib/native.cjs');
const uneven = require('./lib/gaps.cjs');

const POLL = `export default function (circus) {
  const {kit} = circus,blocks = [];
  const answer = () => circus.draft.get() ?? {text:'',files:[]};
  const button = (className, text, onclick) => Object.assign(document.createElement('button'),{className,textContent:text,onclick});
  const tab = circus.addTab({name:'Poll',icon:'prompt',open:() => tab.open()});
  const field = kit.answerField(change => {circus.draft.set(change,change.text);paint()});
  const context = Object.assign(document.createElement('div'),{className:'poll-context',tabIndex:0});
  const bar = Object.assign(document.createElement('div'),{className:'review-bar'}),lower = document.createElement('div');
  const send = () => circus.chat.write(answer().text).then(() => {failure = '';circus.draft.set(undefined);tab.close()},error => {failure = error.message}).finally(paint);
  let failure = '';
  bar.append(button('','First',() => {}),button('','Send',send));
  lower.append(field.element);
  tab.box.append(bar,kit.split({top:context,bottom:lower,label:'Height of the answer',size:{value:0}}));
  circus.addBlock('poll',(box, {source,before,reply}) => {
    blocks.push(box);
    box.replaceChildren(Object.assign(document.createElement('p'),{className:'poll',textContent:reply ? 'Answered: ' + reply : source}),button('minibtn','Answer',() => tab.open()));
    context.innerHTML = kit.markdown(before);
  });
  circus.on('draft',paint);
  function paint() {
    field.paint({...answer(),placeholder:'Your answer…'});
    tab.rename(failure || 'Poll');
  }
  paint();
}`;
const LOOK = ['width','height','borderRadius','backgroundColor','backgroundImage','boxShadow','color','font','padding','stroke','strokeWidth'];
// One is of the message field, one of the answer field. The shell has no text of its own, so its font does not count.
const PAIRS = [['#attach','.attach'],['#attach .ico','.attach .ico'],['#attach svg path','.attach svg path'],
  ['.dockwrap .draft-shell','.draft-shell',['width','font']],['#composer','.answer-field',['width']],['#input','.answer-input',['width']]];

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1400,height:850}});
  page.setDefaultTimeout(8000);
  const app = await openWithExtensions(page,{extensions:{poll:'Poll'},entries:[],readFile:() => POLL,
    reply:'There are **two** ways.\n\n```poll\nWhich one?\n```\n\n```js\nplain()\n```\n\nThis is all.'});
  const block = app.locator('.reply-block'),tab = app.locator('#docExtension-poll'),field = tab.locator('.answer-input');
  await block.locator('.poll').waitFor();
  assert.equal(await block.count(),1,'a block of code is not a block of the extension');
  assert.equal(await block.locator('.poll').innerText(),'Which one?');
  assert.ok(await app.locator('.reply pre',{hasText:'plain()'}).count());

  // The tab has the text above the block, and its answer field is the message field.
  await block.getByRole('button',{name:'Answer'}).click();
  await field.fill('The first');
  assert.equal(await tab.locator('.poll-context strong').innerText(),'two');
  const different = await tab.evaluate((tab, [pairs,look]) => pairs.flatMap(([first,second,skip = []]) => {
    const [one,other] = [document.querySelector('#main '+first),tab.querySelector(second)].map(node => getComputedStyle(node));
    return look.filter(name => !skip.includes(name) && one[name] !== other[name]).map(name => `${second} ${name}: ${one[name]} / ${other[name]}`);
  }),[PAIRS,LOOK]);
  assert.deepEqual(different,[]);
  assert.deepEqual((await app.locator('body').evaluate(uneven)).problems,[]);

  // The answer takes only its own height until the user drags the line.
  const heightOf = () => tab.locator('.content-split > :last-child').evaluate(part => part.offsetHeight);
  const line = tab.locator('.sash'),least = await heightOf();
  const box = await line.boundingBox();
  await page.mouse.move(box.x + 50,box.y + box.height/2);
  await page.mouse.down();
  await page.mouse.move(box.x + 50,box.y - 120,{steps:4});
  await page.mouse.up();
  assert.ok(Math.abs(await heightOf() - least - 120) < 12,'the line does not follow the pointer');
  await line.dblclick();
  assert.equal(await heightOf(),least);
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/extension-blocks.png'});

  // The draft is there after a start of the window.
  await reloadNative(page);
  await block.getByRole('button',{name:'Answer'}).click();
  assert.equal(await field.inputValue(),'The first');

  // The page of a new tab offers it after the views of Circus. History stays the last.
  await app.locator('#addPane').click();
  const offers = await app.locator('#docNew .view-row span:not(.ico)').allInnerTexts();
  assert.deepEqual(offers.slice(-2),['Poll','History']);
  await app.locator('#docNew .view-row',{hasText:'Poll'}).click();

  // A message that did not arrive is not in the chat, and the extension knows why.
  await page.evaluate(() => {window.fails = 'No connection'});
  await tab.getByRole('button',{name:'Send'}).click();
  await app.locator('.pane-tab',{hasText:'No connection'}).waitFor();
  assert.equal(await app.locator('#input').inputValue(),'');
  assert.equal(await field.inputValue(),'The first');

  // Off: the block is code again, the tab goes and the text moves to the message.
  const toggle = app.locator('[data-extension=poll]');
  await app.locator('body').evaluate(() => window.demo.openSettings('extensions'));
  await toggle.uncheck();
  await tab.waitFor({state:'detached'});
  assert.equal(await app.locator('#input').inputValue(),'The first');
  assert.equal(await block.count(),0);
  assert.ok(await app.locator('.reply pre',{hasText:'Which one?'}).count());
  await toggle.check();
  await block.locator('.poll').waitFor({state:'attached'});
  await app.locator('body').evaluate(() => window.demo.closeSettings());

  // The message closes the tab, and the block knows the reply.
  await page.evaluate(() => {window.fails = ''});
  await app.locator('#input').fill('');
  await block.getByRole('button',{name:'Answer'}).click();
  await field.fill('The second');
  await tab.getByRole('button',{name:'Send'}).click();
  await app.locator('.poll',{hasText:'Answered: The second'}).waitFor();
  assert.equal(await app.locator('.pane-tab',{hasText:'Poll'}).count(),0,'the tab stays');
  await browser.close();
  console.log('Extensions draw their blocks in the text, have a tab with the elements of Circus and send messages.');
})().catch(error => {console.error(error);process.exit(1)});
