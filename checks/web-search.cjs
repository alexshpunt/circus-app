// Settings → Web search: a key for a service, a wrong one, the choice between two services, and what is left.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const FOLDER = '/home/ada/shop';

/** Plays `circus search-services` of Circus Core. */
function createCore() {
  const keys = new Map(),services = [
    {id:'serper',name:'Serper',about:'The results of Google.',keyPage:'https://serper.example/keys',hasPictures:true},
    {id:'exa',name:'Exa',about:'Finds pages by their meaning.',keyPage:'https://exa.example/keys',hasPictures:false}
  ];
  let chosen,asked = 0;
  const used = () => keys.has(chosen) ? chosen : [...keys.keys()][0] ?? null;
  return {keys,used,asked:() => asked,async run([group,action,id,,key]) {
    if (group !== 'search-services') return {error:'Another extension asks this.'};
    if (action === 'credit') {
      asked++;
      return {services:services.filter(({id}) => keys.has(id)).map(({id,name}) => ({id,name,page:'https://billing.example/',text:id === 'serper' ? '1,200 credits left.' : 'The balance is only on its website.'}))};
    }
    if (action === 'connect') {
      if (key !== 'good-key') return {error:'The service does not accept this key.'};
      chosen = used() ?? id;
      keys.set(id,key);
    }
    if (action === 'forget') keys.delete(id);
    if (action === 'use') chosen = id;
    return {used:used(),services:services.map(service => ({...service,isReady:keys.has(service.id)}))};
  }};
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1200,height:800}}),errors = [],core = createCore();
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  const shot = async name => {if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/web-search-${name}.png`})};
  await page.exposeFunction('runCommand',core.run);
  await openWithDisks(page,{disks:{'':createDisk(FOLDER,{})},talks:{talk:[{from_user:true,text:'Hello'},{from_user:false,text:'Hi'}]}});
  await openChat(page,{title:'Talk',session:'talk',folder:FOLDER});
  const app = appOf(page),at = app.locator('#settings .web-search'),chooser = at.locator('.search-services .settings-pick'),key = at.getByLabel('Key');
  const press = name => at.getByRole('button',{name,exact:true}).click();
  const row = name => at.locator('li').filter({hasText:name});
  await page.locator('#foot').getByRole('button',{name:'Settings'}).click();
  await app.locator('#sections').getByRole('button',{name:'Web search',exact:true}).click();

  // Without a key nobody searches. A wrong key is not saved.
  await at.getByText('Your agents cannot search the web.').waitFor();
  assert.equal(await chooser.isDisabled(),true);
  await shot('empty');
  await row('Exa').getByRole('button').click();
  assert.equal(await at.getByRole('link',{name:'Get a key'}).getAttribute('href'),'https://exa.example/keys');
  await press('Save');
  await at.getByText('Paste the key.').waitFor();
  await key.fill('bad-key');
  await page.keyboard.press('Enter');
  await at.getByText('The service does not accept this key.').waitFor();
  await shot('wrong');
  assert.equal(core.keys.size,0);
  await key.fill('good-key');
  await page.keyboard.press('Enter');
  await at.getByText('Exa finds no pictures.').waitFor();
  assert.equal(await at.locator('input').count(),0,'the key stays in the page');
  assert.equal(await row('Exa').getByRole('button').first().evaluate(button => button === document.activeElement),true,'the focus is lost');

  // A second service does not take the place of the first, but it finds the pictures.
  await row('Serper').getByRole('button').click();
  await key.fill('good-key');
  await press('Save');
  await at.getByText('Exa finds no pictures, so Serper finds them.').waitFor();
  await row('Serper').getByText('1,200 credits left.').waitFor();
  await shot('two');
  await chooser.click();
  await app.locator('.pop').getByText('Serper',{exact:true}).click();
  await at.locator('[data-note]').waitFor({state:'hidden'});
  assert.equal(core.used(),'serper');
  await Promise.all(page.frames().map(frame => frame.evaluate(() => {document.documentElement.dataset.theme = 'ink'})));
  await shot('dark');
  await page.setViewportSize({width:380,height:700});
  await shot('380');
  await page.setViewportSize({width:1200,height:800});

  // Edit without a new key keeps the old one, and Remove forgets it.
  await row('Serper').getByRole('button',{name:'Edit'}).click();
  assert.equal(await key.getAttribute('placeholder'),'Saved. Type a new one to replace it.');
  await key.fill('discard');
  await at.getByRole('button',{name:'Cancel'}).click();
  assert.equal(await at.locator('input:visible').count(),0);
  await row('Serper').getByRole('button',{name:'Remove'}).click();
  await at.getByText('Exa finds no pictures.').waitFor();
  assert.deepEqual([...core.keys.keys()],['exa']);
  assert.ok(core.asked() <= 4,'the services are asked for the credit too often');
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The user gives keys to the services of the web search and chooses the one that searches.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
