// Pictures, sounds, links to files and resources that an agent sends as content blocks and not as text. In an answer and in
// a step each one looks and works like the same file that the agent names by its path.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {reload} = require('./lib/native.cjs');
const uneven = require('./lib/gaps.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const FOLDER = '/home/ada/shop',WIDE = {width:1400,height:900},NARROW = {width:400,height:800};
const CHART = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="200"><rect width="480" height="200" fill="#e8eef9"/><path d="M40 160 L160 90 L280 120 L440 40" fill="none" stroke="#4678c8" stroke-width="8"/></svg>';
const PLAN = '# The plan\n\n- One key for each order\n- A test for a retry\n',REPORT = '<!doctype html><title>Report</title><h1 id="report">Report</h1>';
const base64 = content => Buffer.from(content).toString('base64');

/** A short tone as a WAV file. */
function toneOf(samples = 8000) {
  const sound = Buffer.alloc(44 + samples,128);
  sound.write('RIFF',0);sound.writeUInt32LE(36 + samples,4);sound.write('WAVEfmt ',8);sound.writeUInt32LE(16,16);
  sound.writeUInt16LE(1,20);sound.writeUInt16LE(1,22);sound.writeUInt32LE(8000,24);sound.writeUInt32LE(8000,28);
  sound.writeUInt16LE(1,32);sound.writeUInt16LE(8,34);sound.write('data',36);sound.writeUInt32LE(samples,40);
  for (let i = 0; i < samples; i++) sound[44 + i] = 128 + 60 * Math.sin(i / 3);
  return sound;
}
const TONE = toneOf();
const FILES = {'docs/chart.svg':CHART,'docs/bell.wav':TONE,'docs/plan.md':PLAN,'docs/report.html':REPORT};
const resource = (uri, fields) => ({type:'resource',resource:{uri,...fields}});
// The file of each pair, the block with the same content, and what Copy gives.
const PAIRS = [
  {path:'docs/chart.svg',kind:'picture',block:{type:'image',data:base64(CHART),mimeType:'image/svg+xml',uri:'shop://charts/chart.svg'},copied:'picture'},
  {path:'docs/bell.wav',kind:'sound',block:{type:'audio',data:base64(TONE),mimeType:'audio/wav'},copied:'data:audio/wav;base64,' + base64(TONE)},
  {path:'docs/plan.md',kind:'markdown',block:resource('shop://notes/plan',{mimeType:'text/markdown',text:PLAN}),copied:PLAN},
  {path:'docs/report.html',kind:'page',block:resource('shop://report',{mimeType:'text/html',blob:base64(REPORT)}),copied:REPORT}
];
const LINK = {type:'resource_link',uri:`file://${FOLDER}/docs/chart.svg`,name:'chart.svg',mimeType:'image/svg+xml'};
const text = text => ({type:'text',text});

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:WIDE,reducedMotion:'reduce'}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  await page.addInitScript(() => Object.defineProperty(navigator,'clipboard',{value:{
    writeText:async words => {top.copied = words},write:async () => {top.copied = 'picture'}}}));
  const time = new Date().toISOString();
  const content = [text('Each file by its path, and then as content.'),...PAIRS.flatMap(({path,block}) => [text(`\n\n![](${path})\n\n`),block]),LINK,text('The end.')];
  await openWithDisks(page,{talks:{content:[{from_user:true,text:'Show it',time},{from_user:false,text:'',content,time}]},disks:{'':createDisk(FOLDER,FILES)}});
  await openChat(page,{title:'Content',session:'content',folder:FOLDER});
  const app = appOf(page),answer = app.locator('#chat .response').first();
  const shoot = name => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/content-blocks-${name}.png`});
  async function drawn(box) {
    await box.waitFor({state:'attached'});
    await box.evaluate(element => element.scrollIntoView({block:'center'}));
    await box.locator('.embed-head').waitFor();
    // A page says its height a little later.
    await page.waitForTimeout(250);
    return box;
  }
  const lookOf = box => box.evaluate(element => ({kind:[...element.classList].filter(name => name.startsWith('embed-')).join(),width:element.offsetWidth,height:element.offsetHeight,
    range:element.querySelector('.embed-range')?.textContent}));

  /** Each block of the answer looks as the file before it. */
  async function compare(size) {
    const boxes = answer.locator('.reply-embed');
    assert.equal(await boxes.count(),2 * PAIRS.length + 1);
    for (const [at,{path,kind}] of PAIRS.entries()) {
      const byPath = await lookOf(await drawn(boxes.nth(2 * at))),given = await lookOf(await drawn(boxes.nth(2 * at + 1)));
      assert.equal(given.kind,'embed-' + kind,`${path}, ${size}`);
      assert.deepEqual(given,byPath,`${path}, ${size}`);
      assert.deepEqual((await app.locator('body').evaluate(uneven)).problems,[],`${path}, ${size}`);
    }
    assert.equal((await lookOf(await drawn(boxes.last()))).kind,'embed-picture');
    assert.equal(await boxes.last().locator('a.embed-name').innerText(),'chart.svg');
    await boxes.first().evaluate(element => element.scrollIntoView({block:'start'}));
    await shoot(size);
  }
  await answer.waitFor();
  await compare('wide');

  // The picture opens, the page has its content, and Copy works with the mouse and the keyboard.
  const given = at => answer.locator('.reply-embed').nth(2 * at + 1);
  for (const [at,{path,copied}] of PAIRS.entries()) {
    const button = (await drawn(given(at))).locator('.embed-copy');
    await page.evaluate(() => {top.copied = undefined});
    if (at % 2) {
      await button.focus();
      await page.keyboard.press('Enter');
    } else await button.click();
    await page.waitForFunction(() => top.copied !== undefined);
    assert.equal(await page.evaluate(() => top.copied),copied,'Copy of ' + path);
  }
  assert.ok(await given(0).locator('img').evaluate(image => image.naturalWidth === 480));
  assert.equal(await given(2).locator('.embed-text h1').innerText(),'The plan');
  // Nobody can open it in another program, because it is in no file.
  assert.equal(await given(0).locator('.open-with:visible').count(),0);

  // The same blocks in the result of a step, in the chat and in History.
  const tellStep = () => page.evaluate(content => {
    tell('content',{sessionUpdate:'user_message',messageId:'u2',content:[{type:'text',text:'And in a step?'}]});
    tell('content',{sessionUpdate:'state_update',state:'running'});
    tell('content',{sessionUpdate:'tool_call_update',toolCallId:'c1',name:'shop_report',title:'shop_report',kind:'other',status:'completed',rawInput:{month:'May'},content});
    tell('content',{sessionUpdate:'agent_message',messageId:'a2',content:[{type:'text',text:'Done.'}]});
    tell('content',{sessionUpdate:'state_update',state:'idle',stopReason:'end_turn'});
  },[text('The report'),...PAIRS.map(({block}) => block),LINK].map(content => ({type:'content',content})));
  await tellStep();
  const step = app.locator('#chat .call').last();
  await step.waitFor({state:'attached'});
  async function seeStep(call,name) {
    await call.evaluate(element => {
      for (let el = element; el; el = el.parentElement) if (el.matches('details')) el.open = true;
    });
    const files = call.locator('.step-files .reply-embed');
    assert.equal(await files.count(),PAIRS.length);
    for (const [at,kind] of ['sound','markdown','page','picture'].entries()) assert.equal((await lookOf(await drawn(files.nth(at)))).kind,'embed-' + kind,name);
    const picture = call.locator('.step-pictures img');
    await picture.evaluate(element => element.scrollIntoView({block:'center'}));
    await page.waitForFunction(image => image.naturalWidth === 480,await picture.elementHandle());
    assert.ok(!(await call.innerText()).includes('[resource'));
    await picture.evaluate(element => element.scrollIntoView({block:'start'}));
    await shoot('step-' + name);
  }
  await seeStep(step,'chat');
  await step.locator('[data-jump-call]').evaluate(button => button.click());
  await seeStep(app.locator('#activity .call').last(),'history');

  // All of it is there after a reload, and in a narrow window.
  await reload(page);
  await page.evaluate(() => playApp({op:'join'}));
  await openChat(page,{title:'Content',session:'content',folder:FOLDER});
  await answer.waitFor();
  await page.setViewportSize(NARROW);
  await compare('narrow');
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('Content blocks look like the files that an answer names by their paths, in answers and in steps.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
