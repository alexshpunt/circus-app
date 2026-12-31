// Settings → MCP servers: a new server, its tools, a login, a removal and the servers of the agents.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');

const shots = process.env.SHOTS,errors = [];
async function check(browser, width, theme) {
  const page = await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.stack ?? error.message));
  await page.goto(pathToFileURL('prototype.html').href + '#projects');
  const app = appOf(page);
  await app.locator('#chat').waitFor({state:'attached'});
  await app.locator('body').evaluate(() => window.demo.openSettings('mcp'));
  await app.locator('html').evaluate((root, theme) => {root.dataset.theme = theme},theme);
  const mcp = app.locator('.settings-mcp'),row = name => mcp.locator('.mcp-list > li').filter({has:app.locator('.mcp-name',{hasText:name})});
  const stateOf = (name, text) => row(name).locator('.mcp-state',{hasText:text}).waitFor();
  const shot = name => shots && page.screenshot({path:`${shots}/mcp-${name}-${width}-${theme}.png`});
  const press = name => page.keyboard.press(name);
  await stateOf('notion','5 tools');
  await row('postgres').getByRole('alert').getByText('DATABASE_URL is not set').waitFor();
  await shot('list');

  // The keyboard opens a server and turns one tool off.
  await row('notion').locator('.mcp-name').focus();
  await press('Enter');
  const tool = row('notion').getByRole('checkbox',{name:'update_page'});
  await tool.focus();
  await press('Space');
  await stateOf('notion','4 of 5 tools');
  assert.ok(await tool.evaluate(field => field === document.activeElement),'the focus left the tool');
  await row('notion').getByText('ada@example.com').waitFor();
  await shot('details');
  await row('notion').getByRole('button',{name:'Log out'}).click();
  await stateOf('notion','Needs a login');

  // A login that the user stops, and one that works.
  await row('sentry').getByRole('button',{name:'Log in'}).click();
  await stateOf('sentry','Waits for your browser');
  await row('sentry').getByRole('button',{name:'Cancel'}).click();
  await stateOf('sentry','Needs a login');
  await row('sentry').getByRole('button',{name:'Log in'}).click();
  await stateOf('sentry','3 tools');

  // Words that the user types stay while another server changes.
  const secrets = row('postgres').locator('[data-secrets]');
  await row('postgres').locator('.mcp-name').click();
  await secrets.fill('DATABASE_URL=postgres://localhost');
  await row('postgres').getByRole('button',{name:'Try again'}).focus();
  await stateOf('postgres','2 tools');
  assert.equal(await secrets.inputValue(),'DATABASE_URL=postgres://localhost');

  await row('playwright').getByRole('checkbox').first().click();
  await stateOf('playwright','4 tools');
  await row('playwright').getByRole('checkbox').first().click();
  await stateOf('playwright','Off');

  // A wrong name keeps the form with all its words. Escape closes it.
  const field = name => mcp.locator(`form [name=${name}]`);
  await mcp.getByRole('button',{name:'Add a server…'}).click();
  await field('address').fill('https://mcp.example.com/mcp');
  assert.equal(await field('name').inputValue(),'example');
  await field('name').fill('notion');
  await press('Enter');
  await mcp.locator('form').getByText('already has a server with the name notion').waitFor();
  await field('name').fill('docs');
  await shot('new');
  await press('Enter');
  await stateOf('docs','Needs a login');
  await mcp.getByRole('button',{name:'Add a server…'}).click();
  await field('name').fill('mine');
  await press('Escape');
  assert.equal(await mcp.locator('form').count(),0);
  assert.ok(await app.locator('#settings').isVisible(),'Escape closed the settings too');

  // The name follows the address again after a form that the user closed.
  await mcp.getByRole('button',{name:'Add a server…'}).click();
  for (const command of ['npx -y @scope/mcp-server-example@latest','npx @example/mcp']) {
    await field('address').fill(command);
    assert.equal(await field('name').inputValue(),'example');
  }
  // The path above the page names the form, and Back closes only the form.
  const head = app.locator('#settings .page-head');
  assert.equal(await head.locator('h1').innerText(),'New server');
  await head.locator('.page-back').click();
  assert.equal(await mcp.locator('form').count(),0);
  assert.ok(await mcp.isVisible(),'Back left the page of the servers');
  await head.locator('h1').getByText('Settings',{exact:true}).waitFor();

  // A change of a server leaves the focus on the button below the list.
  const more = mcp.getByRole('button',{name:'Add a server…'});
  await row('playwright').getByRole('checkbox').first().click();
  await more.focus();
  await stateOf('playwright','4 tools');
  assert.ok(await more.evaluate(button => button === document.activeElement),'the focus left the button');

  // The servers of the agents, without those of the list.
  await mcp.getByRole('button',{name:'Add from agents (3)…'}).click();
  assert.ok(await mcp.getByRole('checkbox',{name:/^notion/}).last().isDisabled());
  await mcp.locator('form').getByRole('checkbox',{name:/linear/}).check();
  await mcp.locator('form').getByRole('checkbox',{name:/drawio/}).check();
  await shot('agents');
  await mcp.getByRole('button',{name:'Add 2 servers'}).click();
  await stateOf('drawio','3 tools');

  // A removal can be taken back, also with the keyboard.
  const names = () => mcp.locator('.mcp-name').allInnerTexts();
  const before = await names();
  await row('sentry').locator('.mcp-name').click();
  await row('sentry').getByRole('button',{name:'Remove'}).click();
  await row('sentry').waitFor({state:'detached'});
  await mcp.getByRole('button',{name:'Undo'}).and(app.locator(':focus')).waitFor();
  await press('Enter');
  await row('sentry').waitFor();
  assert.deepEqual(await names(),before);
  const {scrollWidth,clientWidth} = await mcp.evaluate(({scrollWidth,clientWidth}) => ({scrollWidth,clientWidth}));
  assert.ok(scrollWidth <= clientWidth,'the page is wider than its place');
  await page.close();
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    await check(browser,1500,'paper');
    await check(browser,560,'ink');
    assert.deepEqual(errors,[]);
    console.log('Settings → MCP servers works.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
