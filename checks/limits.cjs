// The limits of an agent: in the tab Usage, in the line below the message field, in the chat and in its row.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const FOLDER = '/home/ada/shop',shots = process.env.SHOTS;
const NOW = new Date(2026,0,7,15,0),at = (day, hour, minute = 0) => new Date(2026,0,day,hour,minute).toISOString(); // a Wednesday
const talk = [{from_user:true,text:'Hello',time:NOW.toISOString()},{from_user:false,text:'Hi',time:NOW.toISOString()}];
const poolsWith = percent => [{poolId:'plan',meters:[
  {meterId:'five_hour',window:'PT5H',usedPercent:percent,resetsAt:at(7,18,40)},
  {meterId:'seven_day',window:'P7D',usedPercent:61,resetsAt:at(12,9)}
]}];

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1200,height:760}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  await page.clock.install({time:NOW});
  await openWithDisks(page,{talks:{baker:talk,miller:[...talk,{from_user:false,text:'I am Miller.',time:NOW.toISOString()}]},disks:{'':createDisk(FOLDER,{})}});
  await openChat(page,{title:'Baker',session:'baker',folder:FOLDER});
  const app = appOf(page),chip = app.locator('#contextChip'),used = app.locator('#usedLimit'),limits = app.locator('#usageLimits');
  const word = page.locator('#projects .row.topic .word'),meters = limits.locator('.meter');
  const tell = update => page.evaluate(update => tell('baker',update),update);
  const tellLimits = percent => page.evaluate(pools => tellNews('quota/status_update',{pools}),poolsWith(percent));
  const shot = name => shots && page.screenshot({path:`${shots}/limits-${name}.png`});
  await app.locator('#chat',{hasText:'Hi'}).waitFor();
  await tell({sessionUpdate:'usage_update',used:48000,size:200000});

  // This agent answers the question without any limits.
  await chip.click();
  await limits.getByText('This agent does not report its limits.').waitFor();
  assert.equal(await used.isVisible(),false);
  await shot('none');

  await tellLimits(34);
  await meters.nth(1).waitFor();
  assert.deepEqual((await meters.allInnerTexts()).map(text => text.replace(/\s+/g,' ').trim()),
    ['5 hours 34% Resets at 18:40','Week 61% Resets on Monday, 09:00']);
  assert.match(await limits.locator('h3').innerText(),/^Limits\s+Pi, for all chats$/);
  const order = await app.locator('#docUsage>section').evaluateAll(sections => sections.map(({id}) => id));
  assert.equal(order[0],'usageLimits');
  assert.equal(await used.isVisible(),false,'far from its end the limit stays out of the line');
  await shot('normal');

  await tellLimits(86);
  await used.and(app.locator('.near')).waitFor();
  assert.equal((await chip.innerText()).replace(/\s+/g,' ').trim(),'24% · 5 h 86%');
  assert.equal(await meters.first().evaluate(el => el.classList.contains('near')),true);
  await shot('near');

  // A chat that opens later has the limits at once.
  await openChat(page,{title:'Miller',session:'miller',folder:FOLDER});
  await app.locator('#chat',{hasText:'I am Miller.'}).waitFor();
  await page.evaluate(() => tell('miller',{sessionUpdate:'usage_update',used:2000,size:200000}));
  await chip.filter({hasText:/1%\s*· 5 h 86%/}).waitFor();
  await openChat(page,{title:'Baker',session:'baker',folder:FOLDER});
  await chip.filter({hasText:'24%'}).waitFor();

  // The agent names no time, so it comes from its limits. The row shows its buttons and not its word while it has the focus.
  await app.locator('#input').click();
  await tellLimits(100);
  await tell({sessionUpdate:'user_message',messageId:'u1',content:[{type:'text',text:'Bake'}]});
  await tell({sessionUpdate:'state_update',state:'running'});
  await tell({sessionUpdate:'state_update',state:'idle',stopReason:'error',error:{code:-32003,message:'You reached your limit'}});
  await app.locator('#chat').getByText('Limit until 18:40.',{exact:true}).waitFor();
  await shot('used-up');
  await word.filter({hasText:/^Until 18:40$/}).waitFor();
  await used.and(app.locator('.full')).waitFor();
  assert.equal(await app.locator('#chat').getByText('Try again').count(),0,'a used up limit is no failure');
  await shot('used-up');
  await page.setViewportSize({width:480,height:760});
  await shot('narrow');
  assert.equal(await app.locator('body').evaluate(body => body.scrollWidth <= innerWidth),true);
  await page.setViewportSize({width:1200,height:760});

  // The reset frees the chat, without any news.
  await page.clock.fastForward('03:41:00');
  await word.filter({hasText:/^Until/}).waitFor({state:'detached'});
  await used.waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('A chat shows the limits of its agent and until when it waits.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
