// Creative Studio in the real Circus: its watcher, Circus Core that downloads the studio, Pi with a model that has fixed
// answers, and real viewers. The works are the samples of the studio. Neither CI nor run.mjs runs it, see "Creative Studio" in docs/extensions.md.
const assert = require('node:assert/strict');
const path = require('node:path');
const {cpSync,existsSync,mkdtempSync,readFileSync,readdirSync,realpathSync,rmSync,writeFileSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {chromium} = require('../lib/browser.cjs');
const {startApp} = require('../lib/real-app.cjs');

const SERVERS = path.join(__dirname,'../../src/built-in/creative-studio/server/'),WORKS = mkdtempSync(path.join(tmpdir(),'studio-works-')),project = kind => path.join(WORKS,kind);
process.once('exit',() => rmSync(WORKS,{recursive:true,force:true}));
const DOWNLOAD_MS = 120000;
const MANY = 20;
/** The build machine draws without a graphics card. */
const DRAW_MS = 90000;
/** An empty viewer has only its background there. */
const LEAST_SHARE = .005;

const pause = ms => new Promise(done => setTimeout(done,ms));

/** The programs of this Circus that run now: [{script, words, env}]. */
function processesOf(home) {
  return readdirSync('/proc').filter(name => /^\d+$/.test(name)).flatMap(pid => {
    try {
      const [cmdline,environ] = ['cmdline','environ'].map(name => readFileSync(`/proc/${pid}/${name}`,'utf8').split('\0'));
      return environ.includes('HOME=' + home) ? [{script:cmdline[1] ?? '',words:cmdline.slice(2),env:environ}] : [];
    } catch {
      // It ended meanwhile.
      return [];
    }
  });
}
/** Returns the folder of the studio when the agent host has downloaded it. It does so without a project or a chat. */
async function findStudio(home) {
  const folder = path.join(home,'state/circus-core/check/agents/packages/creative-studio/studio/current');
  for (const end = Date.now() + DOWNLOAD_MS; Date.now() < end; await pause(250)) if (existsSync(folder)) return folder;
  throw new Error('Circus did not get the studio');
}

let circus;
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:[
    // Chrome on Linux draws on the processor: with less than these flags a viewer stays empty without an error.
    '--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader','--use-angle=vulkan',
    // A viewer draws less for a program than for a person.
    '--disable-blink-features=AutomationControlled',
    // WebView2 lets the page of the app reach this computer, and this browser asks first.
    '--disable-features=LocalNetworkAccessChecks']});
  circus = await startApp(browser);
  const {page,app,model,chat} = circus,eye = await browser.newPage();
  page.setDefaultTimeout(12000);
  const studio = await findStudio(circus.home),VIEWERS = path.join(studio,'viewers');
  const pin = require('../../src/built-in/creative-studio/package.json').circus.packages.studio;
  const {version} = require(path.join(studio,'package.json'));
  assert.equal(path.basename(realpathSync(studio)),pin.sha256);
  assert.ok(pin.url.endsWith('/v' + version + '/creative-studio-' + version + '.tar.gz'));
  console.log('Installed Creative Studio',version,pin.sha256);
  for (const kind of ['anim','3d','2d','sound','motion']) cpSync(path.join(VIEWERS,kind,'tests/project'),project(kind),{recursive:true});
  for (let i = 1; i <= MANY; i++) cpSync(path.join(project('anim'),'animations/hop.js'),path.join(project('anim'),`animations/hop-${i}.js`));
  const programs = () => processesOf(circus.home).flatMap(({script,words}) => script.startsWith(SERVERS) ? [[script.slice(SERVERS.length),...words].join(' ').trim()] :
    script.startsWith(VIEWERS) ? ['a viewer'] : []);
  const viewers = () => programs().filter(name => name.startsWith('viewer.mjs')).length;

  let count = 0;
  const failures = [];
  const shot = name => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/${String(++count).padStart(2,'0')}-${name}.png`});
  // The steps after a failed one still show the interface.
  async function step(name, run) {
    try {
      await run();
      console.log('ok  ',name);
    } catch (error) {
      failures.push(name);
      console.error('FAIL',name,error);
      await shot('failed-' + name.replaceAll(' ','-'));
      await page.keyboard.press('Escape');
    }
  }
  page.on('console',message => message.type() === 'error' && console.log('page:',message.text().slice(0,300),message.location().url.slice(0,200)));
  page.on('pageerror',error => console.log('page:',error.stack.slice(0,600)));

  const files = app.locator('#docFiles'),tree = files.locator('.file-tree'),search = tree.locator('input'),filter = tree.locator('.tree-only');
  const row = name => tree.locator('.tree-row').filter({has:page.locator(`bdi:text-is("${name}")`)}).filter({visible:true});
  const view = files.locator('.studio-view').filter({visible:true}),title = files.locator('.file-path>span');
  const isFiltered = () => filter.getAttribute('aria-pressed').then(value => value === 'true');
  const middle = async (locator, x = .5, y = .5) => {
    const box = await locator.boundingBox();
    return [box.x + box.width * x,box.y + box.height * y];
  };
  const showTree = async () => {if (!await tree.isVisible()) await files.locator('.files-toggle').click()};
  const find = async name => {
    await showTree();
    await search.fill(name);
    await row(name).first().click();
    assert.equal(await title.innerText(),name);
  };
  /** The share of the middle of a frame that does not have its most common color. */
  const drawnShare = async frame => eye.evaluate(async data => {
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob()),{width,height} = image;
    const brush = new OffscreenCanvas(width,height).getContext('2d'),count = new Map();
    brush.drawImage(image,0,0);
    const pixels = new Uint32Array(brush.getImageData(width / 4 | 0,height / 4 | 0,width / 2 | 0,height / 2 | 0).data.buffer);
    for (const pixel of pixels) count.set(pixel & 0xf8f8f8,(count.get(pixel & 0xf8f8f8) ?? 0) + 1);
    return 1 - Math.max(...count.values()) / pixels.length;
  },(await frame.screenshot()).toString('base64'));
  const drawn = async view => {
    const frame = view.locator('iframe');
    await frame.contentFrame().locator('canvas, #art > svg').first().waitFor();
    let share = 0;
    for (const end = Date.now() + DRAW_MS; Date.now() < end && share < LEAST_SHARE; await pause(500)) share = await drawnShare(frame);
    assert.ok(share >= LEAST_SHARE,'the viewer draws nothing');
    assert.equal(await view.locator('.card-empty').count(),0,'the view shows a fault');
  };
  const popup = app.locator('.review-thread:visible');
  const comment = async (view, text, target) => {
    const frame = view.locator('iframe').contentFrame();
    await frame.locator('.cs-comment').click();
    const at = await middle(frame.locator(target));
    await page.mouse.click(...at);
    await popup.locator('[data-act=comment]').click();
    await popup.locator('textarea').fill(text);
    await shot('comment');
    await popup.locator('textarea').press('Enter');
    await popup.waitFor({state:'hidden'});
  };
  const asked = async (text, pictures = 1) => {
    for (let i = 0; i < 40 && !model.asked.some(message => message.includes(text)); i++) await page.waitForTimeout(250);
    const message = model.asked.find(message => message.includes(text));
    assert.ok(message,'the agent did not get: ' + text);
    assert.equal(message.split('[picture]').length - 1,pictures,'wrong count of pictures with: ' + text);
    console.log('asked:',JSON.stringify(message));
    return message;
  };
  await step('chat',async () => {
    model.answer('Make a walk','I changed anim/animations/hop.js. See [the walk](anim/animations/steps/slip.js).');
    await page.waitForFunction(() => runner.agents?.on().agents().length);
    await page.evaluate(([title,folder]) => runner.openStored(document.querySelector('iframe').contentWindow,{title,state:{harness:'pi',folder}}),['Walk',WORKS]);
    await app.locator('#input:visible').waitFor();
    await chat.send('Make a walk');
    await chat.answered('I changed');
  });
  await step('menu of the chat',async () => {
    // The row comes when Circus has found the works.
    const own = page.getByRole('menuitem',{name:'Work in Creative Studio'});
    for (let left = 15; left; left--) {
      await page.locator('.row[data-id]').filter({hasText:'Make a walk'}).first().click({button:'right'});
      if (await own.isVisible()) break;
      await page.keyboard.press('Escape');
      await page.waitForTimeout(1000);
    }
    await shot('menu');
    await own.click();
    await row('bell').waitFor();
    await shot('assets');
    assert.ok(await isFiltered(),'Files shows all files');
    assert.equal(await view.count(),0,'a work opened by itself');
    assert.equal(viewers(),0,'a viewer runs before the user opens a work');
    for (const [name,kind] of [['hop','Animation'],['stool','3D model'],['hut','Picture'],['bell','Sound'],['flight','Animation']]) {
      assert.match(await row(name).first().innerText(),new RegExp(kind),name);
      assert.ok(await row(name).first().locator('svg').count(),name + ' has no icon');
    }
  });
  await step('viewer that fails',async () => {
    assert.equal(viewers(),0,'a viewer runs before the user opens a file');
    const server = path.join(VIEWERS,'sound/server.mjs'),source = readFileSync(server);
    writeFileSync(server,"console.error('No sounds here');process.exit(1);");
    try {
      await find('bell');
      await files.locator('.card-empty',{hasText:'No sounds here'}).waitFor();
      await shot('viewer-failed');
    } finally { writeFileSync(server,source); }
    await find('hop');
    await drawn(view);
    for (let i = 0; i < 40 && viewers() > 1; i++) await page.waitForTimeout(500);
    assert.equal(viewers(),1,'a viewer runs after the user left its work');
  });
  await step('kinds',async () => {
    // A viewer that failed starts again by itself, once in a minute.
    await find('bell');
    await view.locator('.card-empty').waitFor({state:'hidden',timeout:90000});
    for (const name of ['stool','hut','bell','flight','hop']) {
      await find(name);
      await drawn(view);
      const frame = view.locator('iframe').contentFrame();
      await frame.locator('.cs-row[data-id]').first().waitFor({timeout:DRAW_MS});
      await frame.locator('.cs-comment').waitFor();
      assert.equal(await frame.locator('.cs-scale').count(),['stool','hut'].includes(name) ? 0 : 1,name);
      await shot(name);
    }
    // A viewer with a fault of its own shows it.
    await page.waitForTimeout(6000);
    assert.equal(await files.locator('.card-empty').filter({visible:true}).count(),0,'Circus complains about a viewer that answers');
  });
  await step('theme in an open viewer',async () => {
    const frame = view.locator('iframe').contentFrame(),button = frame.locator('.cs-comment');
    const opened = await button.evaluate(() => performance.timeOrigin);
    const apply = theme => app.locator('html').evaluate((_,value) => window.demo.themes.apply(value),theme);
    try {
      await apply({style:'Minimal',mode:'Dark',palette:'Mist',radius:2});
      await frame.locator('html[data-style=Minimal][data-theme=ink][data-palette=Mist]').waitFor();
      assert.equal(await button.evaluate(el => getComputedStyle(el).borderRadius),'2px');
      await shot('theme');
    } finally {
      await apply({style:'Circus'});
    }
    await frame.locator('html[data-style=Circus][data-theme=paper]').waitFor();
    assert.equal(await button.evaluate(el => getComputedStyle(el).borderRadius),'5px');
    assert.equal(await button.evaluate(() => performance.timeOrigin),opened);
  });
  await step('folders above a work',async () => {
    await find('slip');
    await drawn(view);
    const names = files.locator('.file-path .breadcrumbs button:not([hidden])');
    assert.equal((await names.allInnerTexts()).at(-1),'steps');
    await names.last().click();
    await tree.locator('.tree-row:focus').filter({hasText:'steps'}).waitFor();
    assert.ok(await isFiltered(),'the filter went away, but the folder has works');
    assert.equal(await title.innerText(),'slip','the work did not stay');
    await shot('folder');
    await filter.click();
    await names.last().click();
    await tree.locator('.tree-row:focus').filter({hasText:'steps'}).waitFor();
    await shot('folder-of-all-files');
  });
  await step('comment',async () => {
    model.answer('And this','The knee is higher.');
    await comment(view,'Lift the knee','#frame');
    await files.locator('.review-count',{hasText:'1'}).waitFor();
    assert.equal(await view.locator('.picture-pin:not(.sent)').count(),1);
  });
  let restarted;
  await step('restart',async () => {
    await circus.reload();
    restarted = Date.now();
    await drawn(view);
    assert.equal(await title.innerText(),'slip');
    assert.equal(await view.locator('.picture-pin:not(.sent)').count(),1,'the comment did not come back');
    await shot('restart');
  });
  await step('go to a comment',async () => {
    // From the message, also when Files shows another work.
    await find('hop');
    await drawn(view);
    await app.locator('.annotations [data-click=toggle]').click();
    await app.locator('.annotations .jump-note').first().click();
    await popup.waitFor();
    assert.equal(await title.innerText(),'slip');
    await shot('go-to-comment');
    await page.keyboard.press('Escape');
    await app.locator('.annotations [data-click=toggle]').click();
  });
  await step('send',async () => {
    await app.locator('#input').fill('And this');
    await app.locator('#input').press('Enter');
    await asked('Lift the knee');
    await chat.answered('The knee is higher.');
    assert.equal(await view.locator('.picture-pin:not(.sent)').count(),0,'a sent comment looks as if it waits');
    await shot('answered');
  });
  await step('link in an answer',async () => {
    await find('hop');
    await app.locator('#chat .reply').getByText('the walk').first().click();
    await drawn(view);
    assert.equal(await title.innerText(),'slip');
    await shot('from-link');
  });
  await step('SVG animation',async () => {
    await find('flight');
    await drawn(view);
    const frame = view.locator('iframe').contentFrame(),time = frame.locator('#time'),plane = frame.locator('#plane');
    await time.press('Home');
    await frame.locator('#play').click();
    await frame.locator('#clock').filter({hasNotText:'0.00 /'}).waitFor();
    await time.press('Space');
    await time.press('Home');
    await time.press('ArrowRight');
    const pose = await plane.getAttribute('transform');
    await time.press('ArrowLeft');
    assert.notEqual(await plane.getAttribute('transform'),pose);
    await time.press('ArrowRight');
    assert.equal(await plane.getAttribute('transform'),pose);
    await frame.locator('#near').click();
    await frame.locator('.cs-chosen[data-id="near"]').waitFor();
    assert.equal(await popup.count(),0,'selection opened a comment');
    await frame.locator('.cs-plus').click();
    assert.equal(await frame.locator('.cs-mag').innerText(),'125%');
    await shot('flight');
    model.answer('Move the plane','The plane moved.');
    await comment(view,'Move the plane','#art');
    await frame.locator('#marks button').waitFor();
    await time.press('End');
    await view.locator('.picture-pin').waitFor({state:'hidden'});
    await frame.locator('#marks button').click();
    await view.locator('.picture-pin').waitFor();
    await app.locator('#input').press('Enter');
    const message = await asked('Move the plane');
    const place = message.match(/0\.017 s, x (\d+), y (\d+) in the 760 × 278 animation/);
    assert.ok(place && Math.hypot(+place[1] - 380,+place[2] - 139) < 5,'the center of the enlarged frame: ' + message);
    await chat.answered('The plane moved.');
  });
  await step('many works',async () => {
    // A browser keeps about 16 views with WebGL.
    for (let i = 1; i <= MANY; i++) {
      await find('hop-' + i);
      await drawn(view);
    }
    await find('hop');
    await drawn(view);
    await shot('after-many');
    await find('flight');
  });
  await step('off',async () => {
    // The window from before the restart said nothing, so Circus keeps its servers for five minutes.
    await page.waitForTimeout(Math.max(0,restarted + 315000 - Date.now()));
    assert.ok(viewers() > 0,'no viewer runs for the open files');
    await page.keyboard.press('Control+,');
    await page.locator('#sections').getByRole('button',{name:'Extensions'}).click();
    await app.locator('[data-extension=creative-studio]').uncheck();
    await shot('off');
    await page.getByRole('button',{name:'Back',exact:true}).click();
    await files.waitFor();
    await shot('after-off');
    // A page that the user left draws again when it opens.
    assert.equal(await view.count(),0);
    assert.equal(await title.innerText(),'flight.js');
    // A program waits some seconds for the next user.
    for (let i = 0; i < 40 && programs().length; i++) await page.waitForTimeout(500);
    assert.deepEqual(programs(),[],'a program still runs');
  });
  if (failures.length) throw new Error('Failed: ' + failures.join(', '));
  console.log('PASS Creative Studio in Circus');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => {
  await circus?.close();
  process.exit();
});
