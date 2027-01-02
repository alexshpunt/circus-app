// The transcripts of voice messages: an agent that hears gets the recording and only the user reads the text, another
// agent gets only the text, and the page of the settings chooses who makes it. Circus Core is a fake.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const {reload} = require('./lib/native.cjs');
const FOLDER = '/home/ada/shop',WORDS = 'Look at the errors first';

/** Half a second in the format of the recorder. */
function silence() {
  const bytes = Buffer.alloc(44 + 16000);
  bytes.write('RIFF',0);
  bytes.writeUInt32LE(36 + 16000,4);
  bytes.write('WAVEfmt ',8);
  bytes.writeUInt32LE(16,16);
  bytes.writeUInt16LE(1,20);
  bytes.writeUInt16LE(1,22);
  bytes.writeUInt32LE(16000,24);
  bytes.writeUInt32LE(32000,28);
  bytes.writeUInt16LE(2,32);
  bytes.writeUInt16LE(16,34);
  bytes.write('data',36);
  bytes.writeUInt32LE(16000,40);
  return bytes;
}

/** Runs in the page. Its state stays after a reload, like the files of Circus Core. */
function useVoice() {
  const kept = JSON.parse(sessionStorage.getItem('voice')) ?? {used:'nobody',
    models:[{id:'small',name:'Small model',about:'For the check.',megabytes:100,isReady:false}],
    services:[{id:'openai',name:'OpenAI',about:'With your key.',keyPage:'example.com',models:[{id:'gpt-transcribe',name:'GPT Transcribe',hour:.27}],isReady:false},
      {id:'server',name:'Own server',about:'Yours.',isReady:false}]};
  window.voiceRuns = [];
  window.transcribed = 0;
  window.nextText = [];
  const find = id => [...kept.models,...kept.services].find(source => source.id === id);
  const actions = {
    show() {},
    use(id) {kept.used = id},
    download(id) {find(id).isReady = true},
    forget(id) {
      find(id).isReady = false;
      if (kept.used === id) kept.used = 'nobody';
    },
    connect(id, ...options) {
      if (options.includes('wrong')) return 'OpenAI does not accept this key.';
      Object.assign(find(id),{isReady:true,model:options[options.indexOf('--model') + 1]});
    }
  };
  window.runCommand = ([name,action,...given]) => {
    if (name !== 'voice') return undefined;
    // The spoken messages have a page of their own.
    // A window asks at its start which readings this computer can play again.
    if (action === 'kept') return {ids:[]};
    if (action === 'speech') return {isOn:false,speed:1,chats:'open',models:[],here:[],services:[]};
    if (action === 'credit') {
      window.creditAsked = (window.creditAsked ?? 0) + 1;
      return window.credit ?? {services:[]};
    }
    if (!['show','turns'].includes(action)) voiceRuns.push([action,...given].join(' '));
    const error = actions[action](...given);
    sessionStorage.setItem('voice',JSON.stringify(kept));
    return error ? {error} : structuredClone(kept);
  };
  window.transcribe = async data => {
    if (!data.startsWith('UklGR')) return {error:'This is no recording'};
    transcribed++;
    await new Promise(resolve => setTimeout(resolve,400));
    await window.held;
    return nextText.shift() ?? {text:'Look at the errors first'};
  };
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
  const page = await (await browser.newContext({viewport:{width:1200,height:800},permissions:['microphone']})).newPage(),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  await page.addInitScript(useVoice);
  const shot = async name => {if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/transcript-${name}.png`})};
  const disk = createDisk(FOLDER,{}),talk = [{from_user:true,text:'Hello'},{from_user:false,text:'Hi'}],talks = {talk,other:[...talk]};
  await openWithDisks(page,{disks:{'':disk},talks});
  await openChat(page,{title:'Talk',session:'talk',folder:FOLDER});
  const app = appOf(page),at = (selector,options) => app.locator(selector,options),row = at('#dictation'),mic = at('#dictate');
  await at('#chat .reply').first().waitFor();
  const hears = audio => page.evaluate(audio => tell('talk',{sessionUpdate:'session_info_update',_meta:{'app.circus/audio':audio}}),audio);
  const prompts = () => page.evaluate(() => messages.map(({message}) => message?.message).filter(message => message?.method === 'session/prompt').map(({params}) => params.prompt));
  const next = result => page.evaluate(result => {nextText.push(result)},result);
  const count = () => page.evaluate(() => transcribed);
  async function record() {
    await mic.click();
    await at('#dictation .time').getByText('0:01').waitFor();
  }
  const send = async () => {
    await record();
    await page.keyboard.press('Enter');
  };

  // Nobody makes a text: no microphone for an agent that does not hear, and nothing below a recording for the other one.
  assert.equal(await mic.isVisible(),false);
  await hears(true);
  disk.write('/home/ada/recordings/a (1).wav',silence());
  await send();
  await at('#chat .bubble audio').waitFor();
  assert.equal(await count(),0,'a recording left the computer without a choice');
  assert.equal(await at('.transcript').count(),0);

  // The page of the settings.
  await page.locator('#foot').getByRole('button',{name:'Settings'}).click();
  await at('#sections').getByRole('button',{name:'Voice messages'}).click();
  const voice = at('#settings .voice'),by = voice.locator('[data-do=choose]'),form = voice.locator('form');
  const runs = () => at('#input').evaluate(() => top.voiceRuns);
  await voice.getByText('Small model').first().waitFor();
  assert.equal((await by.innerText()).trim().split('\n')[0],'Nobody');
  assert.equal(await by.isDisabled(),true,'there is nothing to choose yet');
  await voice.locator('[data-edit=openai]').click();
  await page.keyboard.press('Enter');
  await form.getByText('Paste the key.').waitFor();
  assert.deepEqual(await runs(),[],'an empty form reached Circus Core');
  await page.keyboard.type('wrong');
  await page.keyboard.press('Enter');
  await form.getByText('OpenAI does not accept this key.').waitFor();
  await shot('settings-wrong');
  const setCredit = value => at('#input').evaluate((_,value) => {top.credit = value},value);
  const billing = {id:'openai',page:'https://example.com/billing'};
  await setCredit({services:[{...billing,text:'OpenAI shows the balance only on its website.'}]});
  await form.locator('[name=key]').fill('right');
  await page.keyboard.press('Enter');
  await form.waitFor({state:'hidden'});
  // The first source is used at once, and the next one waits for a choice.
  await voice.getByText('Each new recording goes to OpenAI.').waitFor();
  // The credit comes with the key, and its failure leaves the rest of the page alone.
  const openai = voice.locator('[data-list=services] li').filter({hasText:'OpenAI'});
  await openai.getByText('only on its website').waitFor();
  assert.equal(await openai.getByRole('link',{name:'Open billing'}).getAttribute('href'),billing.page);
  assert.equal(await at('#input').evaluate(() => top.creditAsked),2,'only the opening of the page and the new key ask for the credit');
  await setCredit({error:'The computer does not answer.'});
  await voice.locator('[data-edit=openai]').click();
  await openai.getByRole('button',{name:'Cancel'}).click();
  await openai.getByText('The computer does not answer.').waitFor();
  await voice.locator('[data-download=small]').click();
  await voice.locator('[data-remove=small]').waitFor();
  assert.deepEqual((await runs()).slice(1),['connect openai --key right --model gpt-transcribe','use openai','download small']);
  await shot('settings');
  const choose = async name => {
    await by.click();
    await at('.pop.show .pop-row',{hasText:name}).click();
  };
  await choose('Nobody');
  await voice.getByText('Voice messages stay without text').waitFor();
  await choose('OpenAI');
  await voice.getByText('Each new recording goes to OpenAI.').waitFor();
  assert.deepEqual((await runs()).slice(-2),['use nobody','use openai']);
  await page.keyboard.press('Escape');
  await at('#input').waitFor();
  // An agent that does not hear gets only the words.
  await hears(false);
  await mic.waitFor();
  await record();
  await page.keyboard.press('Enter');
  await row.getByText('Transcribing…').waitFor();
  await shot('row');
  await row.waitFor({state:'hidden'});
  const last = at('#chat .turn').last();
  // The words come with the new turn. The turn before it has recordings too.
  await last.locator('.transcript em').getByText(WORDS).waitFor();
  await last.locator('audio').waitFor();
  await shot('deaf');
  assert.deepEqual((await prompts())[1],[{type:'text',text:WORDS}]);
  assert.equal(await at('#chat .turn').count(),3,'one message must be one turn');

  // A failure and an empty text leave the recording in the row, and nothing goes to the agent.
  await next({error:'No credit left'});
  await send();
  await row.getByText('No credit left').waitFor();
  await next({text:''});
  await page.keyboard.press('Enter');
  await row.getByText('No words in this recording.').waitFor();
  assert.equal((await prompts()).length,2);
  await shot('row-failed');
  await next({text:'Second try'});
  await page.keyboard.press('Enter');
  await row.waitFor({state:'hidden'});
  await at('.transcript em').getByText('Second try').waitFor();
  assert.deepEqual((await prompts())[2],[{type:'text',text:'Second try'}]);
  // The same words from the keyboard are no recording.
  await at('#input').fill('Second try');
  await page.keyboard.press('Enter');
  await at('#chat .turn').nth(4).waitFor();
  assert.equal(await at('#chat .turn').nth(4).locator('audio').count(),0,'typed words became a recording');

  // The chat opens again: each player and each text once, and nobody pays again.
  const paid = await count();
  await reload(page);
  await page.evaluate(() => playApp({op:'join'}));
  await openChat(page,{title:'Talk',session:'talk',folder:FOLDER});
  await at('#chat .turn').nth(4).waitFor();
  await at('.transcript em').getByText('Second try').waitFor();
  await at('#chat .bubble audio').nth(2).waitFor();
  assert.equal(await at('#chat .bubble audio').count(),3);
  assert.equal(await at('.transcript').count(),2);
  assert.equal(await at('#chat .turn').count(),5);
  assert.equal(await at('#chat .turn').nth(4).locator('audio').count(),0);
  assert.equal(await count(),0,'the chat asked for a text again');
  assert.ok(paid);
  await shot('reopened');

  // An agent that hears gets the recording at once. The text comes later, and Try again asks only for the text.
  await page.evaluate(() => {sessionStorage.setItem('transcripts','{}')});
  await hears(true);
  await next({error:'The service is away'});
  // The chat can draw the message late, so the text must not come before the check saw that it is on its way.
  await page.evaluate(() => {window.held = new Promise(resolve => {window.release = resolve})});
  const before = (await prompts()).length;
  await send();
  const heard = at('#chat .turn').nth(5);
  await heard.locator('audio').waitFor();
  await heard.getByText('Transcribing…').waitFor();
  await page.evaluate(() => release());
  await heard.getByText('The service is away').waitFor();
  await shot('failed');
  await heard.locator('[data-transcribe]').click();
  await heard.locator('.transcript em').getByText(WORDS).waitFor();
  await shot('heard');
  const sent = (await prompts()).slice(before);
  assert.deepEqual(sent.map(prompt => prompt.map(({type}) => type)),[['audio']],'the agent got the text or a second message');

  // The user goes to another chat while the text is made. The message arrives in its own chat.
  const goTo = async name => {
    await page.locator('#projects .row.topic').filter({hasText:name}).locator('.primary').click();
    await at('#paneTitle').filter({hasText:name}).waitFor();
  };
  await hears(false);
  const old = (await prompts()).length;
  const prompted = count => page.waitForFunction(count => messages.filter(({message}) => message?.message?.method === 'session/prompt').length === count,old + count);
  await openChat(page,{title:'Other',session:'other',folder:FOLDER});
  await at('#paneTitle').filter({hasText:'Other'}).waitFor();
  await goTo('Talk');
  await next({text:'From far away'});
  await send();
  await row.getByText('Transcribing…').waitFor();
  await goTo('Other');
  await prompted(1);
  assert.deepEqual((await prompts()).at(-1),[{type:'text',text:'From far away'}]);
  assert.equal(await at('#paneTitle').innerText(),'Other','the message took the user back to its chat');
  await goTo('Talk');
  await row.waitFor({state:'hidden'});
  await at('.transcript em').getByText('From far away').waitFor();
  // A failure waits in its chat, also when the user comes and goes without another try.
  await next({error:'The line is dead'});
  await send();
  await goTo('Other');
  await page.waitForTimeout(600);
  assert.equal(await row.isVisible(),false,'another chat has the recording');
  await goTo('Talk');
  await row.getByText('The line is dead').waitFor();
  await goTo('Other');
  await goTo('Talk');
  await shot('waits');
  assert.equal((await prompts()).length,old + 1);
  await next({text:'Now it works'});
  await row.getByRole('button',{name:'Try again'}).click();
  await prompted(2);
  await row.waitFor({state:'hidden'});
  await at('.transcript em').getByText('Now it works').waitFor();
  // A recording that still runs ends with the chat, so no microphone stays open.
  const texts = await count();
  await record();
  await goTo('Other');
  await goTo('Talk');
  await row.waitFor({state:'hidden'});
  assert.deepEqual([(await prompts()).length,await count()],[old + 2,texts],'a recording that nobody sent went away');
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('Voice messages have a transcript, and an agent that does not hear gets it as text.');
})().catch(error => {console.error(error);process.exitCode = 1;process.exit()});
