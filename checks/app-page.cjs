// The page of the Windows app with an empty profile: one empty chat, no samples and no view that only simulates its work.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative} = require('./lib/native.cjs');
const {openWithExtensions} = require('./lib/extension-agent.cjs');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH}),errors = [];
  async function start(options) {
    const page = await (await browser.newContext({viewport:{width:1600,height:900}})).newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.message));
    page.on('console',message => message.type() === 'error' && errors.push(message.text()));
    await openNative(page,options);
    const app = appOf(page);
    await app.locator('#input:visible').waitFor();
    await page.waitForFunction(() => document.querySelector('iframe').projects);
    return {page,app,at:selector => app.locator(selector)};
  }
  const shot = async (page,name) => {if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/app-${name}.png`})};

  const {page,app,at} = await start({agents:true});
  await page.evaluate(() => fromApp({type:'agents',message:{op:'ready',folders:['~'],extensions:[],
    agents:[{id:'pi',name:'Pi',options:[]},{id:'codex',name:'Codex',options:[]}],
    settings:{summaries:{enabled:false,prompt:null,agents:{}},extensions_off:[]}}}));
  await shot(page,'start');
  assert.equal(await page.locator('footer').count(),0,'the review bar is in the app');
  assert.equal(await at('#kitToggle').isVisible(),false,'the UI kit is in the app');
  assert.equal(await at('#dictate').isVisible(),false,'no agent told that it hears recordings');
  assert.equal(await at('#projects .project-row, #projects [data-kind=group]').count(),0,'the app starts with a project');

  const inside = await at('#composer').evaluate(composer => {
    const plate = composer.getBoundingClientRect(),send = composer.querySelector('#send').getBoundingClientRect();
    return [plate.right - send.right,plate.bottom - send.bottom].map(Math.round);
  });
  assert.equal(inside[0],inside[1],'Send has another gap at the right than below: ' + inside);

  // The commands have only what works now.
  await page.keyboard.press('Control+Shift+P');
  await at('.pop.show').first().waitFor();
  await shot(page,'commands');
  assert.equal(await app.getByText('Export Session').count(),0,'a chat without messages has nothing to export');
  await page.keyboard.press('Escape');

  // A computer without WSL: the app opens and tells what is missing.
  const bare = await start({agents:false});
  await bare.app.locator('body').getByText('did not find it').first().waitFor();
  await bare.app.getByRole('button',{name:'Try again'}).click();
  await bare.app.locator('body').getByText('did not find it').first().waitFor();
  await shot(bare.page,'no-wsl');
  // A chat that opens after the failure tells it too.
  await bare.page.evaluate(() => runner.openStored(document.querySelector('iframe').contentWindow,{title:'Shop',state:{harness:'pi',folder:'~'}}));
  await bare.app.locator('#input:visible').waitFor();
  await bare.app.locator('#status:visible').getByText('did not find it').waitFor();
  // A start that fails tells its first error, not one that follows from the half page.
  const broken = await (await browser.newContext({viewport:{width:1600,height:900}})).newPage();
  await openNative(broken,{agents:true},html => {
    const changed = html.replace("const settingsSource=","throw new TypeError('The first error');const settingsSource=");
    assert.notEqual(changed,html,'nothing broke the start');
    return changed;
  });
  const line = appOf(broken).locator('#status:visible');
  await line.waitFor();
  // The answer of the host causes the second error.
  const second = await broken.evaluate(() => fromApp({type:'agents',message:{op:'ready',folders:['~'],agents:[{id:'pi',name:'Pi',options:[]}]}}))
    .then(() => '',({message}) => message);
  assert.match(second,/Cannot set properties of null/);
  assert.equal(await line.textContent(),'Circus did not start: The first error (in startSession)');
  await shot(broken,'broken');

  // The panel of a chat offers only what works.
  const context = await browser.newContext({viewport:{width:1600,height:900}}),chat = await context.newPage();
  chat.on('pageerror',error => errors.push(error.message));
  const opened = await openWithExtensions(chat,{extensions:{},entries:[],readFile:() => '',start:{pages:true}});
  await opened.locator('#chat').getByText('Reply').first().waitFor();
  await chat.keyboard.press('Control+j');
  await opened.locator('#docNew .view-row').first().waitFor();
  assert.deepEqual(await opened.locator('#docNew .view-row span:not(.ico)').allInnerTexts(),['Tasks','Files','Changes','Browser','Terminals','Resources','Memory','History']);
  await shot(chat,'views');
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The app starts with one empty chat, offers only real views and tells when WSL is missing.');
})().catch(error => {console.error(error);process.exitCode = 1;process.exit()});
