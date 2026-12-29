// A voice message in the app: the agent gets the recording itself, and the draft stays. Chromium plays a microphone.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const {reload} = require('./lib/native.cjs');
const FOLDER = '/home/ada/shop',DRAFT = 'Keep me';
const RECORDED_MS = 1200;

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
  const page = await (await browser.newContext({viewport:{width:1200,height:800},permissions:['microphone']})).newPage(),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  const shot = async name => {if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/voice-${name}.png`})};
  const disk = createDisk(FOLDER,{}),talks = {talk:[{from_user:true,text:'Hello'},{from_user:false,text:'Hi'}]};
  await openWithDisks(page,{disks:{'':disk},talks});
  await openChat(page,{title:'Talk',session:'talk',folder:FOLDER});
  const app = appOf(page),at = selector => app.locator(selector),row = at('#dictation'),mic = at('#dictate');
  await at('#chat .reply').first().waitFor();
  const hears = audio => page.evaluate(audio => tell('talk',{sessionUpdate:'session_info_update',_meta:{'app.circus/audio':audio}}),audio);
  const recordings = () => page.evaluate(() => messages.map(({message}) => message?.message).filter(message => message?.method === 'session/prompt')
    .flatMap(({params}) => params.prompt).filter(({type}) => type === 'audio').map(({data,mimeType}) => ({data,mimeType})));
  async function record() {
    await mic.click();
    await at('#dictation .time').getByText('0:01').waitFor();
  }
  const phase = name => at(`#dictation[data-phase=${name}]`).waitFor();

  // The microphone is there only while the agent hears.
  assert.equal(await mic.isVisible(),false,'an agent that hears nothing has a microphone');
  await hears(true);
  await mic.waitFor();
  assert.equal(await mic.getAttribute('title'),'Record a voice message');

  await at('#input').fill(DRAFT);
  await record();
  // A busy machine gives the sound of the microphone late.
  await at('#input').evaluate(() => new Promise(done => {
    const look = () => [...document.querySelectorAll('#dictation .take-wave i')].some(bar => bar.style.getPropertyValue('--level') > .3)
      ? done() : requestAnimationFrame(look);
    look();
  }));
  assert.equal(await at('#keepTake').count(),0,'no service turns speech into text');
  await shot('recording');
  await page.keyboard.press('Escape');
  await row.waitFor({state:'hidden'});
  assert.deepEqual(await recordings(),[],'a discarded recording went to the agent');

  // Without a microphone the row tells it, and the next try records.
  const inChat = action => at('#input').evaluate((input,action) => {
    const {mediaDevices} = navigator;
    if (action === 'unplug') mediaDevices.getUserMedia = async () => {throw new DOMException('gone','NotFoundError')};
    else delete mediaDevices.getUserMedia;
  },action);
  await inChat('unplug');
  await mic.click();
  await row.getByText('There is no microphone.').waitFor();
  await inChat('plug');
  await page.keyboard.press('Enter');
  await phase('recording');
  await at('#dictation .time').getByText('0:01').waitFor();

  // A message that does not arrive stays, with Try again.
  await page.evaluate(() => {window.fails = 'The agent is away'});
  await page.keyboard.press('Enter');
  await row.getByText('The agent is away').waitFor();
  await shot('failed');
  assert.equal(await at('#retryTake').evaluate(button => button === document.activeElement),true);
  assert.equal(await at('#input').inputValue(),DRAFT);
  disk.write('/home/ada/recordings/a (1).wav',Buffer.from((await recordings())[0].data,'base64'));
  await page.evaluate(() => {window.fails = ''});
  await page.keyboard.press('Enter');
  await row.waitFor({state:'hidden'});

  // The message has a player with the file that the host kept. Until the host answers, the recording of the window plays.
  const player = at('#chat .bubble .reply-embed audio');
  // The bubble draws again for the file, and has no player until the page has the bytes.
  await page.waitForFunction(() => asked.some(({action,path}) => action === 'read' && path.endsWith('a (1).wav')));
  await player.waitFor();
  const lasts = () => player.evaluate(audio => audio.duration || new Promise(resolve => {audio.onloadedmetadata = () => resolve(audio.duration)}));
  assert.ok(await lasts() * 1000 > RECORDED_MS / 2,'the recording is cut');
  assert.equal(await at('#chat .bubble audio').count(),1);
  const {width,above,below} = await player.evaluate(audio => {
    const inner = audio.getBoundingClientRect(),bubble = audio.closest('.bubble').getBoundingClientRect();
    return {width:inner.width,above:inner.top - bubble.top,below:bubble.bottom - inner.bottom};
  });
  assert.equal(width,420,'the bubble squeezes the player');
  assert.ok(Math.abs(above - below) < 1,`the player has ${above}px above and ${below}px below`);
  const sent = await recordings();
  assert.deepEqual(sent.map(({mimeType}) => mimeType),['audio/wav','audio/wav']);
  assert.equal(sent[0].data,sent[1].data,'Try again sent something else');
  assert.ok(sent[0].data.startsWith('UklGR'));
  assert.equal(await at('#input').inputValue(),DRAFT,'the draft went away');
  await shot('sent');

  await hears(false);
  await mic.waitFor({state:'hidden'});

  // The first message of a chat can be a recording too. The agent told in a chat before that it hears.
  await reload(page);
  await page.evaluate(() => playApp({op:'join'}));
  await page.evaluate(() => fromApp({type:'agents',message:{op:'ready',agents:[{id:'pi',name:'Pi',options:[],audio:true}],folders:['~'],
    settings:{summaries:{enabled:false,prompt:null,agents:{}},extensions_off:[]},extensions:[]}}));
  await mic.waitFor();
  await at('#input').fill(DRAFT);
  await record();
  await shot('new-chat');
  await at('#sendTake').click();
  await at('#chat .bubble audio').waitFor();
  await page.waitForFunction(() => messages.some(({message}) => message?.message?.params?.prompt?.some(({type}) => type === 'audio')));
  assert.equal(await at('#input').inputValue(),DRAFT);
  assert.match(await page.locator('.shell .chat-tab.current').innerText(),/Voice message/);

  // The chat opens again with the player.
  await openChat(page,{title:'Talk',session:'talk',folder:FOLDER});
  await at('#chat .bubble .reply-embed audio').waitFor();
  await shot('reopened');
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('A recording goes to an agent that hears it, survives a failure and plays in the chat.');
})().catch(error => {console.error(error);process.exitCode = 1;process.exit()});
