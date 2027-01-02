// The list of the last recordings over the microphone: it opens with a long press, the right button and the menu key, and each
// recording can be heard, sent again, put into the message as text and deleted. The check plays the Windows app.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const {tone} = require('../src/states/sound.js');
const FOLDER = '/home/ada/shop',SOUND = Buffer.from(tone(1)),FIRST = '20270102-070000-000',SECOND = '20270102-060000-000',THIRD = '20270102-050000-000';

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--autoplay-policy=no-user-gesture-required','--mute-audio']});
  const page = await browser.newPage({viewport:{width:1200,height:800}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  await page.addInitScript(names => {
    // A computer without a sound card can hold a sound at its start, so the check ends it.
    window.Audio = class extends Audio {constructor(src) {super(src);top.player = this;}};
    const minutes = count => Date.now() - count * 60000;
    window.recorder = {asked:[],notes:{},failure:'',list:[
      {name:names[0],time:minutes(3),seconds:9.4,about:null},
      {name:names[1],time:minutes(30),seconds:75,about:{sent:true,text:'Look at the payment page'}},
      {name:names[2],time:minutes(90),seconds:2,about:{text:'The report can wait'}}]};
    window.toHost = ({type,id,op,name,about}) => {
      if (type !== 'recordings') return;
      recorder.asked.push(name ? `${op} ${name}` : op);
      if (op === 'note') recorder.notes[name] = {...recorder.notes[name],...about};
      if (op === 'drop') recorder.list = recorder.list.filter(one => one.name !== name);
      const answer = recorder.failure ? {error:recorder.failure} : {result:op === 'list' ? structuredClone(recorder.list) : null};
      queueMicrotask(() => fromApp({type,id,...answer}));
    };
  },[FIRST,SECOND,THIRD]);
  let isGone = false;
  await page.route('https://runner.invalid/recordings/**',route => isGone ? route.fulfill({status:404,body:''}) : route.fulfill({body:SOUND,contentType:'audio/wav'}));
  await openWithDisks(page,{disks:{'':createDisk(FOLDER,{})},start:{recordings:true},talks:{talk:[{from_user:true,text:'Hello'},{from_user:false,text:'Hi'}]}});
  await openChat(page,{title:'Talk',session:'talk',folder:FOLDER});
  const app = appOf(page),mic = app.locator('#dictate'),list = app.getByRole('dialog',{name:'Last recordings'}),rows = list.locator('.recording-row');
  await app.locator('#chat .reply').first().waitFor();
  await page.evaluate(() => tell('talk',{sessionUpdate:'session_info_update',_meta:{'app.circus/audio':true}}));
  const press = (row, name) => rows.nth(row).getByRole('button',{name}).click();
  const sent = () => page.evaluate(() => messages.map(({message}) => message?.message).filter(message => message?.method === 'session/prompt')
    .flatMap(({params}) => params.prompt).filter(({type}) => type === 'audio').map(({data}) => data));
  const hold = async () => {
    await mic.hover();
    await page.mouse.down();
    await list.waitFor();
    await page.mouse.up();
  };

  // A long press opens it and does not record. A second press closes it.
  await hold();
  assert.ok(await app.locator('#dictation').isHidden(),'the release of a long press recorded');
  assert.deepEqual(await rows.locator('.words').allTextContents(),['No text yet','Look at the payment page','The report can wait']);
  const facts = await rows.locator('.facts').allTextContents();
  assert.match(facts[0],/^(Yesterday )?\d\d:\d\d · 0:09 · not sent$/);
  assert.match(facts[1],/ · 1:15 · sent$/);
  if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/recording-list.png`});
  await mic.click();
  await list.waitFor({state:'hidden'});
  assert.ok(await app.locator('#dictation').isHidden(),'the press that closes the list recorded');

  // The right button, and the keys. Escape gives the focus back.
  await mic.click({button:'right'});
  await list.waitFor();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  assert.equal(await app.locator(':focus').getAttribute('title'),'Send again');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await rows.nth(1).getByRole('button',{name:'Pause'}).waitFor();
  await page.waitForFunction(() => window.player?.src.startsWith('blob:'));
  await page.evaluate(() => window.player.dispatchEvent(new Event('ended')));
  await rows.nth(1).getByRole('button',{name:'Listen'}).waitFor();
  await page.keyboard.press('Escape');
  await list.waitFor({state:'hidden'});
  assert.equal(await app.locator(':focus').getAttribute('id'),'dictate');

  // Words that are there go into the draft at once. Nobody makes a text here, so the recording without one cannot become text.
  await hold();
  assert.ok(await rows.nth(0).getByRole('button',{name:/Insert as text/}).isDisabled());
  await press(2,'Insert as text');
  await list.waitFor({state:'hidden'});
  assert.equal((await app.locator('#input').inputValue()).trim(),'The report can wait');

  // A recording goes to the agent, and the app hears that it was sent. The draft stays.
  await hold();
  await press(0,'Send');
  await app.locator('#dictation').waitFor({state:'hidden'});
  await page.waitForFunction(name => recorder.notes[name]?.sent,FIRST);
  assert.deepEqual(await sent(),[SOUND.toString('base64')]);

  // A failure stays in the row with its reason. The cross leaves the file, because this recording was in the list before.
  isGone = true;
  await hold();
  await press(1,'Send again');
  await app.locator('#dictation').getByText('The recording is gone.').waitFor();
  isGone = false;
  await page.evaluate(() => {window.fails = 'The agent is away'});
  await app.locator('#retryTake').click();
  await app.locator('#dictation').getByText('The agent is away').waitFor();
  await app.locator('#dropTake').click();
  await page.evaluate(() => {window.fails = ''});
  assert.ok(!(await page.evaluate(() => recorder.asked)).some(one => one.startsWith('drop')),'the cross deleted a recording of the list');

  // Delete goes to the next row, and the last one leaves words.
  await hold();
  for (const left of [2,1,0]) {
    await (left === 2 ? press(0,/Delete/) : page.keyboard.press('Delete'));
    await page.waitForFunction(left => recorder.list.length === left,left);
    await assertRows(left);
  }
  await list.getByText('No recordings of the last 24 hours.').waitFor();
  await page.keyboard.press('Escape');
  await page.evaluate(() => {recorder.failure = 'The disk does not answer'});
  await hold();
  await list.getByText('The disk does not answer').waitFor();
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The last recordings open over the microphone, and each one can be heard, sent, written and deleted.');

  async function assertRows(count) {
    await app.locator('body').evaluate((body, count) => new Promise(done => {
      const look = () => body.querySelectorAll('.recording-row').length === count ? done() : requestAnimationFrame(look);
      look();
    }),count);
  }
})().catch(error => {console.error(error);process.exitCode = 1;process.exit()});
