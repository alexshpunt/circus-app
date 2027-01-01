// The three dots of a chat: its own voice and its own transcriber, which leave the other chats as they are.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openChat,openWithDisks} = require('./lib/disk-app.cjs');
const watchVoiceAnswers = require('./lib/voice-answers.cjs');
const giveVoice = require('./lib/user-voice.cjs');
const {wav} = require('./lib/wav.cjs');
const FOLDER = '/home/ada/shop',WAV = wav(5).toString('base64');

function createVoice() {
  const voices = names => names.map(name => ({id:name.toLowerCase(),name}));
  const speech = {isOn:true,model:'turbo',voice:'nikolay',speed:1,file:'voice.json',here:[{id:'local',name:'Local 3',about:'Many languages.',megabytes:9,isReady:true}],
    models:[{id:'local',service:'here',name:'Local 3',about:'Many languages.',voices:voices(['Male 1','Female 1','Female 2'])},
      {id:'turbo',service:'openrouter',name:'ElevenLabs v4 Turbo',minute:.03,voices:voices(['Nikolay','Marina','Sarah','Jessica','George','Liam','Ann','Bob'])}],
    services:[{id:'openrouter',name:'OpenRouter',isReady:true},{id:'openai',name:'OpenAI',isReady:false},{id:'server',name:'Own server',isReady:false}]};
  const texts = {used:'openai',models:[{id:'small',name:'Small model',about:'For the check.',megabytes:9,isReady:true}],
    services:[{id:'openai',name:'OpenAI',model:'gpt',models:[{id:'gpt',name:'GPT Transcribe',hour:.27}],isReady:true},{id:'server',name:'Own server',isReady:false}]};
  const voice = {speech,texts,made:[]};
  voice.run = ([,action,...words]) => {
    const option = name => words.includes('--' + name) ? words[words.indexOf('--' + name) + 1] : undefined;
    if (action === 'speak') {
      if (voice.problem) return {error:voice.problem};
      voice.made.push([words.at(-1),option('model'),option('voice')]);
      return {data:WAV,mimeType:'audio/wav'};
    }
    if (action === 'speech') {
      if (words.includes('--off')) speech.isOn = false;
      if (words.includes('--on')) speech.isOn = true;
      return structuredClone(speech);
    }
    return structuredClone(texts);
  };
  return voice;
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
  const page = await (await browser.newContext({viewport:{width:1200,height:800},permissions:['microphone']})).newPage(),errors = [],voice = createVoice(),heard = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  await page.exposeFunction('runCommand',voice.run);
  // While this is a promise, the text of a recording is not there yet.
  let textComes;
  await page.exposeFunction('transcribe',async (data, by) => {
    heard.push(by ?? 'settings');
    await textComes;
    return {text:'Look at the errors first'};
  });
  const shot = async name => {if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/chat-voice-${name}.png`})};
  const talk = [{from_user:true,text:'Build it',time:'2026-12-28T10:00:00Z'},{from_user:false,text:'It is ready.',time:'2026-12-28T10:00:00Z'}];
  const answered = await watchVoiceAnswers(page);
  await openWithDisks(page,{disks:{'':createDisk(FOLDER,{})},talks:{shop:talk,news:talk}});
  await openChat(page,{title:'News',session:'news',folder:FOLDER});
  await openChat(page,{title:'Shop',session:'shop',folder:FOLDER});
  const app = appOf(page),at = (selector, options) => app.locator(selector,options),side = page.locator('#projects');
  const dots = at('#chatOptions'),card = at('.chat-options'),menu = at('.pop.choice.show'),rows = menu.locator('.pop-list .pop-row');
  const field = name => card.getByRole('button',{name,exact:true}),note = name => card.locator('.chat-field').filter({hasText:name}).locator('small');
  const until = async (what, test) => {
    for (let tries = 0; tries < 60; tries++) {
      if (await test()) return;
      await page.waitForTimeout(100);
    }
    assert.fail(what);
  };
  // The card paints again when the settings arrive.
  const shows = async (name, value, below) => {
    const now = async () => [await field(name).locator('.settings-value>span').first().innerText(),await note(name).innerText()].join(' | ');
    await until(`${name} does not show ${value}, ${below}`,async () => await now() === `${value} | ${below}`);
  };
  const row = name => rows.filter({has:page.locator('.name',{hasText:new RegExp(`^${name}$`)})});
  const tab = name => menu.locator('.tabs').getByText(name,{exact:true});
  let count = 0;
  /** An agent says it in a conversation, and Circus makes the sound with this voice. */
  const saysWith = async (session, ...who) => {
    const text = `Message ${++count}.`,wasOpen = await card.isVisible();
    if (wasOpen) {
      await page.keyboard.press('Escape');
      await card.waitFor({state:'hidden'});
    }
    await giveVoice(app);
    await at('#send[data-action=wave]').click();
    await at('#call').waitFor();
    await page.evaluate(([session,data]) => window.addEntry(session,'speech',data),[session,{id:`m${count}`,text}]);
    await until(`${text} has no sound`,() => voice.made.some(([made]) => made === text));
    assert.deepEqual(voice.made.find(([made]) => made === text).slice(1),who);
    await page.keyboard.press('Escape');
    await at('#call').waitFor({state:'hidden'});
    if (wasOpen) await dots.click();
  };
  const open = async name => {
    await side.locator('.row.topic').filter({hasText:name}).locator('.primary').click();
    await at('#paneTitle').filter({hasText:name}).waitFor();
  };

  // Until the chat is loaded, the window shows the one before it with the same buttons.
  await at('#paneTitle').filter({hasText:'Shop'}).waitFor();
  // A chat without a choice of its own follows the settings.
  await dots.click();
  await shows('Voice','Nikolay','As in Settings · $0.03 per minute');
  await shows('Transcribed by','GPT Transcribe','As in Settings · $0.27 per hour');
  await shot('card');

  // An agent can choose a voice and a model that no menu has. They work, so the card does not call them gone.
  await answered();
  Object.assign(voice.speech,{voice:'olga'}).models[1].isOpen = true;
  voice.texts.services[0].model = 'gpt-next';
  await dots.click();
  await dots.click();
  await shows('Voice','olga','As in Settings · $0.03 per minute');
  await shows('Transcribed by','gpt-next','As in Settings');
  await answered();
  voice.speech.voice = 'nikolay';
  voice.texts.services[0].model = 'gpt';
  await dots.click();
  await dots.click();
  await shows('Voice','Nikolay','As in Settings · $0.03 per minute');
  await shows('Transcribed by','GPT Transcribe','As in Settings · $0.27 per hour');
  await saysWith('shop',undefined,undefined);

  // The menu opens at the voice in use. A sample sounds without a choice, and a second press stops it.
  await field('Voice').click();
  assert.equal(await menu.locator('.tabs .chosen').innerText(),'ElevenLabs v4 Turbo');
  assert.equal(await menu.locator('.pop-list .chosen .name').innerText(),'As in Settings');
  assert.equal(await menu.locator('.listen:visible').count(),0);
  await row('Marina').hover();
  assert.equal(await menu.locator('.foot').innerText(),'OpenRouter · $0.03 per minute');
  await row('Marina').getByTitle('Listen to Marina').click();
  await row('Marina').getByTitle('Stop').click();
  await row('Marina').getByTitle('Listen to Marina').waitFor();
  assert.deepEqual(voice.made.at(-1).slice(1),['turbo','marina']);
  await shot('voices');

  // A failure tells its reason where the user looks, and another try is possible.
  voice.problem = 'OpenRouter has no credit left.';
  await row('Marina').getByTitle('Listen to Marina').click();
  await menu.locator('.foot').getByText(voice.problem).waitFor();
  await shot('failed');
  voice.problem = undefined;
  await row('Marina').getByTitle('Listen to Marina').click();
  await row('Marina').getByTitle('Stop').waitFor();
  assert.equal(await menu.locator('.foot').innerText(),'OpenRouter · $0.03 per minute');

  // The keys: the search, the group, the row.
  await page.keyboard.type('female 2');
  assert.equal(await rows.count(),1);
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('ArrowLeft');
  for (let n = 0; n < 2; n++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await menu.waitFor({state:'hidden'});
  await shows('Voice','Female 1','Only this chat · free');
  assert.ok(await field('Voice').evaluate(node => node === node.getRootNode().activeElement));
  await shot('own');
  await page.keyboard.press('Escape');
  await card.waitFor({state:'hidden'});
  assert.ok(await dots.evaluate(node => node === node.getRootNode().activeElement));
  await saysWith('shop','local','female 1');
  await open('News');
  await saysWith('news',undefined,undefined);
  await open('Shop');
  await dots.click();
  await shows('Voice','Female 1','Only this chat · free');

  // The recordings of this chat go only to its own transcriber.
  const hears = session => page.evaluate(session => tell(session,{sessionUpdate:'session_info_update',_meta:{'app.circus/audio':false}}),session);
  const record = async () => {
    const before = heard.length;
    await at('#dictate').click();
    await at('#dictation .time').getByText('0:01').waitFor();
    await page.keyboard.press('Enter');
    await until('nobody got the recording',() => heard.length > before);
    return heard.at(-1);
  };
  await field('Transcribed by').click();
  assert.equal(await menu.locator('.pop-filter').count(),0);
  await shot('texts');
  await tab('This computer').click();
  await row('Small model').click();
  await shows('Transcribed by','Small model','Only this chat · free');
  await page.keyboard.press('Escape');
  await hears('shop');
  await hears('news');
  // The user goes to another chat before the text is there. The window shows that chat.
  const text = Promise.withResolvers();
  textComes = text.promise;
  assert.deepEqual(await record(),{source:'small'});
  await open('News');
  await at('#chat .reply').first().waitFor();
  textComes = undefined;
  text.resolve();
  assert.equal(await record(),'settings');
  await dots.click();
  await shows('Voice','Nikolay','As in Settings · $0.03 per minute');
  await field('Transcribed by').click();
  await row('Nobody').click();
  await shows('Transcribed by','Nobody','Only this chat');
  await at('#dictate').waitFor({state:'hidden'});

  // Another choice in the settings moves only the chats without an own one.
  Object.assign(voice.speech,{model:'local',voice:'male 1'});
  await dots.click();
  await dots.click();
  await shows('Voice','Male 1','As in Settings · free');
  await field('Voice').click();
  await page.keyboard.press('Tab');
  assert.equal(await menu.locator('.more').evaluate(node => node === node.getRootNode().activeElement),true,'Tab does not lead to Add…');
  await page.keyboard.press('Enter');
  await at('#settings').getByRole('heading',{name:'Spoken messages'}).waitFor();
  await page.keyboard.press('Escape');
  await open('Shop');
  await dots.click();
  await shows('Voice','Female 1','Only this chat · free');

  // A model that is gone: nobody else takes its place without a word.
  voice.speech.models.shift();
  Object.assign(voice.speech,{model:'turbo',voice:'nikolay'});
  await dots.click();
  await dots.click();
  await shows('Voice','female 1','Only this chat · not set up any more');
  await field('Voice').click();
  await row('As in Settings').click();
  await shows('Voice','Nikolay','As in Settings · $0.03 per minute');

  // The same for a transcriber, also when no other one is left.
  voice.texts.used = 'nobody';
  for (const source of [...voice.texts.models,...voice.texts.services]) source.isReady = false;
  await dots.click();
  await dots.click();
  await shows('Transcribed by','small','Only this chat · not set up any more');
  await field('Transcribed by').click();
  await row('As in Settings').click();
  await field('Transcribed by').filter({hasText:'Set up in Settings…'}).waitFor();

  // Without speech in the settings no single chat can have it.
  voice.speech.isOn = false;
  await dots.click();
  await dots.click();
  await field('Voice').filter({hasText:'Turn on in Settings…'}).waitFor();

  // A narrow window in the dark: the card and the menu stay inside.
  voice.speech.isOn = true;
  await page.setViewportSize({width:420,height:620});
  await Promise.all(page.frames().map(frame => frame.evaluate(() => {document.documentElement.dataset.theme = 'ink'})));
  if (await card.isVisible()) await dots.click();
  await dots.click();
  await shows('Voice','Nikolay','As in Settings · $0.03 per minute');
  await shot('narrow-card');
  await field('Voice').click();
  for (const box of [await card.boundingBox(),await menu.boundingBox()]) assert.ok(box.x >= 0 && box.x + box.width <= 420 && box.y + box.height <= 620,JSON.stringify(box));
  await shot('narrow');

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('A chat has its own voice and its own transcriber, and the other chats follow the settings.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
