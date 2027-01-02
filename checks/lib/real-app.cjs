// The whole of Circus on a home of its own: the page, the watcher of the app, Circus Core with its agent host, and Pi. Only the
// window of Windows is played, as in native.cjs, and the model of Pi has fixed answers.
const {execFile,execFileSync,spawn} = require('node:child_process');
const {once} = require('node:events');
const {copyFileSync,cpSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,renameSync,rmSync,symlinkSync,writeFileSync} = require('node:fs');
const path = require('node:path');
const {createInterface} = require('node:readline');
const {promisify} = require('node:util');
const {appOf} = require('./app.cjs');
const {openNative,reloadNative} = require('./native.cjs');
const {getTools} = require('./real-tools.cjs');
const {startModel} = require('./scripted-model.cjs');

const run = promisify(execFile);

/** Makes the home of a user with Circus Core, Pi and one project. The path is short, because it has sockets. */
async function createHome(model, own, {core,variables} = {}) {
  const {hc:program,pi} = await getTools(core);
  const home = mkdtempSync('/tmp/circus-real-'),bin = path.join(home,'bin'),settings = path.join(home,'.pi/agent'),folder = path.join(home,'shop');
  for (const each of [bin,settings,folder,path.join(home,'run')]) mkdirSync(each,{recursive:true,mode:0o700});
  // An older core has the former name. It keeps it while its terminals run.
  const name = core ? 'herdr-core' : 'circus-core',hc = path.join(bin,name);
  // An update replaces the program, and the one of the cache must stay.
  if (core) copyFileSync(program,hc);
  else symlinkSync(program,hc);
  symlinkSync(name,path.join(bin,'circus'));
  symlinkSync(pi,path.join(bin,'pi'));
  // The watcher and the core find the programs as on the computer of a user: through the login shell.
  writeFileSync(path.join(home,'.profile'),`PATH='${bin}:${path.dirname(process.execPath)}':"$PATH"\n`);
  const provider = {baseUrl:model.address,api:'openai-completions',apiKey:'none',models:[{id:'scripted',input:['text','image']}]};
  writeFileSync(path.join(settings,'models.json'),JSON.stringify({providers:{check:provider}}));
  writeFileSync(path.join(settings,'settings.json'),JSON.stringify({defaultProvider:'check',defaultModel:'scripted',...own}));
  const env = {
    HOME:home,SHELL:'/bin/bash',LANG:'C.UTF-8',PATH:`${path.dirname(process.execPath)}:/usr/local/bin:/usr/bin:/bin`,PI_OFFLINE:'1',
    // A core with other folders wants a name of its own.
    HC_SESSION:'check',
    XDG_RUNTIME_DIR:path.join(home,'run'),XDG_STATE_HOME:path.join(home,'state'),XDG_CONFIG_HOME:path.join(home,'config'),
    ...variables
  };
  return {home,folder,hc,env};
}

/**
 * Gives the home a second machine `name` with a Circus Core and a Pi of its own. The way there is played: a program in front of
 * Circus Core takes each command with `--on` to the other home. Returns {home, hc(...args), close()}.
 */
async function addMachine({home,hc,env}, name) {
  const far = path.join(home,name),real = path.join(home,'bin/real-core');
  const farEnv = {...env,HOME:far,XDG_RUNTIME_DIR:path.join(far,'run'),XDG_STATE_HOME:path.join(far,'state'),XDG_CONFIG_HOME:path.join(far,'config')};
  for (const folder of ['run','app']) mkdirSync(path.join(far,folder),{recursive:true,mode:0o700});
  for (const part of ['bin','.pi/agent/models.json','.pi/agent/settings.json','.profile']) cpSync(path.join(home,part),path.join(far,part),{recursive:true,verbatimSymlinks:true});
  renameSync(hc,real);
  const words = Object.entries(farEnv).filter(([key,value]) => env[key] !== value).map(([key,value]) => `${key}='${value}'`).join(' ');
  writeFileSync(hc,`#!/bin/bash
[[ " $* " == *' machine ls '* ]] && exec echo '{"machines":[{"name":"${name}","features":["agents"]}]}'
args=() is_far=
while (($#)); do
  if [[ $1 == --on ]]; then is_far=1; shift 2; else args+=("$1"); shift; fi
done
[[ $is_far ]] && exec env ${words} '${path.join(far,'bin',path.basename(hc))}' "\${args[@]}"
exec '${real}' "\${args[@]}"
`,{mode:0o755});
  const program = path.join(far,'bin',path.basename(hc));
  return {
    home:far,
    hc:async (...args) => JSON.parse((await run(program,args,{env:farEnv})).stdout),
    hcIn:async (terminal, ...args) => JSON.parse((await run(program,args,{env:{...farEnv,HC_TERMINAL_ID:terminal}})).stdout),
    async close() {
      await run(program,['server','stop'],{env:farEnv}).catch(() => {});
      for (const {pid} of processesOf(far)) try { process.kill(pid,'SIGKILL'); } catch {}
    }
  };
}

let checkout;
/** The watcher shows only commits. So it gets a repository with the sources as they are now, one for all homes of this check. */
function commitSources() {
  if (checkout) return checkout;
  checkout = mkdtempSync('/tmp/circus-sources-');
  process.on('exit',() => rmSync(checkout,{recursive:true,force:true}));
  const git = (...args) => execFileSync('git',['-C',checkout,'-c','user.name=Check','-c','user.email=check@example.com',...args]);
  for (const part of ['src','kit']) cpSync(part,path.join(checkout,part),{recursive:true});
  git('init','-q');
  git('add','.');
  git('commit','-qm','The sources of this check');
  return checkout;
}

/** The processes of this home: [{pid, words}]. All of them have it in their environment. */
function processesOf(home) {
  return readdirSync('/proc').filter(name => /^\d+$/.test(name)).flatMap(pid => {
    try {
      const [environ,words] = ['environ','cmdline'].map(name => readFileSync(`/proc/${pid}/${name}`,'utf8').split('\0'));
      return environ.includes('HOME=' + home) ? [{pid:Number(pid),words}] : [];
    } catch {
      // It ended meanwhile.
      return [];
    }
  });
}

/** The watcher, started as an installed app does it. page: the text of the page. take(message) gets what it tells the page. */
function startWatcher({home,env}, take) {
  const program = path.resolve('src/windows-preview.mjs'),page = Promise.withResolvers();
  const watcher = spawn(process.execPath,[program],{cwd:commitSources(),env:{...env,CIRCUS_APP:path.dirname(program)},stdio:['pipe','pipe','inherit']});
  watcher.on('exit',() => page.reject(new Error('The watcher ended without a page')));
  page.promise.catch(() => {});
  const readings = new Map();
  createInterface({input:watcher.stdout}).on('line',line => {
    const message = JSON.parse(line);
    if (typeof message === 'string') page.resolve(message);
    // A list is for the app itself.
    else if (!Array.isArray(message)) take(message);
    else if (message[0] === 'extension') readings.get(message[1].id)?.(message[1].text);
  });
  const send = message => watcher.stdin.write(JSON.stringify(message) + '\n');
  return {
    page:page.promise,send,
    /** The text of a file of an extension, or null. */
    readExtension(address) {
      const id = readings.size + 1,{promise,resolve} = Promise.withResolvers();
      readings.set(id,resolve);
      send({op:'extension',id,address});
      return promise;
    },
    async close() {
      if (watcher.exitCode !== null || watcher.signalCode) return;
      watcher.stdin.end();
      await once(watcher,'exit');
    }
  };
}

/**
 * Opens the window of an installed app: a watcher and a profile of its own. storage: that of an earlier start. window: the number
 * of a further window, and beside: the first one of the same app.
 * Returns {page, app, storage(), reload(), close()}.
 */
async function openApp(browser, {home,env,storage,beside,window = 55}) {
  const context = beside?.page.context() ?? await browser.newContext({viewport:{width:1500,height:950},storageState:storage}),page = await context.newPage();
  page.setDefaultTimeout(30000);
  // The app sends nothing to a page that is not ready.
  let isReady = false,sent = Promise.resolve();
  const watcher = startWatcher({home,env},message => {
    sent = sent.then(() => isReady && page.evaluate(message => fromApp({type:'agents',message}),message)).catch(() => {});
  });
  await page.route('https://runner.invalid/extensions/**',async route => {
    const body = await watcher.readExtension(new URL(route.request().url()).pathname);
    return route.fulfill(body === null ? {status:404} : {body,contentType:'text/javascript'});
  });
  await page.exposeFunction('toHost',({type,message}) => {
    if (type === 'ready') isReady = true;
    if (type === 'agents') watcher.send(message);
  });
  async function close() {
    await (beside ? page : context).close();
    await watcher.close();
  }
  const app = appOf(page);
  try {
    // With `kept` the window stores its list, as in the app.
    await openNative(page,{agents:true,id:window,kept:[55,56]},() => watcher.page);
    // A draft of several lines has another field. Without an agent there is only the dialog that installs one.
    await app.locator('#composer:visible,.setup-dialog:visible').first().waitFor();
  } catch (error) {
    await close();
    throw error;
  }
  return {
    page,app,close,
    /** What the profile has now, for the next start of this app. */
    async storage() {
      await page.evaluate(() => {runner.keep()});
      return context.storageState();
    },
    async reload(typed) {
      isReady = false;
      await reloadNative(page,typed);
      await app.locator('#composer:visible').waitFor();
    }
  };
}

/** What a user does in the chats of a page. folder: of the new ones. */
function chatIn({page,app,folder}) {
  return {
    /** Opens a new chat with Pi in the project. */
    async open() {
      await page.waitForFunction(() => runner.agents?.on().agents().length);
      await page.evaluate(folder => runner.openStored(document.querySelector('iframe').contentWindow,{title:'Shop',state:{harness:'pi',folder}}),folder);
      await app.locator('#input:visible').waitFor();
    },
    async send(text) {
      await app.locator('#input').fill(text);
      await app.locator('#input').press('Enter');
    },
    /** Waits for an answer with this text, in the same case: a reminder of `circus work` has the words "circus work done". */
    answered:text => app.locator('#chat .reply',{hasText:new RegExp(RegExp.escape(text))}).waitFor(),
    /**
     * The messages and the answers in their order, without notices, reminders of `circus work` and changes of the system prompt.
     * An extension that starts later than the agent changes the prompt, and that can be at any time.
     */
    texts:() => app.locator('#chat .bubble,#chat .reply').evaluateAll(parts => {
      // The browser gives no innerText of a turn that is far from the view, see src/far-turns.js.
      const all = document.head.appendChild(document.createElement('style'));
      all.textContent = '#chat>.turn {content-visibility:visible !important}';
      const texts = parts.map(part => [...part.querySelectorAll('.kept-notices,.hc')]
        .filter(row => row.matches('.kept-notices') || row.querySelector('strong').innerText === 'Work')
        .reduce((text,row) => text.replace(row.innerText,''),part.innerText).trim()).filter(Boolean);
      all.remove();
      return texts;
    })
  };
}

/** Starts everything and opens the window. settings: more settings of Pi, such as the packages of an extension. other: {core, variables}, another version of Circus Core and more variables of the user. Returns {page, app, model, home, folder, circus, hcIn, reload, chat, openApp, killHost, close}. */
async function startApp(browser, settings, other) {
  const model = await startModel(),{home,folder,hc,env} = await createHome(model,settings,other),others = [],machines = [];
  let first;
  async function close() {
    for (const each of [...others,first]) await each?.close();
    for (const machine of machines) await machine.close();
    await run(hc,['server','stop'],{env}).catch(() => {});
    for (const {pid} of processesOf(home)) try { process.kill(pid,'SIGKILL'); } catch {}
    model.close();
    rmSync(home,{recursive:true,force:true,maxRetries:5,retryDelay:100});
  }
  try {
    first = await openApp(browser,{home,env});
  } catch (error) {
    await close();
    throw error;
  }
  const {page,app,reload} = first;
  // The window brings the commands of its extensions, such as circus voice, to Circus Core a moment after its start. All of them
  // come at once. A scenario with another core does not wait, because that core can be too old for them.
  for (const end = Date.now() + 30_000; !other?.core;) {
    try {
      await run(hc,['voice','--help'],{env});
      break;
    } catch (error) {
      if (Date.now() < end) {
        await page.waitForTimeout(100);
        continue;
      }
      await close();
      throw error;
    }
  }
  return {
    page,app,model,home,folder,reload,storage:first.storage,
    /** What Circus Core knows, to tell after a failure what became of the agents and of their entries. */
    async diagnosis() {
      const terminals = await run(hc,['ls','--all'],{env}).then(({stdout}) => stdout.trim(),error => error.message);
      const log = path.join(env.XDG_STATE_HOME,path.basename(hc),env.HC_SESSION,'agents.log');
      let tail;
      try { tail = readFileSync(log,'utf8').slice(-3000); } catch (error) { tail = error.message; }
      return `Terminals: ${terminals}\nThe log of the agents:\n${tail}`;
    },
    /** Another machine of the user, see addMachine(). The window knows it after reload(). */
    async addMachine(name) {
      const machine = await addMachine({home,hc,env},name);
      machines.push(machine);
      return machine;
    },
    /** A second app on this computer. storage: that of an app that ended. */
    async openApp(storage) {
      const other = await openApp(browser,{home,env,storage});
      others.push(other);
      return other;
    },
    /** A second window of this app. */
    async openWindow() {
      const other = await openApp(browser,{home,env,beside:first,window:56});
      others.unshift(other);
      return other;
    },
    /**
     * The address of the agent that works for the chat. The window starts an agent also for an empty chat, and it ends
     * that one a moment after the user left the chat. Such an agent is in the list of Circus Core too, but never had a turn.
     * Only for a scenario in which one chat has worked.
     */
    async agent() {
      for (const end = Date.now() + 10_000;;) {
        const {terminals} = JSON.parse((await run(hc,['ls'],{env})).stdout);
        const worked = terminals.filter(({agent,turn}) => agent === 'pi' && turn > 0);
        if (worked.length === 1) return worked[0].address;
        if (Date.now() > end) throw new Error(`Not one agent has worked: ${JSON.stringify(terminals)}`);
        await page.waitForTimeout(100);
      }
    },
    /** Runs a command of Circus Core outside of the chats and returns its JSON. */
    hc:async (...args) => JSON.parse((await run(hc,args,{env})).stdout),
    /** The same as the agent in this terminal. */
    hcIn:async (terminal, ...args) => JSON.parse((await run(hc,args,{env:{...env,HC_TERMINAL_ID:terminal}})).stdout),
    chat:chatIn({page,app,folder}),
    /** Kills the agent host as a crash does. Circus Core starts the next one. */
    killHost() {
      const hosts = processesOf(home).filter(({words}) => words[1] === 'agent-host');
      if (hosts.length !== 1) throw new Error(`${hosts.length} agent hosts run`);
      process.kill(hosts[0].pid,'SIGKILL');
    },
    close
  };
}

module.exports = {startApp,createHome,processesOf,chatIn};
