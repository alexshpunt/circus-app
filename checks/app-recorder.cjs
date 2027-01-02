// A voice message in the Windows app: a process of the app records, and the page only draws the sound and sends the file. The
// check plays the app. That process itself has checks/recorder.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const {tone} = require('../src/states/sound.js');
const FOLDER = '/home/ada/shop',NAME = '20270102-070000-000',SOUND = Buffer.from(tone(1));

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
  const page = await (await browser.newContext({viewport:{width:1200,height:800},permissions:['microphone']})).newPage(),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  await page.addInitScript(name => {
    // What the app was asked, without the numbers. answers: one for each start, and the next one waits for release().
    window.recorder = {asked:[],answers:[]};
    window.toHost = ({type,id,op,name:own}) => {
      if (type !== 'recordings') return;
      recorder.asked.push(own ? `${op} ${own}` : op);
      const give = result => fromApp({type,id,result});
      if (op !== 'start') return queueMicrotask(() => give(op === 'stop' ? {problem:null} : null));
      const problem = recorder.answers.shift();
      recorder.release = () => give(problem ? {problem} : {name});
      if (problem) queueMicrotask(recorder.release);
    };
  },NAME);
  await page.route('https://runner.invalid/recordings/**',route => route.fulfill({body:SOUND,contentType:'audio/wav'}));
  await openWithDisks(page,{disks:{'':createDisk(FOLDER,{})},start:{recordings:true},
    talks:{talk:[{from_user:true,text:'Hello'},{from_user:false,text:'Hi'}],other:[{from_user:true,text:'Other'}]}});
  await openChat(page,{title:'Talk',session:'talk',folder:FOLDER});
  const app = appOf(page),at = selector => app.locator(selector),row = at('#dictation'),note = row.locator('.note');
  await at('#chat .reply').first().waitFor();
  await page.evaluate(() => tell('talk',{sessionUpdate:'session_info_update',_meta:{'app.circus/audio':true}}));
  const asked = () => page.evaluate(() => recorder.asked.splice(0));
  const sent = () => page.evaluate(() => messages.map(({message}) => message?.message).filter(message => message?.method === 'session/prompt')
    .flatMap(({params}) => params.prompt).filter(({type}) => type === 'audio').map(({data}) => data));
  const opens = () => page.evaluate(() => recorder.release());
  const bars = () => row.locator('.take-wave i').count();
  async function record() {
    await at('#dictate').click();
    await note.getByText('Starting…').waitFor();
    await opens();
    await note.waitFor({state:'hidden'});
  }

  // The row does not say that it records before the first sound is there.
  await at('#dictate').click();
  await note.getByText('Starting…').waitFor();
  await page.waitForTimeout(300);
  assert.equal(await bars(),0,'the row draws a sound that nobody records');
  await opens();
  await note.waitFor({state:'hidden'});
  await page.evaluate(name => fromApp({type:'recordings',name,power:.05}),NAME);
  await page.waitForFunction(() => [...document.querySelectorAll('iframe')].some(frame =>
    [...frame.contentDocument.querySelectorAll('#dictation .take-wave i')].some(bar => bar.style.getPropertyValue('--level') > .5)));
  if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/app-recorder.png`});
  await page.keyboard.press('Enter');
  await row.waitFor({state:'hidden'});
  assert.deepEqual(await sent(),[SOUND.toString('base64')],'the agent got something else than the file');
  assert.ok((await asked()).every(op => !op.startsWith('drop')),'a sent recording was deleted');

  // Escape deletes the file, also before the microphone is there, and after a message that did not arrive.
  await record();
  await page.keyboard.press('Escape');
  await row.waitFor({state:'hidden'});
  assert.ok((await asked()).includes(`drop ${NAME}`),'a discarded recording stays');
  await at('#dictate').click();
  await page.keyboard.press('Escape');
  await row.waitFor({state:'hidden'});
  await opens();
  await page.waitForFunction(name => recorder.asked.includes('drop ' + name),NAME);
  await asked();
  await page.evaluate(() => {window.fails = 'The agent is away'});
  await record();
  await page.keyboard.press('Enter');
  await row.getByText('The agent is away').waitFor();
  assert.ok((await asked()).every(op => !op.startsWith('drop')),'a recording that did not arrive was deleted');
  await at('#dropTake').click();
  assert.deepEqual(await asked(),[`drop ${NAME}`]);
  await page.evaluate(() => {window.fails = ''});

  // Another chat is no choice against the recording, so its file stays.
  await record();
  await asked();
  await openChat(page,{title:'Other',session:'other',folder:FOLDER});
  await page.waitForFunction(name => recorder.asked.includes('stop ' + name),NAME);
  assert.ok((await asked()).every(op => !op.startsWith('drop')),'a recording went with its chat');
  await openChat(page,{title:'Talk',session:'talk',folder:FOLDER});
  await at('#chat .reply').first().waitFor();

  // The reasons of Windows have the same words as those of the browser.
  for (const [problem,words] of [[{reason:'absent'},'There is no microphone.'],[{reason:'denied'},'privacy settings'],
    [{reason:'silent'},'gives no sound'],[{reason:'disk',message:'The disk is full.'},'The disk is full.']]) {
    await page.evaluate(problem => recorder.answers.push(problem),problem);
    await at('#dictate').click();
    await row.getByText(words).waitFor();
    await at('#dropTake').click();
  }

  // Without the process the page records itself.
  const before = (await sent()).length;
  await page.evaluate(() => recorder.answers.push({reason:'recorder'}));
  await at('#dictate').click();
  await at('#dictation .time').getByText('0:01').waitFor();
  await page.keyboard.press('Enter');
  await row.waitFor({state:'hidden'});
  const last = (await sent()).slice(before);
  assert.equal(last.length,1);
  assert.notEqual(last[0],SOUND.toString('base64'));
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The app records, its file goes to the agent, and only the user deletes a recording.');
})().catch(error => {console.error(error);process.exitCode = 1;process.exit()});
