// A recording as a comment in the app: on words of the chat and on a line of a file. It goes at once or with the next message, as
// sound or as its text, and nothing that the user said gets lost. The answer to a question takes a recording and an emoji too. Chromium plays a microphone, and Circus Core is a fake.
//   SHOTS=/tmp/shots node checks/voice-comment.cjs
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const {wav} = require('./lib/wav.cjs');
const FOLDER = '/home/ada/shop',WORDS = 'Look at the errors first',DRAFT = 'Keep me';
const SENTENCE = 'Yearly costs fell.',REPLY = `${SENTENCE} See [the payment](src/pay.js:3).`;

/** Runs in the page: a service that turns speech into text. */
function useVoice() {
  const openai = {id:'openai',name:'OpenAI',about:'',isReady:true,model:'gpt-transcribe',models:[{id:'gpt-transcribe',name:'GPT Transcribe',hour:.27}]};
  window.nextText = [];
  window.told = {settings:{instructions:'',summaries:{enabled:true,prompt:null,part_size:10,agents:{}}}};
  window.runCommand = ([name,action]) => {
    if (name !== 'voice') return undefined;
    if (action === 'speech') return {isOn:false,speed:1,chats:'open',models:[],here:[],services:[]};
    return action === 'credit' ? {services:[]} : {used:'openai',models:[],services:[openai]};
  };
  window.transcribe = async () => {
    await new Promise(resolve => setTimeout(resolve,400));
    return nextText.shift() ?? {text:'Look at the errors first'};
  };
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
  const page = await (await browser.newContext({viewport:{width:1400,height:850},permissions:['microphone']})).newPage(),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.stack));
  await page.addInitScript(useVoice);
  const shot = async name => {if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/voice-comment-${name}.png`})};
  const disk = createDisk(FOLDER,{'src/pay.js':'let a;\nlet b;\nlet price;\nlet d;\n'});
  // The host answers with this file in place of each recording.
  disk.write('/home/ada/recordings/a (1).wav',wav(1));
  const talk = [{from_user:true,text:'Hello'},{from_user:false,text:REPLY}];
  await openWithDisks(page,{disks:{'':disk},talks:{talk,other:[...talk]}});
  await openChat(page,{title:'Other',session:'other',folder:FOLDER});
  await openChat(page,{title:'Talk',session:'talk',folder:FOLDER});
  const app = appOf(page),at = selector => app.locator(selector);
  const words = at('#chat .reply .response p').first();
  await words.waitFor();
  const hears = audio => page.evaluate(audio => tell('talk',{sessionUpdate:'session_info_update',_meta:{'app.circus/audio':audio}}),audio);
  const prompts = () => page.evaluate(() => messages.map(({message}) => message?.message).filter(message => message?.method === 'session/prompt').map(({params}) => params.prompt));
  const prompted = async count => {
    await page.waitForFunction(count => messages.filter(({message}) => message?.message?.method === 'session/prompt').length === count,count);
    return (await prompts()).at(-1);
  };
  const inChat = at('.feedback-popup:not(.review-thread)'),inFile = at('#docFiles .review-thread');
  const row = popup => popup.locator('.sound-row'),mic = popup => popup.locator('[data-act=voice]');
  async function selectWord(modifier) {
    // The user scrolls up, or else the chat goes on to its last message while the players load.
    const chat = await at('#chat').boundingBox();
    await page.mouse.move(chat.x + 20,chat.y + chat.height / 2);
    await page.mouse.wheel(0,-3000);
    await page.waitForFunction(place => {
      const top = place.getBoundingClientRect().top,isStill = window.lastTop === top;
      window.lastTop = top;
      return top > 0 && isStill;
    },await words.elementHandle(),{polling:150});
    const box = await words.boundingBox();
    if (modifier) {
      await page.keyboard.down(modifier);
      await page.mouse.click(box.x + 15,box.y + 12);
      await page.keyboard.up(modifier);
    } else await page.mouse.dblclick(box.x + 15,box.y + 12);
    await inChat.waitFor();
  }
  async function selectSentence(modifier,reverse) {
    const box = await words.boundingBox();
    const [left,right,y] = await words.evaluate((paragraph,length) => {
      const range = document.createRange(),origin = paragraph.getBoundingClientRect();
      range.setStart(paragraph.firstChild,0);
      range.setEnd(paragraph.firstChild,length);
      const rect = range.getBoundingClientRect();
      return [rect.left - origin.left + 1,rect.right - origin.left,rect.top - origin.top + rect.height / 2];
    },SENTENCE.length);
    await page.mouse.move(box.x + (reverse ? right : left),box.y + y);
    if (modifier) await page.keyboard.down(modifier);
    await page.mouse.down();
    await page.mouse.move(box.x + (reverse ? left : right),box.y + y,{steps:8});
    await page.mouse.up();
    if (modifier) await page.keyboard.up(modifier);
    await inChat.waitFor();
    assert.deepEqual(await words.evaluate(() => [...CSS.highlights.get('feedback-active')].map(String)),[SENTENCE]);
  }
  async function record(popup) {
    await mic(popup).click();
    await row(popup).locator('.time').getByText(/0:0[1-9]/).waitFor();
  }

  // The recording goes at once with the words that it is about, and the draft stays.
  await hears(true);
  await at('#dictate').waitFor();
  await at('#input').fill(DRAFT);
  const field = inChat.locator('textarea'),write = inChat.locator('[data-act=comment]');
  for (const width of [1400,680]) {
    await page.setViewportSize({width,height:850});
    await selectWord('Shift');
    assert.ok(await field.evaluate(node => node === document.activeElement));
    await page.keyboard.type('Keep this text');
    await record(inChat);
    await mic(inChat).click();
    await inChat.locator('.attachment-shelf .thumbnail').waitFor();
    assert.equal(await field.inputValue(),'Keep this text');
    await page.keyboard.press('Escape');
    await inChat.waitFor({state:'hidden'});
    await selectWord('Control');
    await row(inChat).locator('.time').getByText(/0:0[1-9]/).waitFor();
    await write.click();
    await page.keyboard.type('Write while recording');
    await mic(inChat).click();
    await inChat.locator('.attachment-shelf .thumbnail').waitFor();
    assert.equal(await field.inputValue(),'Write while recording');
    await page.keyboard.press('Escape');
    await inChat.waitFor({state:'hidden'});
    await selectSentence('Shift',false);
    assert.ok(await field.evaluate(node => node === document.activeElement));
    await page.keyboard.type('On the whole sentence');
    assert.equal(await field.inputValue(),'On the whole sentence');
    await page.keyboard.press('Escape');
    await inChat.waitFor({state:'hidden'});
    await selectSentence('Control',true);
    await row(inChat).locator('.time').getByText(/0:0[1-9]/).waitFor();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await inChat.waitFor({state:'hidden'});
    await selectSentence();
    assert.equal(await field.isVisible(),false);
    assert.equal(await row(inChat).isVisible(),false);
    await page.keyboard.press('Escape');
    await inChat.waitFor({state:'hidden'});
    assert.deepEqual(await prompts(),[]);
  }
  // Refusing the microphone leaves the comment open. The retry uses the real test device.
  await words.evaluate(() => {
    const devices = navigator.mediaDevices,open = devices.getUserMedia;
    devices.getUserMedia = async () => {
      devices.getUserMedia = open;
      throw new DOMException('Denied','NotAllowedError');
    };
  });
  await selectWord('Control');
  await row(inChat).locator('.note',{hasText:'microphone'}).waitFor();
  await row(inChat).getByRole('button',{name:'Try again'}).click();
  await row(inChat).locator('.time').getByText(/0:0[1-9]/).waitFor();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await inChat.waitFor({state:'hidden'});
  assert.deepEqual(await prompts(),[]);
  await page.setViewportSize({width:1400,height:850});
  await selectWord();
  const selection = () => words.evaluate(() => getSelection().toString().trim());
  assert.equal(await selection(),'Yearly');
  await words.click({position:{x:105,y:12},modifiers:['Shift']});
  assert.ok((await selection()).startsWith('Yearly costs'));
  assert.equal(await field.isVisible(),false);
  await page.keyboard.press('Escape');
  await selectWord();
  await shot('menu');
  await record(inChat);
  await shot('recording');
  assert.equal(await mic(inChat).getAttribute('aria-pressed'),'true');
  // Who speaks sees no empty field. Comment opens and closes it, and the recording goes on.
  assert.equal(await field.isVisible(),false,'an empty field stands next to the recording');
  assert.equal(await write.getAttribute('aria-pressed'),null);
  await write.click();
  assert.ok(await field.evaluate(field => field === document.activeElement),'the user cannot write next to the recording');
  await write.click();
  await field.waitFor({state:'hidden'});
  assert.equal(await mic(inChat).getAttribute('aria-pressed'),'true');
  const chatBox = await at('#chat').boundingBox();
  await page.mouse.click(chatBox.x + chatBox.width / 2,chatBox.y + chatBox.height - 20);
  assert.ok(await row(inChat).isVisible(),'a press in the chat ended the recording');
  await at('#dictate').click();
  assert.equal(await at('#dictation').isVisible(),false,'two recordings at the same time');
  await inChat.locator('[data-act=send]').click();
  await inChat.waitFor({state:'hidden'});
  let prompt = await prompted(1);
  assert.deepEqual(prompt.map(({type}) => type),['text','audio']);
  assert.match(prompt[0].text,/Yearly/);
  assert.equal(await at('#input').inputValue(),DRAFT);
  const last = at('#chat .turn').last();
  await last.locator('.bubble audio').waitFor();
  await last.locator('.transcript em').getByText(WORDS).waitFor();
  await shot('sent');

  // Escape discards only the recording. The second press of the microphone keeps it, next to a text.
  await selectWord('Control');
  await row(inChat).locator('.time').getByText(/0:0[1-9]/).waitFor();
  await page.keyboard.press('Escape');
  await row(inChat).waitFor({state:'hidden'});
  assert.ok(await field.isVisible(),'the discarded recording took the field away');
  assert.ok(await inChat.locator('[data-act=save]').isDisabled(),'a discarded recording is still there');
  await record(inChat);
  await mic(inChat).click();
  await row(inChat).waitFor({state:'hidden'});
  await inChat.locator('.attachment-shelf .thumbnail').waitFor();
  assert.equal(await field.isVisible(),false);
  await inChat.locator('.attachment-shelf .thumbnail').hover();
  await shot('only-voice');
  const [popupBox,wordsBox,areaBox] = await Promise.all([inChat,words,at('#chat')].map(place => place.boundingBox()));
  assert.ok(popupBox.y >= areaBox.y,'the window lies under the title bar');
  assert.ok(popupBox.y >= wordsBox.y + wordsBox.height - 4 || popupBox.y + popupBox.height <= wordsBox.y + 4,'the window covers its words');
  await write.click();
  await field.fill('And this');
  await shot('kept');
  await inChat.locator('textarea').press('Enter');
  await at('[data-click=toggle]').click();
  assert.match(await at('.feedback-item .jump-note').last().textContent(),/And this · Voice message/);
  assert.equal((await prompts()).length,1,'a saved comment went to the agent');

  // The same on a line of a file. The recording ends with the chat that leaves the screen, and stays in its comment.
  await words.locator('a').click();
  await at('#docFiles .review-page:not([hidden]) [data-row="2"] .number').click();
  await record(inFile);
  await shot('file');
  const goTo = name => page.locator('#projects .row.topic').filter({hasText:name}).locator('.primary').click();
  await goTo('Other');
  await at('#paneTitle').filter({hasText:'Other'}).waitFor();
  await goTo('Talk');
  await at('#paneTitle').filter({hasText:'Talk'}).waitFor();
  await inFile.locator('.attachment-shelf .thumbnail').waitFor();
  await inFile.locator('[data-act=save]').click();
  await inFile.waitFor({state:'hidden'});
  assert.equal(await at('.feedback-item .jump-note').count(),2);
  await at('#input').focus();
  await page.keyboard.press('Enter');
  prompt = await prompted(2);
  assert.deepEqual(prompt.map(({type}) => type),['text','audio','text','audio']);
  assert.match(prompt[0].text,/Keep me[^]*And this/);
  assert.match(prompt[2].text,/pay\.js/);
  const both = at('#chat .turn').last();
  await both.locator('.transcript em').nth(1).waitFor();
  const parts = await both.locator('.bubble').evaluate(bubble => [...bubble.children].flatMap(part =>
    part.matches('.transcripts') ? 'text' : part.querySelector('audio,.reply-embed') ? 'sound' : []));
  assert.deepEqual(parts,['sound','text','sound','text'],'a text is not below its recording');
  await shot('both');

  // An agent that does not hear gets the words. Without them nothing goes, and the recording stays in the window.
  await hears(false);
  await selectWord();
  await page.evaluate(() => {nextText.push({error:'No credit left'})});
  await record(inChat);
  await page.keyboard.press('Control+Enter');
  await row(inChat).getByText('Transcribing…').waitFor();
  await row(inChat).getByText('No credit left').waitFor();
  await shot('failed');
  assert.equal((await prompts()).length,2,'a comment without its words went to the agent');
  // The chat draws a new message a moment after the agent gets it. Until then the last turn is the one before.
  const deaf = at('#chat .turn').nth(await at('#chat .turn').count());
  await row(inChat).getByRole('button',{name:'Try again'}).click();
  await inChat.waitFor({state:'hidden'});
  prompt = await prompted(3);
  assert.deepEqual(prompt.map(({type}) => type),['text']);
  assert.match(prompt[0].text,/Yearly[^]*\n\nLook at the errors first$/);
  // Files leaves one column. The comment keeps the selected words on screen until the reader goes to the recording.
  await deaf.waitFor();
  await shot('before-jump');
  await at('#jump').click();
  await at('.reading-return').waitFor();
  await deaf.locator('.bubble audio').waitFor();
  await deaf.locator('.transcript em').getByText(WORDS).waitFor();
  await shot('deaf');

  // The message has two open questions. A recording alone has its sign in the text, a notice names the question of the chosen field,
  // and Send gives only the recording to the agent.
  await hears(true);
  await page.evaluate(text => say('talk',text),['There are two ways.','The second one is faster.','```question\nWhich way?\n- Ledger\n- Webhook\n```','```question\nWhen?\n```'].join('\n\n'));
  const ways = at('#chat .reply .response').filter({hasText:'There are two ways.'});
  const inAnswer = ways.locator('.annotations:not([hidden])');
  await ways.locator('.ask').nth(1).waitFor();
  async function selectLine(words) {
    const line = ways.getByText(words);
    await line.scrollIntoViewIfNeeded();
    await line.click({clickCount:3});
    await inChat.waitFor();
  }
  await ways.locator('.answer-input').first().click();
  await selectLine('There are two ways.');
  await record(inChat);
  await shot('for-answer');
  await inChat.getByRole('button',{name:'Add annotation'}).click();
  await at('.toast').getByText('Added to your answer: Which way?').waitFor();
  await inAnswer.getByText('1 annotation').waitFor();
  const tag = ways.locator('.quote-tag');
  assert.equal(await tag.locator('svg').count(),1,'a recording has no sign in the text');
  assert.match(await tag.getAttribute('title'),/Voice message/);
  await shot('in-answer');
  assert.equal((await prompts()).length,3,'a comment for the answer went to the agent');
  await tag.click();
  await inChat.locator('[data-act=send]').click();
  prompt = await prompted(4);
  assert.deepEqual(prompt.map(({type}) => type),['text','audio']);
  assert.match(prompt[0].text,/two ways/);
  await inAnswer.waitFor({state:'detached'});
  assert.equal(await ways.locator('.ask').count(),2,'a comment ended the questions');
  assert.match(await tag.getAttribute('class'),/sent/);
  // Ctrl+Enter does the same as Send.
  await selectLine('The second one is faster.');
  await record(inChat);
  // One that the agent refuses goes back to the message field, as each message.
  await page.evaluate(() => {window.fails = 'No connection'});
  await page.keyboard.press('Control+Enter');
  await at('.draft-shell').getByText('The second one is faster.').first().waitFor();
  await at('.draft-shell audio').first().waitFor({state:'attached'});
  assert.equal(await inAnswer.count(),0);
  await shot('not-sent');
  await page.evaluate(() => {window.fails = ''});
  await selectLine('The second one is faster.');
  await record(inChat);
  await page.keyboard.press('Control+Enter');
  prompt = await prompted(6);
  assert.deepEqual(prompt.map(({type}) => type),['text','audio']);
  assert.equal(await inAnswer.count(),0);
  await shot('alone');

  // The field of a question has the microphone and the buttons of the message field. Send during a recording takes it along.
  const draft = await at('#input').inputValue(),when = ways.locator('.ask').nth(1),answer = when.locator('.answer-input');
  await ways.locator('.ask').first().getByText('Ledger').click();
  await when.getByRole('button',{name:'Emoji and GIFs'}).click();
  await at('.emoji-picker [data-sign="😀"]').first().click();
  await page.waitForFunction(field => field.value === '😀',await answer.elementHandle());
  assert.ok(await answer.evaluate(field => field === document.activeElement),'the answer lost the focus');
  assert.equal(await at('#input').inputValue(),draft,'the emoji went into the message field');
  const micOfAnswer = when.getByRole('button',{name:'Record a voice message'}),take = when.locator('.sound-row');
  // Escape discards only the recording.
  await micOfAnswer.click();
  await take.locator('.time').getByText(/0:0[1-9]/).waitFor();
  await page.keyboard.press('Escape');
  await take.waitFor({state:'hidden'});
  assert.equal(await when.locator('.thumbnail').count(),0,'a discarded recording is in the answer');
  assert.equal(await answer.inputValue(),'😀');
  await micOfAnswer.click();
  await take.locator('.time').getByText(/0:0[1-9]/).waitFor();
  await shot('answer');
  await at('#chat').getByRole('button',{name:'Send 2 answers'}).click();
  prompt = await prompted(7);
  assert.deepEqual(prompt.map(({type}) => type),['text','audio']);
  assert.match(prompt[0].text,/Ledger[^]*😀/);

  // A field that holds only text gets the words of the recording, also when the user goes to another page meanwhile.
  await page.keyboard.press('Control+,');
  const openSection = name => page.getByRole('button',{name,exact:true}).click();
  await openSection('Instructions');
  const rules = at('.settings-page textarea'),dictate = at('.settings-page').getByRole('button',{name:'Dictate'}),spoken = at('.settings-page .sound-row');
  const has = text => page.waitForFunction(([field,text]) => field.value === text,[own,text]);
  await rules.fill('Be short.');
  const own = await rules.elementHandle();
  await dictate.click();
  await spoken.locator('.time').getByText(/0:0[1-9]/).waitFor();
  await shot('dictation');
  await page.keyboard.press('Enter');
  await has(`Be short. ${WORDS}`);
  assert.ok(await rules.evaluate(field => field === document.activeElement),'the field lost the focus');
  await rules.fill('');
  await dictate.click();
  await spoken.locator('.time').getByText(/0:0[1-9]/).waitFor();
  await page.keyboard.press('Escape');
  await spoken.waitFor({state:'hidden'});
  assert.equal(await rules.inputValue(),'');
  await dictate.click();
  await spoken.locator('.time').getByText(/0:0[1-9]/).waitFor();
  await openSection('Work summaries');
  await has(WORDS);
  assert.equal((await prompts()).length,7,'a dictation went to the agent');
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('A recording is a comment on words and on lines, at once and later, as sound and as text, also next to open questions and as their answer. A field for text gets its words.');
})().catch(error => {console.error(error);process.exitCode = 1;process.exit()});
