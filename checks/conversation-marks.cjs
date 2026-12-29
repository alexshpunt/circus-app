// During a voice conversation everything that the user marks goes to the agent at once: between the words before and the words
// after it, from an answer, a file, an extension and a web page. Chromium plays a recorded microphone, and Circus Core is a fake.
const assert = require('node:assert/strict');
const {writeFileSync,mkdtempSync,rmSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const {openView,openFile} = require('./lib/panel.cjs');
const watchVoiceAnswers = require('./lib/voice-answers.cjs');
const hostSites = require('./lib/site-host.cjs');
const readTalk = require('./lib/talk-lines.cjs');
const {wav,phrase,silence,microphone} = require('./lib/wav.cjs');
const FOLDER = '/home/ada/shop',SHOP = 'https://shop.example/',time = '2026-12-29T09:00:00.000Z';
const WHOLE = '<voice-conversation answer-with="hc voice say"/>',PIECE = '<voice-conversation answer-with="hc voice say" piece="the user may still speak"/>';
// When the user begins to speak, how long the three phrases are together, and when all is quiet again.
const SPEAKS_AT = 4,SPOKEN = 6.9,QUIET_AT = SPEAKS_AT + SPOKEN + 1.5;
// The page waits this long for the next line of a drawing.
const DRAWN_MS = 1200;

// It hears when a conversation begins and ends.
const PLAN = `export default function (circus) {
  const tab = circus.addTab({name:'Plan',icon:'file',open:() => tab.open()});
  tab.box.innerHTML = '<div class="plan" style="flex:1;padding:16px"><h2>Moving day</h2><ul><li>Pack the boxes</li><li>Rent a van</li></ul><p class="talk">Quiet</p></div>';
  circus.on('conversation',() => {tab.box.querySelector('.talk').textContent = circus.message.isTalking() ? 'Talking' : 'Quiet'});
}`;
const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"><rect width="400" height="200" fill="#4678c8"/></svg>';
const LIVE = '<title>Price calculator</title><p id="sum">Choose a plan</p><button id="pro">Pro</button><p style="height:120px">Prices are without tax.</p>';
const REPLY = ['The lamp stands in the hall.','![](lamp.svg)','```html live\n' + LIVE + '\n```','The last words stand here.'].join('\n\n');

let failed;
(async () => {
  const folder = mkdtempSync(join(tmpdir(),'conversation-marks-')),sound = join(folder,'microphone.wav');
  writeFileSync(sound,microphone(silence(SPEAKS_AT),phrase(),silence(.15),phrase(),silence(.15),phrase(),silence(600)));
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream',
    `--use-file-for-fake-audio-capture=${sound}%noloop`]});
  const context = await browser.newContext({viewport:{width:1500,height:900},permissions:['microphone','clipboard-read','clipboard-write'],reducedMotion:'reduce'});
  await context.route(SHOP + '**',route => route.fulfill({contentType:'text/html',body:'<!doctype html><title>Lantern Shop</title><h1>Lantern Shop</h1><p id="lead">Every lantern is made by hand.</p><button>Buy now</button>'}));
  const page = await context.newPage(),errors = [];
  page.setDefaultTimeout(12_000);
  page.on('pageerror',error => errors.push(error.stack));
  const warnings = [];
  page.on('console',message => {if (message.type() === 'warning') warnings.push(message.text())});
  const {sites} = await hostSites(context,page);
  const core = {used:'nobody',judge:'nobody',words:[]};
  await page.exposeFunction('runCommand',([name,action]) => {
    if (name !== 'voice') return {error:'Circus Core is too old for this.'};
    if (action === 'speak') return {data:wav(1).toString('base64'),mimeType:'audio/wav'};
    if (action === 'finished') return {isFinished:true};
    if (action === 'speech') return {isOn:true,speed:1,chats:'open',model:'m',voice:'v',here:[],services:[],models:[{id:'m',service:'openai',name:'Model',voices:[{id:'v',name:'Voice'}]}]};
    return {used:core.used,settings:{turns:{judge:core.judge,chime:false}},models:[],services:[{id:'openai',name:'OpenAI',models:[{id:'t',name:'T'}],isReady:true,model:'t'}]};
  });
  await page.exposeFunction('transcribe',() => ({text:core.words.shift() ?? ''}));
  const answered = await watchVoiceAnswers(page);
  await openWithDisks(page,{disks:{'':createDisk(FOLDER,{'plan.md':'# The plan\n\nEvery lamp gets a price tag today.\n\n- Check the stock\n','lamp.svg':PICTURE})},
    extensions:{plan:PLAN},talks:{talk:[{from_user:true,text:'Where is the lamp?',time},{from_user:false,text:REPLY,time}]}});
  await openChat(page,{title:'Talk',session:'talk',folder:FOLDER});
  await (await context.newCDPSession(page)).send('Runtime.evaluate',{expression:'0',userGesture:true});
  const app = appOf(page),at = (selector, options) => app.locator(selector,options),chat = at('#chat'),row = at('#call'),start = at('#send[data-action=wave]');
  const shot = async name => {if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/conversation-marks-${name}.png`})};
  failed = async () => {
    await shot('failed');
    console.error([...errors,...warnings].join('\n'));
  };
  async function until(what, ready, limit = 12_000) {
    for (const end = Date.now() + limit; Date.now() < end;) {
      if (await ready()) return;
      await page.waitForTimeout(50);
    }
    assert.fail(what);
  }
  const talked = async () => (await page.evaluate(() => messages.map(({message}) => message?.message).filter(message => message?.method === 'session/prompt').map(({params}) => params.prompt))).map(readTalk);
  const textOf = ({prompt}) => prompt.map(({type,text}) => text ?? type).join('\n\n');
  const count = async () => (await talked()).length;
  const tell = update => page.evaluate(update => window.tell('talk',update),update);
  const rests = async () => {
    await tell({sessionUpdate:'state_update',state:'idle',stopReason:'end_turn'});
    await page.waitForTimeout(400);
  };
  const answer = text => tell({sessionUpdate:'agent_message_chunk',messageId:'answer ' + text + Date.now(),content:{type:'text',text}});
  const works = () => tell({sessionUpdate:'state_update',state:'running'});
  const settings = async change => {
    await answered();
    Object.assign(core,change);
    for (const frame of page.frames()) await frame.evaluate(() => window.dispatchEvent(new Event('focus'))).catch(() => {});
    await answered();
  };
  async function draw(target, [x1,y1], [x2,y2]) {
    const box = await target.boundingBox(),place = (x, y) => [box.x + box.width * x,box.y + box.height * y];
    await page.mouse.move(...place(x1,y1));
    await page.mouse.down();
    await page.mouse.move(...place(x2,y2),{steps:5});
    await page.mouse.up();
  }
  async function begin() {
    await start.click();
    await row.locator('.note').getByText('Listening',{exact:true}).waitFor({state:'attached'});
    return Date.now();
  }
  const quiet = async began => page.waitForTimeout(Math.max(0,began + QUIET_AT * 1000 - Date.now()));
  const end = async () => {
    await row.locator('#endCall').click();
    await row.waitFor({state:'hidden'});
  };
  await chat.getByText('The last words stand here.').waitFor();
  await openView(app,'Plan');
  const tab = at('#docExtension-plan'),talk = tab.locator('.talk');

  // In the middle of a sentence the mark parts the recording. The agent gets the words before it, the mark, and the words
  // after it. This is the same with the words of a service, with a recording, and with a judge.
  await page.evaluate(() => tell('talk',{sessionUpdate:'session_info_update',_meta:{'app.circus/audio':true}}));
  for (const [name,change,hears] of [
    ['a recording',{used:'nobody',judge:'nobody'},true],
    ['a judge',{used:'openai',judge:'typesafe',words:['I like','this one.']},false],
    ['the agent',{used:'openai',judge:undefined,words:['I like','this one.']},false]
  ]) {
    await page.evaluate(audio => tell('talk',{sessionUpdate:'session_info_update',_meta:{'app.circus/audio':audio}}),hears);
    await settings(change);
    const first = await count(),shown = await chat.locator('.bubble:visible').count(),began = await begin();
    if (name === 'a recording') assert.equal(await talk.innerText(),'Talking','the extension does not know of the conversation');
    await tab.locator('.inspect').click();
    await page.waitForTimeout(began + (SPEAKS_AT + SPOKEN / 2) * 1000 - Date.now());
    await tab.locator('li',{hasText:'Rent a van'}).click();
    await until(`${name}: the three parts did not go`,async () => await count() === first + 3);
    const parts = (await talked()).slice(first),texts = parts.map(textOf);
    assert.ok(texts[1].startsWith(PIECE + '\n\n') && texts[1].includes('Rent a van'),`${name}: the second part is not the mark: ${texts[1]}`);
    assert.deepEqual([texts[0],texts[2]],hears ? [PIECE + '\n\naudio',WHOLE + '\n\naudio'] : [PIECE + '\n\nI like',(change.judge ? WHOLE : PIECE) + '\n\nthis one.'],name);
    assert.deepEqual(parts.map(({lines}) => lines.join()),['rules','',''],name);
    if (hears) {
      const lengths = [parts[0],parts[2]].map(({prompt}) => (Buffer.from(prompt.at(-1).data,'base64').length - 44) / 32000),all = lengths[0] + lengths[1];
      assert.ok(all > SPOKEN - .6 && all < SPOKEN + 1.6 && lengths[0] > 2 && lengths[1] > 2,'the parts have ' + lengths + ' s');
    }
    // The chat shows the three as one message, with one player and with the mark between the words.
    const spoken = hears ? ['Voice message','Voice message'] : ['I like','this one.'],joined = chat.locator('.bubble:visible').last();
    await until(`${name}: the mark does not stand between the words`,async () => {
      const lines = (await joined.innerText()).split('\n').map(line => line.trim()).filter(Boolean);
      return lines[0] === spoken[0] && lines.at(-1) === spoken[1] && lines.slice(1,-1).join().includes('Rent a van');
    });
    assert.equal(await chat.locator('.bubble:visible').count(),shown + 1,`${name}: the parts are messages of their own`);
    // The fake core keeps no recording that an agent hears.
    if (!hears) {
      await until(`${name}: the player does not have both recordings`,() => joined.locator('.joined-sound audio').evaluate(audio => audio.duration > 6));
      assert.equal(await joined.locator('audio:visible').count(),1);
    }
    await shot('joined-' + name.replaceAll(' ','-'));
    if (name === 'the agent') {
      await joined.hover();
      await chat.locator('.turn:has(.joined-sound)>.acts').last().getByTitle('Copy').click();
      await until('Copy has another order',async () => /^I like\n\n>[^]*Rent a van[^]*\n\nthis one\.$/.test(await page.evaluate(() => navigator.clipboard.readText())));
    }
    await answer('Fine.');
    await rests();
    await end();
    assert.equal(await talk.innerText(),'Quiet');
  }
  assert.equal(await chat.getByText('voice-conversation').count(),0,'the user sees the lines for the agent');

  // The next message that the user types tells that the conversation is over, and the one after it does not.
  const typed = async text => {
    const before = await count();
    await at('#input').fill(text);
    await page.keyboard.press('Enter');
    await until('the typed message did not go',async () => await count() === before + 1);
    await rests();
    return (await talked()).at(-1);
  };
  assert.deepEqual([(await typed('Thanks')).lines,(await typed('Bye')).lines],[['ended'],[]]);
  assert.equal(await chat.getByText('voice-conversation').count(),0,'the user sees that the conversation ended');

  // From now on nobody speaks after the first words. Each mark goes alone, and nobody presses a button for it.
  await settings({used:'openai',judge:undefined,words:['Look.']});
  const began = await begin();
  await quiet(began);
  const sent = async (what, act, ...words) => {
    const before = await count();
    await act();
    await until(`${what}: the mark did not go`,async () => await count() > before,6000);
    await page.waitForTimeout(300);
    assert.equal(await count(),before + 1,`${what}: more than one message`);
    const last = (await talked()).at(-1),text = textOf(last);
    for (const word of words) assert.ok(text.includes(word),`${what}: "${word}" is missing in ${text}`);
    assert.equal(await at('.annotations:visible').count(),0,`${what}: a comment is in the draft too`);
    return last;
  };
  const popup = at('.feedback-popup:visible');

  // Selected words wait for the user, because the user can select them to read or to copy.
  const before = await count();
  await chat.getByText('The last words stand here.').click({clickCount:3});
  await popup.waitFor();
  await page.waitForTimeout(DRAWN_MS + 500);
  assert.equal(await count(),before,'selected words went without a press');
  assert.equal(await popup.locator('[data-act=voice]').count(),0,'the microphone is there twice');
  await shot('menu');
  // The finger is enough: the user says the rest.
  await sent('the finger in the chat',() => popup.getByTitle('Point at this').click(),'The last words stand here.','👆');
  await popup.waitFor({state:'hidden'});
  await chat.getByText('The last words stand here.').first().click({clickCount:3});
  await popup.locator('[data-act=comment]').click();
  await popup.locator('textarea').fill('Shorter');
  await sent('the finger in the window',() => popup.getByTitle('Point at this').click(),'The last words stand here.','👆 Shorter');
  await chat.getByText('The last words stand here.').first().click({clickCount:3});
  await sent('a reaction in the chat',() => popup.locator('[data-act="👍"]').click(),'The last words stand here.','👍');
  await chat.getByText('The lamp stands in the hall.').click({clickCount:3});
  await sent('a comment in the chat',async () => {
    await popup.locator('[data-act=comment]').click();
    await popup.locator('textarea').fill('Which hall?');
    await shot('comment');
    await popup.locator('textarea').press('Enter');
  },'The lamp stands in the hall.','Which hall?');

  // A page in an answer: an element, and two lines that are one drawing.
  const live = chat.locator('.reply-embed[data-embed=page]:not([data-path])'),mockup = live.locator('iframe').contentFrame();
  await live.scrollIntoViewIfNeeded();
  await live.locator('.inspect').click();
  await sent('an element of a page in an answer',async () => {
    // The tool lies over the page.
    const {x,y} = await mockup.locator('#pro').boundingBox();
    await page.mouse.move(x + 6,y + 6);
    await page.mouse.click(x + 6,y + 6);
  },'Price calculator');
  await live.locator('.draw-view').click();
  await live.locator('.drawing').waitFor();
  await page.waitForTimeout(500);
  const drawing = await sent('a drawing in an answer',async () => {
    await draw(live.locator('iframe'),[.2,.4],[.5,.5]);
    await page.waitForTimeout(DRAWN_MS / 2);
    await draw(live.locator('iframe'),[.2,.7],[.5,.6]);
    await shot('drawing');
  },'Price calculator','2 lines');
  assert.equal(drawing.prompt.filter(({type}) => type === 'image').length,1,'the drawing has no picture');
  // Escape stops the pen, takes away the menu and stops the choice of an element. Only the next one ends the conversation.
  await page.keyboard.press('Escape');
  await until('Escape does not stop the pen',async () => await live.locator('.drawing').count() === 0);
  await chat.getByText('The lamp stands in the hall.').first().click({clickCount:3});
  await popup.waitFor();
  await page.keyboard.press('Escape');
  await popup.waitFor({state:'hidden'});
  await live.locator('.inspect').click();
  await live.locator('.inspect[aria-pressed=true]').waitFor();
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await live.locator('.inspect[aria-pressed=false]').waitFor();
  assert.equal(await row.isVisible(),true,'Escape of a tool ended the conversation');

  // A file.
  await openView(app,'Files');
  await openFile(app,'plan.md');
  const files = at('#docFiles');
  await files.locator('.inspect').click();
  // Words of a file, with the finger.
  await files.locator('.inspect').click();
  await files.getByText('Every lamp gets').click({clickCount:3});
  await sent('the finger in a file',() => popup.getByTitle('Point at this').click(),'plan.md','Every lamp gets','👆');
  await files.locator('.inspect').click();
  await sent('an element of a file',() => files.getByText('Check the stock').click(),'plan.md','Check the stock');
  await files.locator('.draw-view').click();
  await sent('a drawing in a file',() => draw(files.locator('p',{hasText:'Every lamp gets'}),[.1,.2],[.3,.9]),'plan.md');
  // A line that the user takes back at once is no message.
  const kept = await count();
  await draw(files.locator('p',{hasText:'Every lamp gets'}),[.4,.2],[.5,.9]);
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(DRAWN_MS + 600);
  assert.equal(await count(),kept,'a line that the user took back went to the agent');
  await files.locator('.draw-view').click();

  // The tab of an extension, which does nothing for the comments.
  await openView(app,'Plan');
  await tab.locator('.inspect').click();
  await sent('an element of an extension',() => tab.locator('li',{hasText:'Pack the boxes'}).click(),'Plan tab','Pack the boxes');
  await tab.locator('.draw-view').click();
  await sent('a drawing on an extension',() => draw(tab.locator('.plan'),[.1,.5],[.3,.7]),'Plan tab');
  await tab.locator('.draw-view').click();

  // A web page.
  await openView(app,'Browser');
  await page.keyboard.type(SHOP);
  await page.keyboard.press('Enter');
  const web = selector => at('.browser:visible ' + selector);
  await until('the tools wait for the page',() => web('.inspect').isEnabled());
  const site = sites.get(1).page;
  await web('.inspect').click();
  await sent('an element of a web page',async () => {
    const box = await site.locator('button').boundingBox();
    await site.mouse.move(box.x + 8,box.y + 8);
    await site.mouse.click(box.x + 8,box.y + 8);
  },SHOP,'Buy now');
  await web('[data-tool=pen]').click();
  await web('.site-page.drawing .site-picture').waitFor();
  await sent('a drawing on a web page',() => draw(web('.site-stage'),[.1,.3],[.3,.5]),SHOP);
  await shot('web');

  // An agent that works hears at once that the conversation is over.
  await works();
  const busy = await count();
  await end();
  await until('the agent does not know that the conversation is over',async () => await count() === busy + 1);
  assert.ok(textOf((await talked()).at(-1)).includes('The user ended the voice conversation'));
  await page.waitForTimeout(300);
  await shot('ended');
  await rests();
  assert.deepEqual((await typed('And now?')).lines,[]);

  // After the conversation there is no finger, and a mark waits for the message again.
  await chat.getByText('The lamp stands in the hall.').first().click({clickCount:3});
  await popup.waitFor();
  assert.equal(await popup.getByTitle('Point at this').count(),0,'the finger is there without a conversation');
  await page.keyboard.press('Escape');
  await openView(app,'Plan');
  await tab.locator('.inspect').click();
  const after = await count();
  await tab.locator('li',{hasText:'Rent a van'}).click();
  await tab.locator('.review-thread').waitFor();
  await page.waitForTimeout(DRAWN_MS + 300);
  assert.equal(await count(),after);
  assert.deepEqual(errors,[]);
  await browser.close();
  rmSync(folder,{recursive:true});
  console.log('During a conversation each mark goes at once, between the words around it, from the chat, files, extensions and web pages.');
})().catch(async error => {
  console.error(error);
  await failed?.();
  process.exit(1);
});
