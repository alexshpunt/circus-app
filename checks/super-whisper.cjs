// Super Whisper makes the text: the settings offer it only where the program is, each recording goes to the Windows app and not
// to Circus Core, and a failure stays in the row with its reason. The check plays the Windows app and the program.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const {tone} = require('../src/states/sound.js');
const FOLDER = '/home/ada/shop',SOUND = Buffer.from(tone(1)),NAME = '20270102-070000-000',WORDS = 'Look at the payment page';

async function open(browser, {isHere}) {
  const page = await browser.newPage({viewport:{width:1200,height:800}}),texts = {used:isHere ? 'nobody' : 'super-whisper',models:[],services:[]},used = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => {throw error});
  await page.exposeFunction('runCommand',([name,action,id]) => {
    if (name !== 'voice' || action === 'speech') return {error:'Not in this check.'};
    if (action === 'use') used.push(texts.used = id);
    return action === 'credit' ? {services:[]} : structuredClone(texts);
  });
  await page.exposeFunction('transcribe',() => ({error:'The recording went to Circus Core'}));
  await page.addInitScript(({name,words}) => {
    window.program = {heard:[],failure:''};
    window.toHost = ({type,id,op,data}) => {
      if (type === 'recordings') fromApp({type,id,result:op === 'list' ? [{name,time:Date.now() - 60000,seconds:1,about:null}] : null});
      if (type !== 'superWhisper') return;
      program.heard.push(data);
      fromApp({type,id,...(program.failure ? {error:program.failure} : {result:words + '\n'})});
    };
  },{name:NAME,words:WORDS});
  await page.route('https://runner.invalid/recordings/**',route => route.fulfill({body:SOUND,contentType:'audio/wav'}));
  await openWithDisks(page,{disks:{'':createDisk(FOLDER,{})},start:{recordings:true,superWhisper:isHere},talks:{talk:[{from_user:true,text:'Hello'},{from_user:false,text:'Hi'}]}});
  await openChat(page,{title:'Talk',session:'talk',folder:FOLDER});
  const app = appOf(page);
  await app.locator('#chat .reply').first().waitFor();
  return {page,app,used,heard:() => page.evaluate(() => program.heard),async openSettings() {
    await page.locator('#foot').getByRole('button',{name:'Settings'}).click();
    await app.locator('#sections').getByRole('button',{name:'Voice messages'}).click();
    return app.locator('#settings .voice');
  },async insert() {
    await app.locator('#dictate').click({button:'right'});
    await app.getByRole('button',{name:'Insert as text'}).click();
  }};
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const {page,app,used,heard,openSettings,insert} = await open(browser,{isHere:true}),row = app.locator('#dictation');
  const voice = await openSettings(),by = voice.locator('[data-do=choose]');
  await voice.getByText('Other programs').waitFor();
  assert.match(await by.innerText(),/^Nobody/,'the program was used without a choice');
  await by.click();
  await app.locator('.pop.show').getByText('Super Whisper').click();
  await voice.getByText('Each new recording goes to Super Whisper. Its mode “Circus” decides').waitFor();
  assert.deepEqual(used,['super-whisper']);
  if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/super-whisper.png`});
  await page.keyboard.press('Escape');
  await app.locator('#dictate').waitFor();

  await page.evaluate(() => {program.failure = 'Super Whisper does not answer.'});
  await insert();
  await row.getByText('Super Whisper does not answer.').waitFor();
  await page.evaluate(() => {program.failure = ''});
  await app.locator('#retryTake').click();
  await row.waitFor({state:'hidden'});
  assert.equal((await app.locator('#input').inputValue()).trim(),WORDS);
  assert.deepEqual(await heard(),[SOUND.toString('base64'),SOUND.toString('base64')]);
  await page.close();

  // The choice comes from another computer, or the program is gone. Nothing chooses another one for the user.
  const other = await open(browser,{isHere:false});
  await other.app.locator('#dictate').waitFor();
  await other.insert();
  await other.app.locator('#dictation').getByText('Super Whisper is not on this computer').waitFor();
  await other.app.locator('#dropTake').click();
  await (await other.openSettings()).getByText('It is not on this computer').waitFor();
  assert.deepEqual(await other.heard(),[]);
  await browser.close();
  console.log('Super Whisper makes the text of a recording, and a missing program or a failure is told.');
})().catch(error => {console.error(error);process.exitCode = 1;process.exit()});
