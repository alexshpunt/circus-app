// Open the main scenes of the running preview and report script errors or a blank page.
// A running server keeps its assembly code in memory, so a passing build does not cover it.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const [base,scene] = (process.argv[2] || 'http://localhost:41783/').split('#');
const scenes = {'#projects':'#projects','#review':'#docFiles','#history':'#chat .bubble','#stream':'#chat .bubble'};

async function hop(page,stage) {
  // Stop the moving target between frames so a second click lands halfway through the hop.
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 10000)));
  const ball = stage.locator('.ball > circle');
  const gap = () => stage.evaluate(s => {
    const top = s.querySelector('.ball > circle').getBoundingClientRect().top;
    const soles = Array.from(s.querySelectorAll('.shoe'),shoe => shoe.getScreenCTM().f);
    return top - Math.max(...soles);
  });
  const click = async target => {
    const box = await target.boundingBox();
    await page.mouse.click(box.x + box.width / 2,box.y + box.height / 2);
  };
  const start = await ball.boundingBox();
  const planted = await gap();
  await click(stage.locator('.face'));
  await page.clock.runFor(250);
  assert.ok(await gap() > planted + 10,'Both feet should clear the ball');
  assert.notEqual((await ball.boundingBox()).x,start.x);
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/live-hop.png'});
  await click(ball);
  await page.clock.runFor(350);
  assert.ok(await gap() < planted + 5,'The midair click must not start another hop');
  await click(ball);
  await page.clock.runFor(250);
  assert.ok(await gap() > planted + 10,'The ball should accept another click after landing');
  await page.clock.resume();
}

async function greeting(page,app) {
  const brand = app.locator('.circus-brand:visible');
  assert.equal(await brand.innerText(),'Circus');
  const mark = await brand.locator('svg').first().innerHTML();
  const stage = app.locator('.hello .circus-stage');
  const composer = app.locator('#composer');
  const before = await composer.boundingBox();
  // Travel starts after the jump. Capture the rider on the ball, not the takeoff.
  await stage.locator('.rider[transform]:not([transform="translate(0 0)"])').waitFor();
  assert.deepEqual(await composer.boundingBox(),before);
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/live-projects.png'});
  await hop(page,stage);
  assert.deepEqual(await composer.boundingBox(),before);
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await stage.locator('svg:not(.performance)').innerHTML(),mark);
  await app.locator('#sidebarToggle').click();
  assert.ok(await brand.isHidden());
}

(async () => {
  const browser = await chromium.launch();
  try {
    const entries = scene ? [['#'+scene,scenes['#'+scene]]] : Object.entries(scenes);
    await Promise.all(entries.map(async ([hash,selector]) => {
      const page = await browser.newPage({viewport:{width:1280,height:800}});
      const errors = [];
      page.on('pageerror',error => errors.push(error.message));
      if (hash==='#projects') await page.clock.install();
      await page.goto(base+hash);
      // All scenes start at once, and on a slow runner next to another check one of them needs more than 8 seconds.
      page.setDefaultTimeout(20000);
      const app = appOf(page);
      const ready = app.locator(selector).first().waitFor();
      await ready.catch(() => errors.push(selector+' did not appear'));
      if (!errors.length && hash==='#projects') await greeting(page,app);
      else if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/live-'+hash.slice(1)+'.png'});
      if (errors.length) throw new Error(base+hash+': '+errors.join('; '));
    }));
    console.log('Live preview scenes opened without errors: '+base);
  } finally {await browser.close();}
})().catch(error => {console.error(error.message); process.exitCode = 1;});
