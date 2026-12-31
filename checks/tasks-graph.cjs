// The graph of the tab Tasks: cards that make room, the camera, the way to a task and back, a change while it is open, and the
// places of the cards after a restart.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');

const shots = process.env.SHOTS;
const factsOf = view => view.evaluate(view => {
  const boxes = [...view.querySelectorAll('.graph-line')].map(line => [line.firstChild.dataset.key,line.getBoundingClientRect()]);
  return {cards:boxes.length,waits:view.querySelectorAll('.graph-wire').length,zoom:view.querySelector('[data-key=zoom-all]').textContent,squares:getComputedStyle(view).backgroundSize,
    crossings:boxes.flatMap(([name,a], at) => boxes.slice(at + 1).filter(([,b]) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1).map(([other]) => name + ' on ' + other))};
});

async function check(page) {
  const app = appOf(page),tab = app.locator('.tasks-view'),graph = tab.locator('.graph-view'),key = name => tab.locator(`[data-key="${name}"]`);
  const shot = async name => shots && tab.screenshot({path:`${shots}/tasks-graph-${name}.png`});
  const boxOf = name => key(name).boundingBox(),near = (a, b, words) => assert.ok(Math.abs(a - b) <= 2,`${words}: ${a} and not ${b}`);
  const free = async words => {
    const facts = await factsOf(graph);
    assert.deepEqual(facts.crossings,[],words);
    assert.match(facts.squares,/^24px 24px/,'the squares keep their size');
    return facts;
  };
  async function open() {
    await app.locator('#projects').waitFor();
    await app.locator('#projects .row.topic').filter({has:page.locator('.name').getByText('Backend',{exact:true})}).first().locator('.primary').click();
    await app.locator('#plans .plan-task').click();
    await page.evaluate(() => window.runner.sampleTasks.grow());
    await key('view-graph').click();
    await key('row-DEV-70').waitFor();
  }
  await open();
  await app.locator('#divider').press('Home');
  await key('fit').click();
  await free('at first');
  await shot('all');

  // An open epic shows its tasks, and an arrow leads from each one to those that wait for it.
  await key('row-DEV-70').click();
  await key('row-DEV-73').waitFor();
  await key('fit').click();
  assert.ok((await free('with an open epic')).waits >= 4);
  assert.match(await key('row-DEV-73').getAttribute('title'),/Waits for DEV-72/);
  assert.ok((await boxOf('row-DEV-73')).x > (await boxOf('row-DEV-72')).x,'what waits stands on the right');
  await key('row-DEV-73').hover();
  assert.ok(await graph.locator('.graph-task.lit').count() >= 3);
  await shot('epic');

  // A task without parts unfolds on the sheet, the others make room, and the card stays under the pointer.
  const before = await boxOf('row-DEV-73');
  await key('row-DEV-73').click();
  await graph.locator('.task-peek').waitFor();
  await free('with an open task');
  near((await boxOf('row-DEV-73')).y,before.y,'the card stays');
  await shot('task');
  await key('row-DEV-73').click();
  assert.equal(await graph.locator('.task-peek').count(),0);
  await key('fit').click();

  // The others make room for the card in the hand, and the end of the way does not open its page.
  const [card,other] = [await boxOf('row-DEV-76'),await boxOf('row-DEV-73')];
  await page.mouse.move(card.x + 20,card.y + card.height - 6);
  await page.mouse.down();
  await page.mouse.move(other.x + 30,other.y + 16,{steps:12});
  await free('in the hand');
  await shot('hand');
  await page.mouse.up();
  await free('put down');
  assert.equal(await tab.locator('.task-title').count(),0);
  const moved = await boxOf('row-DEV-76');
  near(moved.x,other.x + 10,'the card lies under the hand');
  assert.ok(await key('tidy').isVisible());

  // The way to a task and back leads to the same place.
  await key('open-DEV-76').click();
  await tab.locator('.task-title').waitFor();
  await key('back').click();
  await key('row-DEV-76').waitFor();
  assert.deepEqual(await boxOf('row-DEV-76'),moved);

  // A drag moves the sheet, and the wheel changes the zoom at the pointer.
  const frame = await graph.boundingBox(),corner = [frame.x + frame.width - 20,frame.y + frame.height - 12];
  await page.mouse.move(...corner);
  await page.mouse.down();
  await page.mouse.move(corner[0] - 100,corner[1] - 60,{steps:5});
  await page.mouse.up();
  const after = await boxOf('row-DEV-76');
  near(after.x,moved.x - 100,'the sheet follows the hand');
  near(after.y,moved.y - 60,'the sheet follows the hand');
  const {zoom} = await free('after a drag');
  await page.mouse.move(after.x,after.y);
  await page.mouse.wheel(0,-150);
  await tab.locator('[data-key=zoom-all]').filter({hasNotText:zoom}).waitFor();
  const larger = await boxOf('row-DEV-76');
  assert.ok(larger.width > after.width * 1.2,'the wheel makes it larger');
  near(larger.x,after.x,'the place under the pointer stays');
  near(larger.y,after.y,'the place under the pointer stays');
  await page.keyboard.press('0');
  await free('everything again');

  // A finished task leaves the open graph.
  await key('row-DEV-72').waitFor();
  await page.evaluate(() => window.runner.sampleTasks.changed('DEV-72',{status:'done'}));
  await key('row-DEV-72').waitFor({state:'detached'});
  await free('after a change');

  // Only the tasks with links, each inside its epic and milestone.
  await key('linked').click();
  await key('row-DEV-15').waitFor();
  const linked = await free('only what waits');
  assert.equal(await key('tidy').isVisible(),false,'this picture has its own places');
  assert.ok(linked.waits >= 8);
  await shot('linked');
  await key('linked').click();

  // The places stay after a restart, until the user wants the order back.
  const wayTo = async () => {
    await key('zoom-all').click();
    const [a,b] = [await boxOf('row-DEV-70'),await boxOf('row-DEV-76')];
    return [Math.round(b.x - a.x),Math.round(b.y - a.y)];
  };
  await page.reload();
  await open();
  assert.ok(await key('tidy').isVisible(),'the moved card is remembered');
  await free('after a restart');
  const put = await wayTo();
  await key('tidy').click();
  assert.equal(await key('tidy').isVisible(),false);
  assert.notDeepEqual(await wayTo(),put);
  await free('in order');
  await page.reload();
  await open();
  assert.equal(await key('tidy').isVisible(),false,'the order stays after a restart');
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH}),errors = [];
  try {
    const page = await browser.newPage({viewport:{width:1500,height:1000},reducedMotion:'reduce'});
    page.setDefaultTimeout(10000);
    page.on('pageerror',error => errors.push(error.stack ?? error.message));
    await page.goto(pathToFileURL('prototype.html').href + '#projects');
    try {
      await check(page);
    } catch (error) {
      if (shots) await page.screenshot({path:`${shots}/tasks-graph-failed.png`});
      throw error;
    }
    assert.deepEqual(errors,[]);
    console.log('The cards of the graph make room for each other, and their places stay.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
