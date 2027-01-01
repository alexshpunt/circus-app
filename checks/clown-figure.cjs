// A clown stands in its chat as a moving figure: what it does by the state of the chat, its places, the switch of the user and a
// picture of the user with the same face in the sidebar.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');

const PICTURE = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#2f7d4f"/><circle cx="32" cy="38" r="20" fill="#f2c14e"/><path d="M12 24 20 6l10 14zM52 24 44 6 34 20z" fill="#f2c14e"/></svg>');
const errors = [];
const shot = async (page, name) => {if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/clown-figure-${name}.png`})};

async function open(browser, options) {
  const page = await browser.newPage({viewport:{width:1500,height:860},...options});
  page.setDefaultTimeout(10_000);
  // Beside a narrow text is room for the figure.
  await page.addInitScript(() => localStorage.setItem('circus.text-width','narrow'));
  page.on('pageerror',error => errors.push(error.stack ?? error.message));
  await page.goto(pathToFileURL('prototype.html').href+'#projects');
  const app = appOf(page);
  const guide = app.locator('#projects').locator('#clowns .children .row').first();
  await guide.locator('.primary').click();
  await app.getByRole('heading',{name:'Hi! I am Ringmaster.'}).waitFor();
  return {page,app,guide,figure:app.locator('.clown-figure')};
}
async function ask(app, words) {
  await app.locator('#input').fill(words);
  await app.locator('#input').press('Enter');
}

/** What a working agent makes of its turn. The prototype has no agent with steps in the chat of a clown. */
const play = (app, step) => app.locator('body').evaluate((_, step) => {
  const turn = window.playedTurn ??= {tools:[]};
  turn.tools = step === 'tool' ? [{live:true}] : [];
  turn.streaming = step === 'words';
  turn.fault = step === 'fault' && 'The connection ended.';
  window.demo.clownFigure.paint({turn,isRunning:!['done','fault'].includes(step),isFailed:false,isHome:false});
},step);

async function checkWork(browser) {
  const {page,app,guide,figure} = await open(browser);
  assert.equal(await figure.isVisible(),false,'an empty chat has its greeting');
  await ask(app,'How do I fork a chat?');
  await figure.waitFor();
  const doing = name => app.locator('.clown-figure[data-pose=' + name + ']').waitFor({timeout:20_000});
  await doing('glad');
  await shot(page,'glad');
  await doing('rest');

  await play(app,'think');
  await doing('think');
  await shot(page,'think');
  await page.waitForTimeout(500);
  // Steps that are over at once do not make it start to run again and again.
  const seen = figure.evaluate(async view => {
    const poses = new Set();
    for (const end = performance.now() + 2500; performance.now() < end; await new Promise(requestAnimationFrame)) poses.add(view.dataset.pose);
    return [...poses];
  });
  for (let i = 0; i < 4; i++) {
    await play(app,'tool');
    await page.waitForTimeout(150);
    await play(app,'think');
    await page.waitForTimeout(150);
  }
  assert.deepEqual(await seen,['think']);
  await play(app,'tool');
  await doing('work');
  await page.waitForTimeout(500);
  await shot(page,'work');
  await play(app,'fault');
  await doing('fall');
  await doing('down');
  await shot(page,'down');
  await play(app,'tool');
  await doing('up');
  await doing('work');
  await play(app,'words');
  await doing('talk');
  await play(app,'done');
  await doing('glad');
  await doing('rest');
  assert.equal(await figure.getAttribute('data-place'),'margin');
  // Only a blink and a breath draw: they are 40 pictures at most, and a movement has 60 in each second.
  await page.waitForTimeout(1000);
  const drawn = await figure.evaluate(async view => {
    let changes = 0;
    const watch = new MutationObserver(() => changes++);
    watch.observe(view.querySelector('.head'),{attributes:true});
    await new Promise(done => setTimeout(done,3000));
    return changes;
  });
  assert.ok(drawn < 45,'at rest it was drawn ' + drawn + ' times in 3 s');

  // The agent moves the figure by itself.
  await app.locator('body').evaluate(() => window.demo.clownFigure.move('bow'));
  await doing('bow');
  await page.waitForTimeout(700);
  await shot(page,'bow');
  await doing('rest');

  // A narrow window has no free space beside the text.
  await page.setViewportSize({width:600,height:860});
  await app.locator('.clown-figure[data-place=field]').waitFor();
  await shot(page,'narrow');
  await page.setViewportSize({width:1500,height:860});
  await app.locator('.clown-figure[data-place=margin]').waitFor();

  // The picture of the user gets the same eyes, nose and hat.
  const face = () => guide.locator('.primary .harness > image').first().getAttribute('href');
  const before = await face();
  await guide.click({button:'right'});
  await app.locator('.sidebar-menu.show').getByRole('menuitem',{name:'Change Icon'}).click();
  await app.locator('#projects').locator('.icon-picker [aria-expanded]').click();
  await app.locator('#projects').locator('[type=file]').setInputFiles({name:'fox.svg',mimeType:'image/svg+xml',buffer:Buffer.from(decodeURIComponent(PICTURE.split(',')[1]))});
  for (let tries = 0; tries < 50 && await face() === before; tries++) await page.waitForTimeout(100);
  const now = decodeURIComponent(await face());
  assert.ok(now.includes('<image') && now.includes('<circle r="4.7"'),'a picture with the nose of a clown: ' + now.slice(0,200));
  assert.ok((await figure.locator('.head image').getAttribute('href')).startsWith('data:image/png'),'the figure has the new picture at once');
  await app.locator('#projects').getByRole('button',{name:'Apply'}).click();
  await shot(page,'picture');

  // The switch in the settings.
  const sidebar = action => page.evaluate(action => document.querySelector('iframe:not([hidden])').contentWindow.demo.projects.setClownFigure(action),action);
  await sidebar('off');
  await figure.waitFor({state:'hidden'});
  await sidebar('on');
  await figure.waitFor();
  await page.close();
}

async function checkStill(browser) {
  const {page,app,figure} = await open(browser,{reducedMotion:'reduce'});
  await ask(app,'How do I fork a chat?');
  await figure.waitFor();
  await app.locator('.clown-figure[data-pose=rest]').waitFor({timeout:20_000});
  const {change} = require('./lib/theme-contrast.cjs');
  const cloth = () => figure.locator('.left > path').evaluate(path => getComputedStyle(path).stroke);
  const light = await cloth();
  await change(page,{style:'Circus',mode:'Dark'});
  await app.locator('html[data-theme=ink]').waitFor();
  assert.notEqual(await cloth(),light);
  await change(page,{style:'Minimal',mode:'Dark'});
  await figure.locator('.outline').waitFor();
  assert.equal(await figure.locator('.head image').isVisible(),false);
  assert.equal(await cloth(),await figure.evaluate(el => getComputedStyle(el).color));
  const watched = figure.evaluate(async view => {
    const seen = new Set();
    for (const end = performance.now() + 4000; performance.now() < end;) {
      seen.add(view.dataset.pose + ' ' + view.querySelector('.head').getAttribute('transform'));
      await new Promise(requestAnimationFrame);
    }
    return [...seen];
  });
  await play(app,'tool');
  const looks = await watched,poses = new Set(looks.map(look => look.split(' ')[0]));
  assert.ok(poses.size > 1,'the state of the chat changes the picture: ' + [...poses]);
  assert.equal(looks.length,poses.size,'one picture for each state: ' + looks.join(' | '));
  await page.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    await checkWork(browser);
    await checkStill(browser);
    assert.deepEqual(errors,[]);
    console.log('The figure of a clown shows what it does, rests without pictures, and has the face of its icon.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error,errors.join('\n'));
  process.exitCode = 1;
});
