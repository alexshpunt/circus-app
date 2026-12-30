// A chat shows that its agent is silent, in front and behind another one. The clock of the page moves by minutes.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const FOLDER = '/home/ada/shop',time = new Date().toISOString(),shots = process.env.SHOTS;
const talk = name => [{from_user:true,text:`Hello ${name}`,time},{from_user:false,text:`I am ${name}.`,time}];

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1200,height:760}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  await page.clock.install();
  await openWithDisks(page,{talks:{baker:talk('Baker'),miller:talk('Miller')},disks:{'':createDisk(FOLDER,{})}});
  const tell = (session,...updates) => page.evaluate(({session,updates}) => updates.forEach(update => tell(session,update)),{session,updates});
  const step = status => ({sessionUpdate:'tool_call_update',toolCallId:'c1',name:'bash',kind:'execute',status,rawInput:{command:'npm test'}});
  const shot = name => shots && page.screenshot({path:`${shots}/${name}.png`});
  const row = name => page.locator('#projects .row.topic').filter({has:page.locator('.name',{hasText:new RegExp('^' + name + '$')})});

  async function chatOf(name) {
    for (let count = 0; count < 160; count++) {
      for (const frame of page.frames()) if (await frame.locator('#chat',{hasText:`I am ${name}.`}).count()) return frame;
      await new Promise(resolve => setTimeout(resolve,50));
    }
    throw new Error(`No chat with ${name}`);
  }
  async function start(title, session, ...work) {
    await openChat(page,{title,session,folder:FOLDER});
    const chat = await chatOf(title);
    await tell(session,{sessionUpdate:'user_message',messageId:'u1',content:[{type:'text',text:'Work'}]},{sessionUpdate:'state_update',state:'running'},...work);
    await chat.locator('.now.s-working').waitFor();
    return chat;
  }
  const baker = await start('Baker','baker',step('in_progress'));
  const miller = await start('Miller','miller');

  await page.clock.fastForward('02:00');
  await row('Baker').and(page.locator('.s-working')).waitFor();
  assert.equal(await page.locator('#projects .s-frozen').count(),0,'two minutes are no silence');

  await page.clock.fastForward('02:10');
  await row('Miller').locator('.word',{hasText:/^Silent 4 min$/}).waitFor();
  await row('Baker').locator('.word',{hasText:/^Silent 4 min$/}).waitFor();
  await miller.locator('.now.s-frozen .doing',{hasText:'No response from the model for 4 min'}).waitFor();
  await shot('silent');

  // An extension tells its state, and the agent stays silent. The first news ends it, also behind the other chat.
  await tell('baker',{sessionUpdate:'agent_message',messageId:'x1',content:[{type:'text',text:'Saved'}],_meta:{'app.circus/customType':'notes'}});
  await tell('miller',{sessionUpdate:'agent_message_chunk',messageId:'a1',content:{type:'text',text:'Flour'}});
  await row('Miller').and(page.locator('.s-working')).waitFor();
  assert.equal(await row('Baker').locator('.word').textContent(),'Silent 4 min');
  assert.equal(await miller.locator('.now.s-frozen').count(),0);

  // The chat that comes to the front shows it too.
  await openChat(page,{title:'Baker',session:'baker',folder:FOLDER});
  await baker.locator('.now.s-frozen .doing',{hasText:'Running npm test · 4 min, no output for 4 min'}).waitFor({state:'visible'});
  await shot('silent-command');
  await tell('baker',step('completed'));
  await row('Baker').and(page.locator('.s-working')).waitFor();
  await baker.locator('.now.s-working').waitFor();
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('A chat shows that its agent is silent, also behind another one.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
