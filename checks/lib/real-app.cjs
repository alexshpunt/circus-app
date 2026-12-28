// The whole of Circus on a home of its own: the page, the watcher of the app, Circus Core with its agent host, and Pi. Only the
// window of Windows is played, as in native.cjs, and the model of Pi has fixed answers.
const {spawn,execFile} = require('node:child_process');
const {once} = require('node:events');
const {mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,symlinkSync,writeFileSync} = require('node:fs');
const path = require('node:path');
const {createInterface} = require('node:readline');
const {promisify} = require('node:util');
const {appOf} = require('./app.cjs');
const {openNative,reloadNative} = require('./native.cjs');
const {getTools} = require('./real-tools.cjs');
const {startModel} = require('./scripted-model.cjs');

const run = promisify(execFile);

/** Makes the home of a user with Circus Core, Pi and one project. The path is short, because it has sockets. */
async function createHome(model) {
  const {hc,pi} = await getTools();
  const home = mkdtempSync('/tmp/circus-real-'),bin = path.join(home,'bin'),settings = path.join(home,'.pi/agent'),folder = path.join(home,'shop');
  for (const each of [bin,settings,folder,path.join(home,'run')]) mkdirSync(each,{recursive:true,mode:0o700});
  symlinkSync(hc,path.join(bin,'hc'));
  symlinkSync(pi,path.join(bin,'pi'));
  // The watcher and the core find the programs as on the computer of a user: through the login shell.
  writeFileSync(path.join(home,'.profile'),`PATH='${bin}:${path.dirname(process.execPath)}':"$PATH"\n`);
  const provider = {baseUrl:model.address,api:'openai-completions',apiKey:'none',models:[{id:'scripted'}]};
  writeFileSync(path.join(settings,'models.json'),JSON.stringify({providers:{check:provider}}));
  writeFileSync(path.join(settings,'settings.json'),JSON.stringify({defaultProvider:'check',defaultModel:'scripted'}));
  const env = {
    HOME:home,SHELL:'/bin/bash',LANG:'C.UTF-8',PATH:`${path.dirname(process.execPath)}:/usr/local/bin:/usr/bin:/bin`,PI_OFFLINE:'1',
    XDG_RUNTIME_DIR:path.join(home,'run'),XDG_STATE_HOME:path.join(home,'state'),XDG_CONFIG_HOME:path.join(home,'config')
  };
  return {home,folder,hc,env};
}

/** The processes of this home. All of them have it in their environment. */
function processesOf(home) {
  return readdirSync('/proc').filter(name => /^\d+$/.test(name)).filter(pid => {
    try { return readFileSync(`/proc/${pid}/environ`,'utf8').split('\0').includes('HOME=' + home); } catch { return false; }
  }).map(Number);
}

/** The watcher of the app. take(message) gets what it tells the page. */
function startWatcher(env, take) {
  const watcher = spawn(process.execPath,['src/windows-preview.mjs'],{env,stdio:['pipe','pipe','inherit']});
  createInterface({input:watcher.stdout}).on('line',line => {
    const message = JSON.parse(line);
    // A text is the page of the last commit. The check opens the one of this checkout. A list is for the app itself.
    if (typeof message === 'object' && !Array.isArray(message)) take(message);
  });
  return {
    send:message => watcher.stdin.write(JSON.stringify(message) + '\n'),
    async close() {
      if (watcher.exitCode !== null || watcher.signalCode) return;
      watcher.stdin.end();
      await once(watcher,'exit');
    }
  };
}

/** Starts everything and opens the window. Returns {page, app, model, home, folder, reload, openChat, close}. */
async function startApp(browser) {
  const model = await startModel(),{home,folder,hc,env} = await createHome(model);
  const page = await (await browser.newContext({viewport:{width:1500,height:950}})).newPage();
  page.setDefaultTimeout(30000);
  // The app sends nothing to a page that is not ready.
  let isReady = false,sent = Promise.resolve();
  const watcher = startWatcher(env,message => {
    sent = sent.then(() => isReady && page.evaluate(message => fromApp({type:'agents',message}),message)).catch(() => {});
  });
  await page.exposeFunction('toHost',({type,message}) => {
    if (type === 'ready') isReady = true;
    if (type === 'agents') watcher.send(message);
  });
  await openNative(page,{agents:true});
  const app = appOf(page);
  await app.locator('#input:visible').waitFor();
  return {
    page,app,model,home,folder,
    async reload() {
      isReady = false;
      await reloadNative(page);
      await app.locator('#input:visible').waitFor();
    },
    /** Opens a new chat with Pi in the project. */
    async openChat() {
      await page.waitForFunction(() => runner.agents?.on().agents().length);
      await page.evaluate(folder => runner.openStored(document.querySelector('iframe').contentWindow,{title:'Shop',state:{harness:'pi',folder}}),folder);
      await app.locator('#input:visible').waitFor();
    },
    async close() {
      await page.context().close();
      await watcher.close();
      await run(hc,['server','stop'],{env}).catch(() => {});
      for (const pid of processesOf(home)) try { process.kill(pid,'SIGKILL'); } catch {}
      model.close();
      rmSync(home,{recursive:true,force:true,maxRetries:5,retryDelay:100});
    }
  };
}

module.exports = {startApp,processesOf};
