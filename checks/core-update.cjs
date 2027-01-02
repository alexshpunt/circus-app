// Circus with a real Circus Core that is older than the app wants. The release does not come at first, and later it does.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const {createServer} = require('node:http');
const path = require('node:path');
const {chromium} = require('./lib/browser.cjs');
const {startApp} = require('./lib/real-app.cjs');
const {getTools,OLDER_CORE} = require('./lib/real-tools.cjs');

/** Serves the release of Circus Core. state: missing, silent or there. An answer waits for `held`. */
async function startReleases(version) {
  const {hc} = await getTools(),build = `/core/${version}/core.tar.gz`;
  // Laid out as in the manifest of a release: an older core looks for the former file name.
  const archive = execFileSync('tar',['-cz','-C',path.dirname(hc),'--transform=s/^circus-core$/herdr-core/',path.basename(hc)],{maxBuffer:1e9});
  const target = {url:build.slice(1),sha256:createHash('sha256').update(archive).digest('hex')};
  const manifest = JSON.stringify({version,generation:1,targets:{[`linux-${process.arch === 'arm64' ? 'aarch64' : 'x86_64'}`]:target}});
  const releases = {state:'missing'},server = createServer(async (request,response) => {
    await releases.held;
    if (releases.state === 'silent') return;
    if (releases.state === 'missing') return response.writeHead(404).end();
    response.end(request.url === build ? archive : manifest);
  });
  await new Promise(done => server.listen(0,'127.0.0.1',done));
  return Object.assign(releases,{address:`http://127.0.0.1:${server.address().port}`,close() {server.closeAllConnections();server.close();}});
}

const scenarios = {
  async 'the chats work without the update, which comes during the work of an agent'({page,app,chat,model,hc},releases,version) {
    const rest = Promise.withResolvers(),line = app.locator('#status:visible',{hasText:'Circus Core was not updated'});
    model.answer('How many mugs?','There are twelve mugs.');
    model.answer('And plates?','I count ',rest.promise,'nine plates.');
    model.answer('And spoons?','There are thirty spoons.');
    await chat.open();
    await line.waitFor();
    assert.match(await line.innerText(),/cannot download/);
    await chat.send('How many mugs?');
    await chat.answered('There are twelve mugs.');
    if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/core-update.png`});
    assert.equal((await hc('server','status')).version,OLDER_CORE);
    await chat.send('And plates?');
    await chat.answered('I count');
    // The next try fails too, and the line comes back.
    const refusal = Promise.withResolvers();
    releases.held = refusal.promise;
    await line.getByRole('button',{name:'Try again'}).click();
    await line.waitFor({state:'hidden'});
    refusal.resolve();
    await line.waitFor();
    releases.state = 'there';
    await line.getByRole('button',{name:'Try again'}).click();
    for (const end = Date.now() + 60000; (await hc('server','status').catch(() => ({}))).version !== version;) assert.ok(Date.now() < end,'the update did not come');
    rest.resolve();
    await chat.answered('I count nine plates.');
    await chat.send('And spoons?');
    await chat.answered('There are thirty spoons.');
    assert.equal(await line.count(),0);
    assert.deepEqual(await chat.texts(),['How many mugs?','There are twelve mugs.','And plates?','I count nine plates.','And spoons?','There are thirty spoons.']);
  },

  async 'the list stays in the window until the update brings a core that can keep it'({page,app,chat,model,hc},releases,version) {
    const line = app.locator('#status:visible',{hasText:'Circus Core was not updated'});
    const inCore = () => page.evaluate(async () => {
      const {status,body} = await runner.agents.on().list({method:'GET',path:'/list?after=0'});
      return {status,names:body?.rows?.map(({fields}) => fields.name),drafts:body?.parts?.filter(({key}) => key === 'draft').map(({value}) => value.text)};
    });
    const stored = () => page.evaluate(() => {
      runner.keep();
      const {projects} = JSON.parse(localStorage[Object.keys(localStorage).find(key => key.startsWith('circus.window'))]),names = [];
      (function read({children}) {for (const item of children) {if (item.harness) names.push([item.name,!!item.listed]);read(item)}})(projects.root);
      return names;
    });
    model.answer('How many mugs?','There are twelve mugs.');
    await chat.open();
    await chat.send('How many mugs?');
    await chat.answered('There are twelve mugs.');
    await line.waitFor();
    await app.locator('#input').fill('A draft');
    assert.equal((await inCore()).status,404);
    const before = await stored();
    assert.equal(before.length,1);
    assert.equal(before[0][1],false,'the window marked a chat that no core has');
    releases.state = 'there';
    await line.getByRole('button',{name:'Try again'}).click();
    for (const end = Date.now() + 60000; (await hc('server','status').catch(() => ({}))).version !== version;) assert.ok(Date.now() < end,'the update did not come');
    let now;
    for (const end = Date.now() + 30000; !now?.names?.length;) {
      assert.ok(Date.now() < end,'the list did not go to the new core: ' + JSON.stringify(now));
      now = await inCore().catch(() => undefined);
    }
    assert.deepEqual(now,{status:200,names:[before[0][0]],drafts:['A draft']});
    assert.equal(await app.locator('#input').inputValue(),'A draft');
    for (const end = Date.now() + 10000; !(await stored())[0][1];) assert.ok(Date.now() < end,'the window does not show the shared list');
    assert.equal((await stored()).length,1);
  },

  async 'the chats open while the download hangs'({chat,model,hc},releases) {
    model.answer('How many mugs?','There are twelve mugs.');
    await chat.open();
    await chat.send('How many mugs?');
    await chat.answered('There are twelve mugs.');
    assert.equal(releases.state,'silent');
    assert.equal((await hc('server','status')).version,OLDER_CORE);
  }
};

(async () => {
  const {VERSION} = await import('../src/real/core.mjs'),browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  for (const [name,play] of Object.entries(scenarios)) {
    const releases = await startReleases(VERSION),errors = [];
    if (name.includes('hangs')) releases.state = 'silent';
    const circus = await startApp(browser,{},{core:OLDER_CORE,variables:{HERDR_RELEASES_URL:releases.address}});
    circus.page.on('pageerror',error => errors.push(error.stack));
    try {
      await play(circus,releases,VERSION);
      assert.deepEqual(errors,[]);
      console.log(name);
    } catch (error) {
      if (process.env.SHOTS) await circus.page.screenshot({path:`${process.env.SHOTS}/core-update-failed.png`});
      console.error(`Failed: ${name}\n${errors.join('\n')}`);
      throw error;
    } finally {
      await circus.close();
      releases.close();
    }
  }
  await browser.close();
})().catch(error => {console.error(error);process.exitCode = 1;process.exit()});
