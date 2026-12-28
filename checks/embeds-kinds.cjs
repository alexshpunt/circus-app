// Everything that an answer can hold has Copy, and Expand when its box hides a part of it. The kinds come from the source
// (src/embeds/kinds.js), so a new kind fails here until it has a sample and both actions.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const uneven = require('./lib/gaps.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const FOLDER = '/home/ada/shop',WIDE = {width:1400,height:900},NARROW = {width:400,height:800};
const drawing = height => `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="${height}"><rect width="100%" height="100%" fill="#4678c8"/></svg>`;
const lines = count => Array.from({length:count},(_,i) => `  line${i + 1}();\t// "${i + 1}"`).join('\n');
const text = count => '# The plan\n\n' + Array.from({length:count},(_,i) => `- **Step** ${i + 1}`).join('\n');
const html = height => `<!doctype html><title>Plan</title><h1>Plan</h1><div style="height:${height}px;background:#eee"></div>`;

/** Resolves with the bytes of a film of this size. */
const filmOf = (page,height) => page.evaluate(async height => {
  const canvas = Object.assign(document.createElement('canvas'),{width:320,height}),parts = [],recorder = new MediaRecorder(canvas.captureStream(20));
  recorder.ondataavailable = ({data}) => parts.push(data);
  recorder.start();
  for (let i = 0; i < 12; i++) {
    canvas.getContext('2d').fillRect(i * 9,0,9,height);
    await new Promise(resolve => setTimeout(resolve,40));
  }
  await new Promise(resolve => {
    recorder.onstop = resolve;
    recorder.stop();
  });
  return [...new Uint8Array(await new Blob(parts).arrayBuffer())];
},height);

(async () => {
  const {KINDS} = (await import('./load-modules.mjs')).load('embeds/kinds');
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:WIDE,reducedMotion:'reduce'}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  const films = [await filmOf(page,100),await filmOf(page,900)];
  // A short and a long file of each kind, and what Copy gives of the long one. A kind that is never cut has no long one.
  const path = name => `${FOLDER}/${name}`;
  const samples = {
    folder:{short:'src',copied:path('src')},
    unknown:{short:'data.bin',files:{'data.bin':Buffer.from([0,1,2,0,255])},copied:path('data.bin')},
    picture:{short:'low.svg',long:'high.svg',files:{'low.svg':drawing(80),'high.svg':drawing(1500)},copied:'image/png'},
    film:{short:'low.webm',long:'high.webm',files:{'low.webm':Buffer.from(films[0]),'high.webm':Buffer.from(films[1])},copied:path('high.webm')},
    sound:{short:'bell.wav',files:{'bell.wav':Buffer.from('RIFF')},copied:path('bell.wav')},
    markdown:{short:'short.md',long:'long.md',files:{'short.md':text(3),'long.md':text(200)},copied:text(200)},
    code:{short:'src/pay.js:2-4',long:'src/pay.js',files:{'src/pay.js':lines(1500)},copied:lines(1500)},
    page:{short:'short.html',long:'long.html',files:{'short.html':html(60),'long.html':html(1800)},copied:html(1800)}
  };
  assert.deepEqual(Object.keys(KINDS).filter(kind => !samples[kind]),[],'These kinds have no sample in this check');

  const reply = Object.values(samples).flatMap(({short,long}) => [short,long].filter(Boolean)).map(name => `![](${name})`).join('\n\n')
    + '\n\n> A **rule** of the bank.\n\n```html live\n<p>Own page</p>\n```\n\n| a |\n| --- |\n| <kbd>x</kbd> |\n\nThe end.';
  await page.addInitScript(() => {
    const write = async (kind,read) => {
      if (top.isBlocked) throw new DOMException('No','NotAllowedError');
      top.copied = [kind,await read()];
    };
    Object.defineProperty(navigator,'clipboard',{value:{writeText:words => write('text',() => words),
      write:([item]) => write('picture',async () => (await item.getType('image/png')).type)}});
  });
  const time = new Date().toISOString(),files = Object.assign({},...Object.values(samples).map(sample => sample.files));
  await openWithDisks(page,{talks:{kinds:[{from_user:true,text:'Show it',time},{from_user:false,text:reply,time}]},disks:{'':createDisk(FOLDER,files)}});
  await openChat(page,{title:'Kinds',session:'kinds',folder:FOLDER});
  const app = appOf(page),answer = app.locator('#chat .reply').first(),problems = [];
  await answer.waitFor();
  const shoot = name => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/embeds-kinds-${name}.png`});
  const boxOf = async name => {
    const box = answer.locator(`.reply-embed[data-path="${name}"]`);
    await box.evaluate(element => element.scrollIntoView({block:'center'}));
    await box.locator('.embed-head,.embed-note').first().waitFor();
    // A page and a film say their size a little later.
    await page.waitForTimeout(250);
    return box;
  };
  const copied = async button => {
    await page.evaluate(() => {top.copied = undefined});
    await button.click();
    await page.waitForFunction(() => top.copied);
    return page.evaluate(() => top.copied[1]);
  };
  const noScroll = box => box.locator('.embed-body').evaluate(body => {
    const inside = [body,...body.querySelectorAll('*')].filter(el => !el.closest('audio,video') && el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY));
    const frame = body.querySelector('iframe');
    return !inside.length && (!frame || frame.offsetHeight > 1800);
  });

  for (const [kind,{short,long,copied:wanted}] of Object.entries(samples)) {
    const small = await boxOf(short);
    if (await small.locator('.embed-copy').count() !== 1) problems.push(`${kind} has no Copy`);
    if (await small.locator('.embed-grow').isVisible()) problems.push(`${kind} fits and has Expand`);
    assert.ok(await small.evaluate((box,kind) => box.classList.contains('embed-' + kind),kind),`${short} is not drawn as ${kind}`);
    const box = await boxOf(long ?? short),copy = box.locator('.embed-copy');
    if (await copy.count() !== 1) continue;
    assert.equal(await copied(copy),wanted,`Copy of ${kind} gives something else`);
    if (!long) continue;
    const grow = box.locator('.embed-grow');
    if (!await grow.isVisible()) {
      problems.push(`${kind} does not fit and has no Expand`);
      continue;
    }
    const closed = await box.evaluate(el => el.offsetHeight);
    await grow.focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    assert.equal(await grow.innerText(),'Collapse');
    assert.ok(await box.evaluate(el => el.offsetHeight) > closed + 50,`${kind} did not grow`);
    assert.ok(await noScroll(box),`${kind} still scrolls inside`);
    // Far below its start the header is still there, and it stays where it is when the content closes.
    const chat = app.locator('#chat');
    await chat.evaluate((chat,height) => {chat.scrollTop += height},Math.min(700,await box.evaluate(el => el.offsetHeight) - 300));
    await page.waitForTimeout(100);
    const top = () => box.locator('.embed-head').evaluate(head => head.getBoundingClientRect().top - document.querySelector('#chat').getBoundingClientRect().top);
    const before = await top();
    assert.ok(before > -1,`the header of ${kind} left the view: ${before}`);
    if (kind === 'code') await shoot('open');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    assert.ok(Math.abs(await top() - before) < 2,`the header of ${kind} moved from ${before} to ${await top()}`);
    assert.ok(Math.abs(await box.evaluate(el => el.offsetHeight) - closed) < 2,`${kind} did not close to its height`);
    assert.equal(await grow.innerText(),'Expand');
  }
  assert.deepEqual(problems,[]);
  assert.equal(await copied((await boxOf('src/pay.js:2-4')).locator('.embed-copy')),lines(4).split('\n').slice(1).join('\n'));
  assert.equal(await answer.locator('.reply-embed[data-path="src/pay.js:2-4"] .embed-range').innerText(),'lines 2–4');
  const quote = answer.locator('.copy-quote .copy-block');
  await quote.scrollIntoViewIfNeeded();
  assert.equal(await copied(quote),'A **rule** of the bank.');
  const own = answer.locator('.reply-embed[data-embed=page]');
  await own.scrollIntoViewIfNeeded();
  assert.equal((await copied(own.locator('.embed-copy'))).trim(),'<p>Own page</p>');

  // The program that Files uses opens the file too.
  const code = await boxOf('src/pay.js:2-4');
  await code.locator('.open-with .main-cell').click();
  await page.waitForFunction(() => asked.some(({action,file,line}) => action === 'open' && file.endsWith('src/pay.js') && line === 2));
  await page.evaluate(() => {top.isBlocked = true});
  for (const name of ['src/pay.js','low.svg']) {
    await (await boxOf(name)).locator('.embed-copy').click();
    await app.getByText('Could not copy').first().waitFor();
  }

  // The gaps of the bar are those of all bars, also in a narrow chat, and an opened content stays open there.
  const long = await boxOf('long.md');
  await long.locator('.embed-grow').click();
  for (const [name,size] of Object.entries({wide:WIDE,narrow:NARROW})) {
    await page.setViewportSize(size);
    for (const file of ['src/pay.js','low.svg','data.bin','short.html','long.md']) {
      const box = await boxOf(file);
      assert.deepEqual((await app.locator('body').evaluate(uneven)).problems,[],`${file}, ${name}`);
      const {height,over} = await box.locator('.embed-head').evaluate(head => ({height:head.offsetHeight,over:head.scrollWidth - head.clientWidth}));
      assert.ok(over <= 0,`the bar of ${file} is ${over}px too wide, ${name}`);
      assert.equal(height,file === 'data.bin' ? 42 : 43);
      await shoot(`${name}-${file.replace(/\W/g,'-')}`);
    }
  }
  assert.equal(await long.locator('.embed-grow').innerText(),'Collapse');
  await page.setViewportSize(WIDE);

  // The agent goes on, and what the user opened stays open and in its place.
  await boxOf('long.md');
  const place = () => long.evaluate(el => [el.getBoundingClientRect().top,el.offsetHeight]);
  const before = await place();
  await page.evaluate(async () => {
    tell('kinds',{sessionUpdate:'user_message',messageId:'u2',content:[{type:'text',text:'More'}]});
    tell('kinds',{sessionUpdate:'state_update',state:'running'});
    for (let i = 0; i < 30; i++) {
      tell('kinds',{sessionUpdate:'agent_message_chunk',messageId:'a9',content:{type:'text',text:`Word ${i}\n\n`}});
      await new Promise(resolve => setTimeout(resolve,16));
    }
  });
  await app.getByText('Word 29').waitFor({state:'attached'});
  assert.deepEqual(await place(),before,'the opened content moved');
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log(`Copy and Expand work for ${Object.keys(KINDS).join(', ')}, a quote and an own page.`);
})().catch(error => {
  console.error(error);
  process.exit(1);
});
