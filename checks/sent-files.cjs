// Files of any type in a real chat: a drop puts them on the shelf, they go to the machine of the agent, and the message names them.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const {reload} = require('./lib/native.cjs');
const {readFileSync} = require('node:fs');
const FOLDER = '/home/ada/shop',ARCHIVE_BYTES = 2_500_000;
const GIF = Buffer.from(/base64,([^']+)/.exec(readFileSync(require.resolve('../src/built-in/emoji/samples.js'),'utf8'))[1],'base64');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1200,height:800}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  const shot = async name => {if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/sent-files-${name}.png`})};
  const disk = createDisk(FOLDER,{}),talks = {talk:[{from_user:true,text:'Hello'},{from_user:false,text:'Hi'}]};
  await openWithDisks(page,{disks:{'':disk},talks,slowness:150});
  const open = () => openChat(page,{title:'Talk',session:'talk',folder:FOLDER});
  await open();
  const app = appOf(page),at = selector => app.locator(selector),input = at('#input'),bubble = at('#chat .bubble').last();
  await at('#chat .reply').first().waitFor();

  const drop = (selector, files) => at(selector).evaluate((target,files) => {
    const data = new DataTransfer();
    for (const {name,type,bytes,fill} of files) data.items.add(new File([bytes ? Uint8Array.from(bytes) : new Uint8Array(fill).fill(65)],name,{type}));
    target.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:data}));
  },files);
  const prompts = () => page.evaluate(() => messages.map(({message}) => message?.message).filter(message => message?.method === 'session/prompt').map(({params}) => params.prompt));

  // A drop anywhere in the chat goes to the shelf.
  await drop('#chat',[{name:'site backup (2).zip',type:'application/zip',fill:ARCHIVE_BYTES},{name:'cat.gif',type:'image/gif',bytes:[...GIF]}]);
  await at('#shelf').getByText('site backup (2).zip').waitFor();
  await at('#shelf .open-image>img').waitFor();
  await input.fill('Look at these');
  await shot('shelf');

  // While a file is on its way the chat says so. A failure gives the message and its files back.
  disk.refuseFiles('The disk is full');
  await input.press('Enter');
  await app.getByText('The disk is full').first().waitFor();
  for (let tries = 0; tries < 40 && !await input.inputValue(); tries++) await page.waitForTimeout(50);
  await shot('failed');
  assert.deepEqual(await prompts(),[],'a message without its file went to the agent');
  assert.equal(await input.inputValue(),'Look at these','the text went away');
  assert.equal(await at('#shelf .thumbnail').count(),2,'the files went away');

  disk.refuseFiles('');
  await input.press('Enter');
  await app.getByText(/^Sending site backup \(2\)\.zip/).first().waitFor();
  await shot('sending');
  await page.waitForFunction(() => window.prompts.length === 1);
  const [content] = await prompts(),kept = disk.kept();
  assert.deepEqual(content.map(({type}) => type),['text']);
  const lines = content[0].text.split('\n\n');
  assert.equal(lines.length,3);
  assert.equal(lines[2],'Look at these');
  assert.match(lines[0],/^<attached-file path="[^"]+\/site backup \(2\)\.zip" type="application\/zip"\/>$/);
  assert.match(lines[1],/^<attached-file path="[^"]+\/cat\.gif" type="image\/gif"\/>$/);
  const bytesOf = name => kept.find(([path]) => path.endsWith(name))[1];
  assert.equal(bytesOf('.zip').length,ARCHIVE_BYTES,'the parts do not make the whole file');
  assert.ok(GIF.equals(bytesOf('cat.gif')));

  // The message shows the files and never the lines, also after a reload from the files on the disk.
  async function looksRight(name) {
    await bubble.locator('img').first().waitFor();
    assert.ok(await bubble.locator('img').first().evaluate(async image => {await image.decode();return image.naturalWidth}) > 0);
    assert.doesNotMatch(await at('body').innerText(),/attached-file/,name);
    assert.doesNotMatch(await page.locator('body').innerText(),/attached-file/,name);
    await bubble.getByText(/site backup/).first().waitFor();
    await shot(name);
  }
  await looksRight('sent');
  await reload(page);
  await open();
  await at('#chat .reply').first().waitFor();
  await looksRight('reloaded');
  assert.equal(await bubble.locator('.embed-head').count(),0,'a file of the user has the header of an answer');
  assert.equal(await bubble.locator('img').first().evaluate(image => image.getBoundingClientRect().width),150,'the bubble squeezes the picture');
  await bubble.getByText('2.4 MB').waitFor();
  await bubble.getByRole('link',{name:/site backup/}).click();
  await app.locator('#paneTabs').getByRole('tab',{name:'Files'}).waitFor();
  await shot('opened');

  // Files without words are a message too.
  await drop('#composer',[{name:'notes.txt',type:'text/plain',fill:12}]);
  await at('#send').click();
  await page.waitForFunction(() => window.prompts.length === 1);
  assert.match((await prompts()).at(-1)[0].text,/^<attached-file path="[^"]+\/notes\.txt" type="text\/plain"\/>$/);
  assert.deepEqual(errors,[]);
  await browser.close();
})().catch(error => {
  console.error(error);
  process.exit(1);
});
