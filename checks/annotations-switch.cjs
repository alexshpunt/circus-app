// Settings → Extensions → Annotations: off leaves all views and messages without comments, and what the user did not send
// goes to the message field. The first part has a canvas of an extension with its own places, press and tool.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openWithExtensions} = require('./lib/extension-agent.cjs');
const {openView,openFile} = require('./lib/panel.cjs');
const {openNative,reloadNative} = require('./lib/native.cjs');

const shots = process.env.SHOTS;
let failed;

// Runs in the page of the chat. The stars are only pixels, so nothing of the page tells where a comment belongs.
const SKY = `export default function (circus) {
  const stars = {Vega:[100,90],Altair:[300,210]},names = Object.keys(stars);
  const comments = circus.addComments({open() {tab.open();return view},knows:mark => mark.artifact === 'Night sky'});
  const tab = circus.addTab({name:'Sky',icon:'file',open:() => tab.open()});
  const answer = comments.createTarget({name:'answer'});
  const stage = '<div class="review-stage" style="height:300px;flex:none"><div class="review-page" tabindex="0"><canvas width="400" height="280"></canvas></div></div>';
  tab.box.innerHTML = '<div class="sky" style="flex:1"><div class="review-head"><div class="review-bar"><button>All stars</button><button>Turn</button></div></div>' + stage + '</div><div class="moon">' + stage + '</div><button>Send answer</button><div class="night" style="height:160px;flex:none;display:flex"></div>';
  const root = tab.box.querySelector('.sky'),canvas = root.querySelector('canvas'),paint = canvas.getContext('2d');
  const doc = {name:'Night sky',scope:'Sky',page:root.querySelector('.review-page')};
  let turned = false,active;
  const at = name => turned ? [400 - stars[name][0],stars[name][1]] : stars[name];
  function draw() {
    paint.fillStyle = '#113';
    paint.fillRect(0,0,400,280);
    const has = name => [...view.notes.annotations,view.notes.active()].some(note => note?.place?.stars.includes(name));
    for (const name of names) {
      paint.fillStyle = has(name) ? '#fc3' : '#fff';
      paint.fillRect(at(name)[0] - 5,at(name)[1] - 5,10,10);
    }
    canvas.dataset.marked = names.filter(has).join();
  }
  const note = place => ({doc,place,target:canvas,quote:place.stars.join(' and '),scope:'Sky',messages:[],text:'',around() {
    const box = canvas.getBoundingClientRect(),[x,y] = at(place.stars[0]);
    const anchor = new DOMRect(box.x + x - 5,box.y + y - 5,10,10);
    return {anchor,side:'above',own:[anchor],others:[]};
  }});
  doc.places = {
    words:({place}) => 'the star ' + place.stars.join(' and the star '),
    find:mark => Object.assign(note(mark.anchor),{mark,text:mark.sent ? '' : mark.comment}),
    bring() {}
  };
  const view = comments.addContent({root,stage:root.querySelector('.review-stage'),current:() => doc,isShown:tab.isCurrent,open:() => {if (!tab.isCurrent()) tab.open()},
    repaint:() => {if (view) draw()},changed:restore});
  comments.addTab({root:tab.box,notes:view.notes});
  function restore() {
    for (const mark of view.notes.documents.entries()) {
      if (mark.artifact === doc.name && !view.notes.has(mark)) view.notes.annotations.push(comments.restoreNote([doc],mark));
    }
    view.notes.refresh();
    draw();
  }
  canvas.onclick = event => {
    const near = name => Math.hypot(at(name)[0] - event.offsetX,at(name)[1] - event.offsetY);
    if (!view.notes.isOn()) canvas.dataset.pressed = names.sort((a,b) => near(a) - near(b))[0];
    else view.notes.show(note({stars:[[...names].sort((a,b) => near(a) - near(b))[0]]}));
  };
  const [all,turn] = root.querySelectorAll('.review-bar button');
  all.onclick = () => view.notes.show(note({stars:names}));
  turn.onclick = () => {turned = !turned;draw()};
  restore();
  const moon = tab.box.querySelector('.moon'),moonPage = moon.querySelector('.review-page');
  moonPage.innerHTML = '<p>The moon is full.</p>';
  const moonDoc = {name:'Moon',scope:'Moon',page:moonPage};
  const second = comments.addContent({root:moon,stage:moon.querySelector('.review-stage'),into:answer,current:() => moonDoc,isShown:tab.isCurrent,open() {}});
  second.passages.watch(moonDoc);
  comments.addFiles({box:tab.box.querySelector('.night'),into:answer,texts:[{name:'Night',text:'The night is long.'}]}).open('Night');
  tab.box.querySelector(':scope > button').onclick = answer.sent;
}`;
// Another extension that wants to have the comments too.
const SECOND = `export default circus => circus.addAnnotator(() => {throw new Error('It started')})`;
// What must not be anywhere while the switch is off.
const PARTS = '.feedback-popup,.review-count,.inspect,.draw-view,.review-list,.annotations,.quote-tag,[data-comment-call]';

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH}),errors = [];
  async function open() {
    const page = await browser.newPage({viewport:{width:1500,height:950},reducedMotion:'reduce'});
    page.setDefaultTimeout(6000);
    page.on('pageerror',error => errors.push(error.stack));
    failed = async () => {
      console.error(errors.join('\n'));
      if (shots) await page.screenshot({path:`${shots}/annotations-switch-failed.png`});
    };
    return page;
  }
  const shot = async (page,name) => {if (shots) await page.screenshot({path:`${shots}/annotations-switch-${name}.png`})};
  const left = app => app.locator('body').evaluate((body,parts) => [...body.querySelectorAll(parts)].filter(part => part.checkVisibility()).map(part => part.outerHTML.slice(0,160)),PARTS);
  async function turn(page,app,isOn) {
    await page.keyboard.press('Control+,');
    await app.locator('#sections').getByRole('button',{name:'Extensions'}).click();
    const toggle = app.locator('[data-extension=annotations]');
    assert.equal(await toggle.isChecked(),!isOn);
    await toggle.setChecked(isOn);
    await shot(page,isOn ? 'on' : 'off');
    await app.locator('.back').click();
  }

  // A canvas without any text: its own places, its own way to point and a tool of its own.
  {
    const page = await open();
    const app = await openWithExtensions(page,{extensions:{sky:'Sky',second:'Second'},entries:[],readFile:name => name === 'sky' ? SKY : SECOND,reply:'Look at the sky tonight.\n\nIt will be clear.'});
    const at = selector => app.locator(selector),field = at('#input'),message = at('#composer .ProseMirror:visible, #input:visible'),draft = at('.annotations');
    const canvas = at('.sky canvas'),popup = at('.sky .review-thread'),words = popup.locator('textarea'),marked = () => canvas.getAttribute('data-marked');
    const press = (x,y) => canvas.click({position:{x,y}});
    async function write(text,where = popup) {
      await where.locator('[data-act=comment]').click();
      await where.locator('textarea').fill(text);
    }
    async function comment(text,where = popup) {
      await write(text,where);
      await where.locator('textarea').press('Enter');
      await where.waitFor({state:'hidden'});
    }
    await at('.extension-error').filter({hasText:'The views have an annotator already'}).waitFor();
    await openView(app,'Sky');
    await press(120,100);
    const star = await canvas.boundingBox(),menu = await popup.boundingBox();
    assert.ok(menu.y + menu.height <= star.y + 86 || menu.y >= star.y + 94,'the window covers the star');
    await comment('Too bright');
    assert.equal(await marked(),'Vega');
    await at('.sky').getByRole('button',{name:'All stars'}).click();
    await comment('Name them');
    assert.equal(await marked(),'Vega,Altair');
    await shot(page,'canvas');

    // The comment comes back to its star after a restart.
    await page.waitForTimeout(600);
    await reloadNative(page);
    await draft.getByRole('button').first().click();
    await draft.locator('.jump-note',{hasText:'Too bright'}).click();
    await popup.waitFor();
    assert.equal(await words.inputValue(),'Too bright');
    assert.equal(await marked(),'Vega,Altair');
    await page.keyboard.press('Escape');

    // Off: comments on the chat, on the canvas, in the answer of the extension and in an open window become text.
    const chatPopup = at('.feedback-popup:not(.review-thread)');
    await at('.reply').getByText('It will be clear.').click({clickCount:3});
    await comment('Are you sure?',chatPopup);
    await at('.moon').getByText('The moon is full.').click({clickCount:3});
    await comment('Not today',at('.moon .review-thread'));
    await field.fill('My message');
    await press(300,200);
    await write('Half a thought');
    await turn(page,app,false);
    const text = await field.inputValue();
    for (const part of ['My message','Too bright','Vega and Altair','Name them','Are you sure?','It will be clear.','Not today','The moon is full.','Half a thought']) {
      assert.equal(text.split(part).length > 1,true,`${part} is missing in ${text}`);
    }
    assert.equal(text.split('Too bright').length,2,'a comment is there twice');
    assert.deepEqual(await left(app),[]);
    assert.equal(await marked(),'');

    // The content works on without comments, and the message goes.
    await press(120,100);
    assert.equal(await canvas.getAttribute('data-pressed'),'Vega');
    await at('.sky').getByRole('button',{name:'Turn'}).click();
    await at('.reply').getByText('It will be clear.').click({clickCount:3});
    await page.waitForTimeout(200);
    assert.deepEqual(await left(app),[]);
    await message.click();
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.sent.length > 0);
    const sent = await page.evaluate(() => JSON.stringify(window.sent[0].prompt));
    assert.ok(sent.includes('Half a thought'));

    // On again, in the open chat. A comment that is sent leaves with the switch and comes back with it.
    await turn(page,app,true);
    assert.equal(await at('.sky .review-count').innerText(),'0');
    await press(100,210);
    await comment('Blue');
    await at('.reply').first().getByText('It will be clear.').click({clickCount:3});
    await comment('Bring a coat',chatPopup);
    const night = at('.night');
    await night.getByText('The night is long.').click({clickCount:3});
    await comment('How long?',night.locator('.review-thread'));
    await app.getByRole('button',{name:'Send answer'}).click();
    await message.click();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.sent.length > 1);
    assert.equal(await marked(),'Altair');
    assert.equal(await at('.reply .quote-tag').count(),1);
    await turn(page,app,false);
    assert.equal(await field.inputValue(),'');
    assert.equal(await marked(),'');
    assert.deepEqual(await left(app),[]);
    await turn(page,app,true);
    assert.equal(await marked(),'Altair','a sent comment is lost');
    assert.equal(await at('.reply .quote-tag').count(),1,'a sent comment on the chat is lost');
    assert.equal(await night.locator('.review-count').innerText(),'1','a sent comment on a file is lost');

    // After a start, the chat keeps only the comments on its contents.
    await turn(page,app,false);
    await page.waitForTimeout(600);
    await reloadNative(page);
    await at('.reply').first().waitFor();
    assert.deepEqual(await left(app),[],'the switch is forgotten after a start');
    await turn(page,app,true);
    await openView(app,'Sky');
    assert.equal(await marked(),'Altair','a sent comment is lost after a start');

    // Another window turns the switch while the user writes, and while a comment that is saved gets a file.
    const turnElsewhere = off => page.evaluate(off => playApp({op:'change_settings',settings:{summaries:{enabled:false,prompt:null,agents:{}},extensions_off:off}}),off);
    await press(120,100);
    await comment('Too bright');
    await draft.getByRole('button').first().click();
    await draft.locator('.jump-note',{hasText:'Too bright'}).click();
    await words.evaluate(field => {
      const files = new DataTransfer();
      files.items.add(new File(['x'],'star.png',{type:'image/png'}));
      field.dispatchEvent(new ClipboardEvent('paste',{clipboardData:files,bubbles:true,cancelable:true}));
    });
    await turnElsewhere(['annotations']);
    await popup.waitFor({state:'hidden'});
    assert.ok((await field.inputValue()).includes('Too bright'));
    assert.equal(await message.locator('img:not(.ProseMirror-separator)').count(),1,'the new file of a saved comment is lost');
    await turnElsewhere([]);
    await at('.sky .review-count').waitFor();
    await at('.reply').first().getByText('It will be clear.').click({clickCount:3});
    await write('Half a word',chatPopup);
    await turnElsewhere(['annotations']);
    await chatPopup.waitFor({state:'hidden'});
    assert.ok((await field.inputValue()).includes('Half a word'),'the text of an open window is lost');
    await page.close();
  }

  // The views of Circus with the samples of the prototype.
  {
    const page = await open(),app = appOf(page),at = selector => app.locator(selector);
    await openNative(page);
    await at('#projects').getByTitle('Open Website',{exact:true}).click();
    await at('#chat .bubble').first().waitFor();
    await openView(app,'Files');
    await openFile(app,'docs');
    await openFile(app,'Mobile.png');
    await turn(page,app,false);
    const content = '#docFiles .review-page:not([hidden])';
    async function pressIn(name) {
      const parts = at(content).locator('canvas:visible,.picture-frame img:visible,td:visible,p:visible,.sound-frame:visible,.line:visible,iframe:visible');
      const box = await (await parts.count() ? parts.first() : at(content)).boundingBox();
      await page.mouse.click(box.x + Math.min(box.width / 2,300),box.y + Math.min(box.height / 2,200));
      await page.waitForTimeout(150);
      assert.deepEqual(await left(app),[],name);
      assert.equal(await at('.picture-pin:visible').count(),0,name + ' got a mark');
    }
    for (const name of ['Mobile.png','Welcome.wav','Switch.mp4','Camera.glb','package.json','Pricing.html','checkout-review.pptx','provider-agreement.docx']) {
      await openFile(app,name);
      await at(content).waitFor();
      await page.waitForTimeout(300);
      await pressIn(name);
      await shot(page,'without-' + name);
    }
    // The players play.
    await openFile(app,'Welcome.wav');
    await at('.sound-page .sound-bar [data-run=toggle]').click();
    await page.waitForTimeout(500);
    assert.notEqual(await at('.sound-page .sound-bar b').innerText(),'0:00.0');
    await openView(app,'Changes');
    await at('#docChanges .diff-page').waitFor();
    assert.deepEqual(await left(app),[],'Changes');
    await openView(app,'Browser');
    await at('.browser:visible .address').waitFor();
    assert.deepEqual(await left(app),[],'Browser');
    assert.equal(await at('.note-bar:visible').count(),0,'an empty bar stays in the browser');

    // On again without a restart.
    await turn(page,app,true);
    await openView(app,'Files');
    await openFile(app,'Mobile.png');
    await at('#docFiles .review-count').waitFor();
    await at('#docFiles .picture-frame img:visible').click({position:{x:60,y:60}});
    await at('#docFiles .review-thread').waitFor();
    await page.close();
  }

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('Comments go away with their switch, nothing that the user wrote is lost, and a canvas brings its own places.');
})().catch(async error => {
  console.error(error);
  await failed?.();
  process.exit(1);
});
