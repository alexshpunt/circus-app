// Files, pictures, HTML and pages in the answers of the agent and in its questions.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const FOLDER = '/home/ada/shop';
// A drawing of 240 x 120 pixels.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAPAAAAB4CAMAAAD7aI8VAAAADFBMVEUAAADi6vZGeMjmlkaCBkkMAAABMklEQVR42u3cQRKCUAwEUX97/zu7tsoSRE0g03MC3hLIzG2F5SZYsGDBggULFixYsGDBggUL3hmeMxvM6wwF8y7jwGxnEph9mQJmfyaA+SyHn+b+s3wHhiLxScBQJT4FmGO5LBgKxScAQ6W4Hwyl4nYw1Iq7wVAsbgZDtbgXDOViwZVgqBd3gqFB3AiGDrHgMjC0iAVXgaFHLLgIDE1iwYL/AoYusWDB/wBDm1iwYMHfg6FPLFiwYMGCBQsWLFiwYMGCfR8WLFiw36UFC/bvoeAEsEct48Eepo0He1w6Hhx3L513EW/JYz44rreU10zL6x7mtUvz+sN5DfG8DYAVt/Kw8nY88pZaVtwWzwfktaaA4/a0ts3rCnET7wh6XSjuWgoWLFiwYMGCBQsWLFiw4ETwA3jlszJNMMpAAAAAAElFTkSuQmCC','base64');
const REPLY = `![Round icon](docs/round.png)

<img src="${FOLDER}/docs/round.png" alt="Tag" width="40">

<img src="${FOLDER}/docs/round.png" alt="It &quot;works&quot;" frame="none">

![The payment](src/pay.js:3-4)

![](docs/plan.md)

![Report](report.html)

![Lost](docs/lost.png)

A list is Vec<String>. Press <kbd>Enter</kbd><img src=x onerror="top.hacked=1">, or [bad](javascript:top.hacked=1). See [line](src/pay.js#L7) and <a href="https://evil.example/login" title="https://bank.example">https://bank.example</a>.

<details><summary>More</summary>

**Inside**

</details>

| a | b |
| --- | --- |
| 1<br>2 | <mark>3</mark> |

<div class="reply-block" data-language="question" onclick="top.hacked=1">Plain</div>

<script>try{parent.document.body.dataset.hacked=1}catch{document.write('<p id=safe>safe</p>')}</script>

\`\`\`html live
<style>body{color-scheme:light dark;color:light-dark(#222936,#e2e6ee)}button{color:red}</style>
<form><input name="size" value="42"><button>Order</button></form>

<p><a id="far" href="https://one.example/" onmousedown="if(window.swap)this.href='https://two.example/'">One</a></p><p id="count">0</p><button id="more" onclick="count.textContent=+count.textContent+1">More</button><img src="docs/round.png">
<div style="height:200px"></div>
\`\`\`

\`\`\`html
<b>source</b>
\`\`\`

<!doctype html>
<html><body>

<h1>Whole page</h1>

</body></html>

\`\`\`question
Which icon? ![Both](docs/round.png)
Context: docs/plan.md
Context: docs/round.png
- ![Round](docs/round.png) | softer
- Square
\`\`\`
`;

// A transparent heading can have the right text color but a white sheet behind it outside the frame.
// Compare its border (the text color) with the empty space on the right, as the browser drew them.
async function checkHeading(page,heading,theme) {
  await heading.hover({trial:true});
  const shot = await heading.screenshot({scale:'css'});
  const [ink,paper] = await page.evaluate(async data => {
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob());
    const pen = new OffscreenCanvas(image.width,image.height).getContext('2d');
    pen.drawImage(image,0,0);
    const pixel = x => pen.getImageData(x,image.height >> 1,1,1).data[0];
    return [pixel(6),pixel(image.width - 6)];
  },shot.toString('base64'));
  assert.ok(theme === 'ink' ? ink > 128 && paper < 128 : ink < 128 && paper > 128,
    theme+' report: text '+ink+', background '+paper);
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({colorScheme:null,reducedMotion:'reduce',viewport:{width:1400,height:900}}),errors = [];
  // Start dark: the browser chooses the canvas of the frame when the page loads.
  await page.addInitScript(() => {
    if (window === top) localStorage.setItem('circus.themes',JSON.stringify({current:{style:'Circus',mode:'Dark'}}));
  });
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  const files = {'docs/round.png':PNG,'docs/plan.md':'# The plan\n','src/pay.js':Array.from({length:20},(_,i) => 'line' + (i + 1) + '();').join('\n'),
    'report.html':`<style>:root{color-scheme:light dark}body{min-height:800px}h1{border-left:12px solid currentColor}</style>
      <h1 id="report">Report</h1><img src="docs/round.png">`};
  const time = new Date().toISOString();
  // The form of a question needs the stored messages.
  await openWithDisks(page,{talks:{embeds:[{from_user:true,text:'Show it',time},{from_user:false,text:REPLY,time}]},disks:{'':createDisk(FOLDER,files)}});
  await openChat(page,{title:'Embeds',session:'embeds',folder:FOLDER});
  const app = appOf(page),reply = app.locator('#chat .reply').first();
  await reply.waitFor();
  const see = async locator => {
    await locator.waitFor?.({state:'attached'});
    await locator.scrollIntoViewIfNeeded();
    return locator;
  };
  // Each place loads when it comes near the screen.
  for (const box of await reply.locator('.reply-embed').all()) await box.evaluate(async element => {
    element.scrollIntoView({block:'center'});
    for (let i = 0; i < 60 && !element.childElementCount; i++) await new Promise(resolve => setTimeout(resolve,50));
  });

  const picture = await see(reply.locator('.response>p img[alt="Round icon"]').first());
  assert.ok(await picture.evaluate(image => image.naturalWidth === 240));
  assert.equal(await reply.locator('img[alt=Tag]').evaluate(image => image.style.width),'40px');
  assert.deepEqual(await reply.locator('.embed-text.code-rows code').allTextContents(),['line3();','line4();']);
  assert.equal(await reply.locator('.response>p .embed-text.md h1').innerText(),'The plan');
  assert.equal(await reply.getByText('No file docs/lost.png').count(),1);
  assert.equal(await reply.getByText('A list is Vec<String>.').count(),1,'a name in angle brackets went away');
  assert.equal(await reply.locator('kbd').innerText(),'Enter');
  assert.equal(await reply.locator('a[href^=javascript]').count(),0);
  assert.equal(await reply.locator('details:not([class]) strong').textContent(),'Inside');
  assert.equal(await reply.locator('.copy-table .copy-block').count(),1,'the table lost its Copy');
  assert.equal(await reply.locator('mark').innerText(),'3');
  assert.equal(await reply.locator('[data-language=question]').count(),1,'the text of the agent made a block of an extension');
  assert.equal(await reply.locator('pre',{hasText:'<b>source</b>'}).count(),1,'an ordinary block of HTML shows its source');

  // The pages run, but reach nothing around them.
  const frames = () => page.frames().filter(frame => frame.url() === 'about:srcdoc');
  const frameWith = async selector => {
    for (let i = 0; i < 80; i++) {
      for (const frame of frames()) if (await frame.locator(selector).count().catch(() => 0)) return frame;
      await page.waitForTimeout(50);
    }
    throw new Error('No page has ' + selector);
  };
  await frameWith('#safe');
  await frameWith('h1:text("Whole page")');
  const report = await frameWith('#report');
  assert.match(await report.locator('img').getAttribute('src'),/^data:image\/png/);
  const live = await frameWith('#more');
  // The browser draws no frame that is off the screen, so the frame itself comes first.
  await see(await live.frameElement());
  await live.locator('#more').click();
  // The root chooses the canvas, the body chooses the labels. They must agree, also after a switch.
  const root = app.locator('html');
  assert.equal(await root.getAttribute('data-theme'),'ink');
  const grow = reply.locator('.reply-embed:has(.from-file) .embed-grow');
  for (const [theme,ink] of [['ink','rgb(226, 230, 238)'],['paper','rgb(34, 41, 54)']]) {
    await root.evaluate((el,theme) => el.dataset.theme = theme,theme);
    await live.waitForFunction(color => getComputedStyle(document.body).color === color,ink);
    const canvas = await live.evaluate(() => {
      const root = document.documentElement;
      root.style.color = 'light-dark(#222936,#e2e6ee)';
      return getComputedStyle(root).color;
    });
    assert.equal(canvas,ink,theme+' canvas and text');
    await see(await report.frameElement());
    await checkHeading(page,report.locator('#report'),theme);
    await grow.click();
    assert.equal(await grow.getAttribute('aria-expanded'),'true');
    await checkHeading(page,report.locator('#report'),theme);
    await grow.press('Enter');
    await see(await live.frameElement());
    assert.equal(await live.locator('#count').innerText(),'1');
  }
  assert.match(await live.locator('img').getAttribute('src'),/^data:image\/png/);
  const height = await (await live.frameElement()).evaluate(frame => frame.offsetHeight);
  assert.ok(height > 380 && height < 480,'the page is not as high as its content: ' + height);
  await live.getByRole('button',{name:'Order'}).click();
  await page.waitForFunction(() => [...document.querySelectorAll('iframe')].some(frame => /size: 42/.test(frame.contentDocument?.querySelector('#input')?.value)));
  assert.equal(await page.evaluate(() => window.hacked ?? [...document.querySelectorAll('iframe')].find(frame => frame.contentDocument?.body.dataset.hacked)?.title),undefined);

  // Every link says where it leads, and not what the agent says about it.
  const tip = app.locator('.tooltip:popover-open'),leads = text => tip.filter({hasText:text}).waitFor();
  const away = () => page.mouse.move(2,450);
  const bank = await see(reply.locator('a',{hasText:'bank.example'}));
  await bank.hover();
  await leads(/^https:\/\/evil\.example\/login$/);
  assert.equal(await tip.locator('strong').innerText(),'evil.example');
  assert.equal(await bank.getAttribute('title'),null,'the tooltip of the system names another place');
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/embeds-link.png'});
  await away();
  await tip.waitFor({state:'hidden'});
  await reply.locator('a',{hasText:'line'}).hover();
  await leads('/home/ada/shop/src/pay.js:7');
  await away();
  // The frame of a page tells the app. A script that changes the address between the look and the press wins nothing.
  await see(await live.frameElement());
  const far = live.locator('#far');
  await far.hover();
  await leads(/^https:\/\/one\.example$/);
  const [tipBox,farBox] = [await tip.boundingBox(),await far.boundingBox()];
  assert.ok(Math.abs(tipBox.y - farBox.y - farBox.height) < 12 || Math.abs(tipBox.y + tipBox.height - farBox.y) < 12,'the address is not next to its link');
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/embeds-link-page.png'});
  await live.evaluate(() => {window.swap = true});
  await far.click();
  await leads(/^https:\/\/two\.example$/);
  const address = app.locator('.browser input').first();
  assert.ok(!await address.isVisible(),'the press opened an address that nobody saw');
  await far.click();
  // The next press opens the address that shows.
  await address.waitFor();
  assert.match(await address.inputValue(),/two\.example/);
  await page.keyboard.press('Control+w');
  await away();

  // The question shows its pictures and its files, and the answer has their words.
  const ask = reply.locator('.ask');
  await see(ask);
  await see(ask.locator('.ask-row img[alt=Round]'));
  await see(ask.locator('.ask-prompt img[alt=Both]'));
  await see(ask.locator('.embed-text.md h1'));
  await ask.locator('.ask-row').first().click();
  assert.equal(await ask.locator('.ask-row').first().getAttribute('aria-checked'),'true');
  assert.ok(!await app.locator('#imageViewer').isVisible(),'a press on an option opens its picture');
  if (process.env.SHOTS) {
    const shoot = async (name,place) => {
      await see(place);
      await page.waitForTimeout(600);
      await page.screenshot({path:`${process.env.SHOTS}/embeds-${name}.png`});
    };
    await shoot('question',ask);
    await shoot('files',picture);
    await shoot('pages',await live.frameElement());
    await page.setViewportSize({width:520,height:900});
    await shoot('narrow-files',picture);
    await shoot('narrow-question',ask);
    await page.setViewportSize({width:1400,height:900});
  }

  // A picture without a frame is a part of the text. Only the menu of the right button works on it.
  const plain = await see(reply.locator('[data-frame=none] img'));
  assert.deepEqual(await plain.evaluate(image => ({title:image.title,width:image.offsetWidth,buttons:image.closest('.reply-embed').querySelectorAll('button,a').length,
    framed:image.closest('.reply-embed').matches('.framed')})),{title:'It "works"',width:240,buttons:0,framed:false});
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/embeds-plain.png'});
  await plain.click();
  assert.ok(!await app.locator('#imageViewer').isVisible(),'a press on a picture without a frame opens it');
  await plain.click({button:'right'});
  await app.locator('.picture-menu').getByText('Copy',{exact:true}).waitFor();
  await page.keyboard.press('Escape');

  await see(picture);
  await picture.click();
  await app.locator('#imageViewer').waitFor();
  await page.keyboard.press('Escape');
  await (await see(reply.locator('.embed-head a',{hasText:'pay.js'}))).click();
  await app.locator('#docFiles .review-page:not([hidden]) [data-row="2"]').waitFor();
  assert.deepEqual(errors,[]);
  await page.close();
  await require('./lib/file-contrast.cjs')(await browser.newPage({viewport:{width:1400,height:900},reducedMotion:'reduce'}));
  await browser.close();
  console.log('Files, pictures, HTML, pages and questions show in the answers.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
1883766
