// Settings → MCP servers with the real Circus Core and the real codemode: a server that is a command, one with a login and one of
// Claude Code. CODEMODE=<path> takes this codemode instead of the one that Circus Core installs.
const assert = require('node:assert/strict');
const {existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} = require('node:fs');
const path = require('node:path');
const {setTimeout:sleep} = require('node:timers/promises');
const {chromium} = require('./lib/browser.cjs');
const {startApp} = require('./lib/real-app.cjs');

// Circus Core installs its programs one after the other, and the browser comes first.
const INSTALL_LIMIT = 10 * 60_000;
const KEY = 'secret-of-the-check-4711',{CODEMODE,SHOTS} = process.env;

/** The files below the folder with one of the words, without what the user has there. */
function filesWith(folder, words) {
  return readdirSync(folder,{recursive:true,withFileTypes:true}).filter(entry => entry.isFile()).map(entry => path.join(entry.parentPath,entry.name))
    .filter(file => { const text = readFileSync(file,'latin1'); return words.some(word => text.includes(word)); })
    .map(file => path.relative(folder,file)).sort();
}

async function play(circus, web) {
  const {page,app,home} = circus,command = `node ${path.resolve('checks/lib/mcp-server.mjs')}`;
  const agents = path.join(home,'state',readdirSync(path.join(home,'state'),{recursive:true}).find(name => path.basename(name) === 'agents'));
  const program = path.join(agents,'programs/bin/codemode');
  if (CODEMODE) {
    mkdirSync(path.dirname(program),{recursive:true});
    writeFileSync(program,`#!/bin/sh\nexec node "${path.resolve(CODEMODE)}" "$@"\n`,{mode:0o755});
  }
  for (const end = Date.now() + INSTALL_LIMIT; !existsSync(program); await sleep(1000)) assert.ok(Date.now() < end,'Circus Core did not install codemode');
  const claude = JSON.stringify({mcpServers:{helper:{command:'node',args:[...command.split(' ').slice(1),'helper'],env:{TOKEN:'x'}}}});
  writeFileSync(path.join(home,'.claude.json'),claude);

  await app.locator('body').evaluate(() => { (window.demo ?? parent.demo).openSettings('mcp'); });
  const mcp = app.locator('.settings-mcp'),row = name => mcp.locator('.mcp-list > li').filter({has:app.locator('.mcp-name',{hasText:name})});
  const stateOf = (name, text) => row(name).locator('.mcp-state',{hasText:text}).waitFor();
  async function add(name, address, secrets = '') {
    await mcp.getByRole('button',{name:'Add a server…'}).click();
    for (const [field,value] of Object.entries({address,name,secrets})) await mcp.locator(`form [name=${field}]`).fill(value);
    await mcp.locator('form').getByRole('button',{name:'Add',exact:true}).click();
  }
  await add('local',command,'KEY=' + KEY);
  await stateOf('local','2 tools');
  await add('broken',command,'BROKEN=1\nKEY=' + KEY);
  await row('broken').getByRole('alert').getByText('wrong key …').waitFor();

  await row('local').locator('.mcp-name').click();
  await row('local').getByRole('checkbox',{name:'delete-page'}).click();
  await stateOf('local','1 of 2 tools');

  await add('remote',web.address + '/mcp');
  await stateOf('remote','Needs a login');
  await row('remote').getByRole('button',{name:'Log in'}).click();
  // The page of the login opens in a tab of this browser, and the test server needs no press there.
  await stateOf('remote','2 tools');

  await mcp.getByRole('button',{name:/Add from agents/}).click();
  await mcp.locator('form').getByRole('checkbox',{name:/helper/}).check();
  await mcp.locator('form').getByRole('button',{name:'Add',exact:true}).click();
  await stateOf('helper','2 tools');
  assert.equal(readFileSync(path.join(home,'.claude.json'),'utf8'),claude);
  if (SHOTS) await page.screenshot({path:`${SHOTS}/mcp-real.png`});

  circus.killHost();
  await stateOf('remote','2 tools');
  await circus.reload();
  await app.locator('body').evaluate(() => { (window.demo ?? parent.demo).openSettings('mcp'); });
  await stateOf('remote','2 tools');
  await stateOf('local','1 of 2 tools');
  assert.equal(web.logins,1);

  assert.deepEqual(filesWith(agents,[KEY,...web.tokens]).map(file => file.replace(/logins\/.+/,'logins')),['mcp/logins','mcp/servers.json']);
}

(async () => {
  const {LoginServer} = await import('./lib/mcp-server.mjs'),web = await new LoginServer().start();
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH}),errors = [];
  let circus;
  try {
    circus = await startApp(browser,{},CODEMODE && {variables:{HC_NO_PROGRAMS:'1'}});
    circus.page.on('pageerror',error => errors.push(error.stack));
    await play(circus,web);
    assert.deepEqual(errors,[]);
    console.log('Settings → MCP servers works with Circus Core and codemode.');
  } catch (error) {
    if (SHOTS) await circus?.page.screenshot({path:`${SHOTS}/mcp-real-failed.png`}).catch(() => {});
    throw error;
  } finally {
    await circus?.close();
    await browser.close();
    web.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
