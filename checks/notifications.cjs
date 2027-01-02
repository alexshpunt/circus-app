// An agent needs the user or fails, or a program in a terminal has news, while another window is in front: the page asks Windows for a notification and plays a
// sound, and the settings switch each of them off. This check plays the app.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openView} = require('./lib/panel.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const FOLDER = '/home/ada/shop',shots = process.env.SHOTS;
const time = new Date().toISOString(),talk = name => [{from_user:true,text:`Hello ${name}`,time},{from_user:false,text:`I am ${name}.`,time}];

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1200,height:760}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  await page.clock.install();
  await page.addInitScript(() => {
    const {start} = OscillatorNode.prototype;
    OscillatorNode.prototype.start = function(...at) {top.tones = (top.tones ?? 0) + 1;return start.apply(this,at)};
  });
  await openWithDisks(page,{talks:{baker:talk('Baker'),miller:talk('Miller')},disks:{'':createDisk(FOLDER,{})},start:{notifications:true,front:true}});
  await page.evaluate(() => {
    const {toHost} = window;
    window.asked = [];
    window.circusInFront = false;
    window.toHost = message => {
      if (message.type !== 'notifications') return toHost?.(message);
      if (message.op === 'show') asked.push(message);
      queueMicrotask(() => fromApp({type:message.type,id:message.id,result:message.op === 'isInFront' ? circusInFront : true}));
    };
  });
  const row = name => page.locator('#projects .row.topic').filter({has:page.locator('.name',{hasText:new RegExp('^' + name + '$')})});
  const current = page.locator('.chat-tab.current [role=tab]');
  const tell = (session, ...updates) => page.evaluate(({session,updates}) => updates.forEach(update => window.tell(session,update)),{session,updates});
  const front = value => page.evaluate(value => fromApp({type:'front',value}),value);
  const work = session => tell(session,{sessionUpdate:'user_message',messageId:'u1',content:[{type:'text',text:'Work'}]},{sessionUpdate:'state_update',state:'running'});
  /** The agent fails. Returns what the page did then: [notifications, whether a sound came]. */
  async function fail(name) {
    await page.clock.fastForward(6000);
    await work(name.toLowerCase());
    await row(name).and(page.locator('.s-working')).waitFor({state:'attached'});
    await page.evaluate(() => {asked = [];tones = 0});
    await tell(name.toLowerCase(),{sessionUpdate:'state_update',state:'idle',stopReason:'refusal'});
    await row(name).and(page.locator('.s-failed')).waitFor({state:'attached'});
    await page.clock.runFor(300);
    return page.evaluate(() => [asked.map(({title,text}) => `${title}: ${text}`),tones > 0]);
  }
  for (const name of ['Baker','Miller']) await openChat(page,{title:name,session:name.toLowerCase(),folder:FOLDER});
  await row('Miller').waitFor();
  await page.clock.fastForward(11_000);

  assert.deepEqual(await fail('Baker'),[[],false],'the user looks at this window');
  await front(false);
  const [[text,...more],sound] = await fail('Baker');
  assert.match(text,/^Baker: ./);
  assert.deepEqual([more,sound],[[],true]);
  await page.evaluate(() => {circusInFront = true});
  assert.deepEqual(await fail('Baker'),[[],false],'another window of Circus is in front');
  await page.evaluate(() => {circusInFront = false});

  // A press on it brings the window to the front and opens its chat.
  await current.filter({hasText:'Miller'}).waitFor();
  await fail('Baker');
  await page.evaluate(() => {fromApp({type:'front',value:true});fromApp({type:'notificationPressed',key:asked[0].key})});
  await current.filter({hasText:'Baker'}).waitFor();

  // A program in a terminal of the user tells something. A press opens this terminal, also from another chat.
  await openView(appOf(page),'Terminal');
  const ownTab = appOf(page).locator('.pane-tab:visible').filter({hasText:/^\s*Terminal\s*$/}).locator('[role=tab]');
  await ownTab.waitFor();
  const tellFrom = async (isInFront, notice) => {
    await page.clock.fastForward(6000);
    await front(isInFront);
    return page.evaluate(notice => {
      asked = [];
      const [{id,chat}] = JSON.parse(sessionStorage.getItem('shells'));
      fromApp({type:'agents',message:{op:'shell_notified',notice:{id,chat,...notice}}});
      return new Promise(done => setTimeout(() => done(asked.map(({title,text}) => `${title}: ${text}`)),300));
    },notice);
  };
  const seen = async (...of) => {
    const told = tellFrom(...of);
    await page.clock.runFor(1000);
    return told;
  };
  assert.deepEqual(await seen(true,{title:null,body:'Build is done'}),[],'the user looks at this window');
  await row('Miller').click();
  await current.filter({hasText:'Miller'}).waitFor();
  assert.deepEqual(await seen(false,{title:null,body:'Build is done',chat:'of-nobody'}),[]);
  assert.deepEqual(await seen(false,{title:null,body:'Build is done'}),['Baker: Build is done']);
  assert.deepEqual(await seen(false,{title:'Tests',body:'2 failed'}),['Baker: Tests: 2 failed']);
  await page.evaluate(() => {fromApp({type:'front',value:true});fromApp({type:'notificationPressed',key:asked[0].key})});
  await current.filter({hasText:'Baker'}).waitFor();
  await appOf(page).locator('.term-tab:visible').getByText('ada@shop').waitFor();
  // The keys in the terminal belong to its program.
  await current.click();

  // Each has its own switch, and Listen plays the sound at any time.
  await page.keyboard.press('Control+,');
  await page.locator('#sections button',{hasText:'Notifications'}).click();
  const settings = appOf(page).locator('.settings-page'),shown = settings.getByRole('checkbox',{name:'Show a notification of Windows'}),heard = settings.getByRole('checkbox',{name:'Play a sound'});
  assert.ok(await shown.isChecked() && await heard.isChecked());
  if (shots) for (const width of [1200,420]) {
    await page.setViewportSize({width,height:760});
    await page.screenshot({path:`${shots}/notifications-${width}.png`});
  }
  await page.setViewportSize({width:1200,height:760});
  await front(false);
  await shown.uncheck();
  assert.deepEqual(await fail('Miller'),[[],true],'only the sound');
  await shown.focus();
  await page.keyboard.press('Space');
  await heard.uncheck();
  const [only,quiet] = await fail('Miller');
  assert.deepEqual([only.length,quiet],[1,false],'only the notification');
  await settings.getByRole('button',{name:'Listen'}).click();
  assert.ok(await page.evaluate(() => tones > 0));
  assert.ok(!await heard.isChecked(),'Listen leaves the switch');

  // A finished task is news only for a user who asked for it, and only once. One from before the window is none.
  const finished = settings.getByRole('checkbox',{name:'Tell also when an agent finished its task'});
  let after = 0;
  async function finish(minutes = ++after) {
    await page.clock.fastForward(6000);
    await page.evaluate(minutes => {
      asked = [];
      window.told = {done:[{agent:'pi',session:'baker',time:new Date(Date.now() + minutes * 60_000).toISOString()}]};
      playApp({op:'join'});
    },minutes);
    await page.clock.runFor(300);
    return page.evaluate(() => asked.map(({title,text}) => `${title}: ${text}`));
  }
  assert.ok(!await finished.isChecked());
  assert.deepEqual(await finish(),[]);
  await finished.check();
  assert.deepEqual(await finish(),['Baker: Finished its task']);
  await page.clock.fastForward(6000);
  await page.evaluate(() => {asked = [];playApp({op:'join'})});
  await page.clock.runFor(300);
  assert.equal(await page.evaluate(() => asked.length),0,'the same result comes once');

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('Notifications and their sound come while another window is in front, and each has a switch.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
