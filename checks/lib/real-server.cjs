// The server of Circus on a home of its own, with Circus Core and Pi as in real-app.cjs, and a real browser.
const {execFile,spawn} = require('node:child_process');
const {once} = require('node:events');
const {existsSync,readFileSync,rmSync,writeFileSync} = require('node:fs');
const path = require('node:path');
const {createInterface} = require('node:readline');
const {setTimeout} = require('node:timers/promises');
const {promisify} = require('node:util');
const {appOf} = require('./app.cjs');
const {chatIn,createHome,processesOf} = require('./real-app.cjs');
const {startModel} = require('./scripted-model.cjs');

const START_MS = 30000;

/** Returns {model, address, start(), stop(), opened(), openPage(address), close()}. */
async function startServer(browser) {
  const model = await startModel(),{home,folder,hc,env} = await createHome(model),context = await browser.newContext({viewport:{width:1400,height:900}});
  const opener = path.join(home,'bin','browser'),list = path.join(home,'opened');
  // The server must not open the browser of the person who runs the check.
  writeFileSync(opener,`#!/bin/sh\necho "$1" >> '${list}'\n`,{mode:0o755});
  const circus = {model,errors:[],address:undefined,start,stop,openPage,close,
    /** Waits for the address with this number, from 0, that the server opened in the browser of the system. */
    async opened(index) {
      for (const end = Date.now() + START_MS;Date.now() < end;await setTimeout(100)) {
        const found = existsSync(list) && readFileSync(list,'utf8').trim().split('\n')[index];
        if (found) return found;
      }
      throw new Error(`The server did not open address ${index}`);
    }};
  let server;

  /** words: more words of the command. Only the first start takes a free port: the server keeps it. */
  async function start(...words) {
    const started = spawn(process.execPath,['src/server.mjs',...circus.address ? [] : ['--port','0'],...words],{env:{...env,BROWSER:opener},stdio:['ignore','pipe','inherit']});
    const lines = createInterface({input:started.stdout}),timer = globalThis.setTimeout(() => started.kill(),START_MS);
    for await (const line of lines) {
      const [address] = line.match(/http:\S+#key=\S+/) ?? [];
      if (!address) continue;
      clearTimeout(timer);
      started.stdout.resume();
      // A start while the server runs only opens its address.
      if (!isRunning()) server = started;
      return circus.address = address;
    }
    throw new Error('The server ended without an address');
  }
  const isRunning = () => server && server.exitCode === null && !server.signalCode;
  /** As Ctrl+C. */
  async function stop() {
    if (!isRunning()) return;
    server.kill('SIGINT');
    await once(server,'exit');
  }
  async function openPage(address) {
    const page = await context.newPage();
    page.setDefaultTimeout(START_MS);
    page.on('pageerror',error => circus.errors.push(error.message));
    await page.goto(address);
    const app = appOf(page);
    return {page,app,chat:chatIn({page,app,folder})};
  }
  async function close() {
    await context.close();
    await stop();
    await promisify(execFile)(hc,['server','stop'],{env}).catch(() => {});
    for (const {pid} of processesOf(home)) try { process.kill(pid,'SIGKILL'); } catch {}
    model.close();
    rmSync(home,{recursive:true,force:true,maxRetries:5,retryDelay:100});
  }
  try { await start('--no-open'); } catch (error) {
    await close();
    throw error;
  }
  return circus;
}

module.exports = {startServer};
