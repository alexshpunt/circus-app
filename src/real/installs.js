// Which agents are on this computer, and the installation of the others in terminals of Circus Core. The core knows the command
// of each agent for its system, so this module is the same for Windows, WSL and Linux. All chats of a window share it.
const attachTo = require('real/screens');
const createAgentLogins = require('real/agent-logins');
const createAgentProviders = require('real/agent-providers');
const {createAgentOptions} = require('real/agent-options');
const learnOptions = require('real/learn-options');
const createQuestions = require('real/agent-questions');
// writesOptions: the agent writes each option of a session into its own settings.
const ABOUT = {
  claude:{name:'Claude Code',about:'By Anthropic, with a Claude plan or an API key'},
  codex:{name:'Codex',about:'By OpenAI, with a ChatGPT plan or an API key'},
  pi:{name:'Pi',writesOptions:true,about:'Open source, for many providers'},
  opencode:{name:'OpenCode',about:'Open source, for many providers'}
};
const SKIPPED = 'circus.agent-setup.skipped',CHAT = 'install:';
const SIZE = {cols:110,rows:40};
// The output comes in small pieces, and each look at it is a request.
const READ_PAUSE = 250,QUIET = 900,LOOK_PAUSE = 30000; // ms
// PowerShell writes a colon after each question.
const ASKS = /(\[[a-z](\/[a-z])+\]|\([a-z](\/[a-z])+\)|\(yes\/no\)|\?|password[^:]*:|\benter\b[^:]*:|\bchoose\b[^:]*:|\bselect\b[^:]*:)\s*:?\s*$/i;
// Two installers want to start their agent in this terminal, and then the installation would never end.
const STARTS_AGENT = /^start (codex|pi) now\?/i;
// The installer of Pi asks again if the user wants to install Pi. It takes one key, and Enter after it would answer the next question.
const INSTALLS_PI = /^\s*y\s+Install Pi\b.*\n\s*n\s+Do nothing\s*$/m;
// The core adds this line when the program moved the cursor.
const OF_CORE = /\n\[(?:circus|hc)\] [^\n]*\s*$/;

function connect(link) {
  const watchers = new Set(),states = new Map(),queue = [],runs = [];
  let search = 'waits',reason = '',looking,looked = 0,offered = false;
  const here = () => link.on('');
  const tell = () => watchers.forEach(watcher => watcher());
  const change = (id, values) => Object.assign(states.get(id),values);
  const isBusy = id => ['waits','installing'].includes(states.get(id)?.step);
  const active = () => runs.find(({isOver}) => !isOver);
  const options = createAgentOptions(here),learning = createQuestions(tell),waiting = new Set();
  const providers = createAgentProviders(link,tell);
  // The last one: it tells at once what the agents said about their login before.
  const logins = createAgentLogins(link,() => {
    tell();
    learnAfterLogin();
  });
  async function learn(id) {
    if (options.of(id).length || !options.canKeep()) return;
    await learning.ask(id,() => learnOptions(here(),id,here().home() ?? '~',tell));
  }
  // Codex tells its options only to a user with a login. The login can come from a terminal too.
  function learnAfterLogin() {
    for (const id of waiting) if (logins.of(id).isIn) {
      waiting.delete(id);
      learn(id);
    }
  }
  // Circus Core started an agent of the user before it took it into the list.
  const isAdded = id => here().agents().some(agent => agent.id === id && agent.registered);
  const isAny = () => [...states.values()].some(({step}) => step === 'ready') || here().agents().some(({registered}) => registered);

  function take(found) {
    for (const {id,program,version,chat_version,command} of found) {
      if (!ABOUT[id]) continue;
      if (!states.has(id)) states.set(id,{});
      change(id,{command,program,...(version && {version}),...(chat_version && {chatVersion:chat_version})});
      const {step} = states.get(id);
      if (!isBusy(id) && !(step === 'failed' && !program)) change(id,{step:program ? 'ready' : 'none'});
    }
  }
  /** Only a full answer of the core counts. An older core, a lost connection or a failure is not "no agent". */
  async function look(withVersions = false) {
    // A search that runs already can be one without the versions.
    if (withVersions && looking) await looking;
    looking ??= (async () => {
      try {
        const found = await here().installs(withVersions);
        if (!found) throw new Error('This computer needs a newer Circus Core.');
        take(found);
        search = 'done';
        looked = Date.now();
      } catch (error) {
        reason = error.message;
        if (search !== 'done') search = 'failed';
      }
    })().finally(() => {
      looking = undefined;
      tell();
    });
    return looking;
  }

  function follow(run) {
    let timer,quiet;
    async function read() {
      timer = undefined;
      const text = await here().output(run.terminal).catch(() => undefined);
      if (text === undefined) return;
      const lines = text.replace(OF_CORE,'').trimEnd().split('\n').map(line => line.trimEnd());
      const last = lines.at(-1) ?? '';
      if (run.question && last !== run.question) run.question = '';
      run.lines = run.question ? lines.slice(0,-1) : lines;
      clearTimeout(quiet);
      if (!run.isOver && INSTALLS_PI.test(lines.slice(-2).join('\n'))) quiet = setTimeout(() => run.isOver || run.screen.write('y'),QUIET);
      else if (!run.isOver && !run.question && ASKS.test(last)) quiet = setTimeout(() => ask(last),QUIET);
      tell();
    }
    function ask(line) {
      if (run.isOver) return;
      if (STARTS_AGENT.test(line)) return run.screen.write('n\r');
      run.question = line;
      run.lines = run.lines.slice(0,-1);
      tell();
    }
    const soon = () => { timer ??= setTimeout(read,READ_PAUSE); };
    run.screen = attachTo(here(),run.terminal,{...SIZE,clear:soon,show:soon,size() {},lost() {},async ended() {
      clearTimeout(timer);
      await read();
      clearTimeout(quiet);
      finish(run);
    }},() => !run.isOver && !!here().shells()?.some(({id,ended_at}) => id === run.terminal && !ended_at));
  }
  async function finish(run, problem) {
    if (run.isOver) return;
    run.isOver = true;
    run.question = '';
    clearInterval(run.clock);
    run.screen?.close();
    if (run.isCancelled) {
      run.lines.push('Cancelled.');
      change(run.agent,{step:'none'});
      await look();
    } else {
      // The end of the command says little. The program that answers is what counts.
      await looking;
      const found = problem ? undefined : (await here().installs(true).catch(() => undefined))?.find(({id}) => id === run.agent);
      if (found?.version) {
        change(run.agent,{step:'none'});
        take([found]);
        logins.read(run.agent);
      } else {
        const last = run.lines.findLast(line => line.trim());
        if (problem) run.lines.push(problem);
        run.error = problem ?? last;
        change(run.agent,{step:'failed',reason:problem ?? (found?.program ? 'the program does not start' : last ?? 'the command did not install it')});
      }
    }
    // The core forgets the terminal. The log keeps its text.
    here().endShell(run.terminal).catch(() => {});
    next();
    tell();
  }
  function begin(agent, terminal, started = Date.now()) {
    const run = {id:runs.length + 1,agent,terminal,name:ABOUT[agent].name,command:states.get(agent).command,lines:[],question:''};
    runs.push(run);
    const count = () => {
      change(agent,{step:'installing',seconds:Math.max(0,Math.round((Date.now() - started) / 1000))});
      tell();
    };
    run.clock = setInterval(count,1000);
    count();
    return run;
  }
  async function next() {
    if (active() || !queue.length) return;
    const agent = queue.shift(),run = begin(agent,crypto.randomUUID());
    try {
      await here().install(run.terminal,agent);
      // The user can cancel before the terminal is there.
      if (run.isCancelled) return finish(run);
      follow(run);
    } catch (error) {
      finish(run,error.message);
    }
  }
  /** An installation goes on when its window loads again. */
  function adopt() {
    if (search !== 'done') return;
    for (const {id,chat,started_at,ended_at} of here().shells() ?? []) {
      const agent = chat.startsWith(CHAT) && chat.slice(CHAT.length);
      if (!states.has(agent) || ended_at || runs.some(({terminal}) => terminal === id)) continue;
      follow(begin(agent,id,Date.parse(started_at)));
    }
  }
  const lookAgain = async () => {
    // Before its first news, nobody answers.
    if (search === 'done' || !here().agents().length) return;
    await look();
    adopt();
  };
  let toldSettings,toldAgents;
  link.on('').watch(() => {
    lookAgain();
    // The pages of the agents show both.
    const settings = here().settings(),agents = here().agents();
    if (settings === toldSettings && agents === toldAgents) return;
    [toldSettings,toldAgents] = [settings,agents];
    tell();
  });
  link.watchShells(adopt);
  lookAgain();
  // The user can install an agent in a terminal of his own.
  window.addEventListener('focus',() => { if (search === 'done' && !isAny() && Date.now() - looked > LOOK_PAUSE) look(); });

  const runOf = id => runs.findLast(({agent}) => agent === id);
  return {
    search:() => search,reason:() => reason,runs:() => runs,look,
    list:() => Object.keys(ABOUT).filter(id => states.has(id)).map(id => ({id,...ABOUT[id],...states.get(id),...logins.of(id),options:options.chosen(id),question:runOf(id)?.question})),
    /** Whether the search knows the agents of this machine. */
    knows:machine => search === 'done' && !link.machineOf(machine),
    /** Whether this agent is surely not on this machine. */
    async lacks(machine, id) {
      await looking;
      return this.knows(machine) && !this.isThere(id);
    },
    isThere:id => states.get(id)?.step === 'ready' || isAdded(id),
    watch(watcher) {
      watchers.add(watcher);
      return () => watchers.delete(watcher);
    },
    /** True one time: no agent is there, and the user did not skip the dialog. */
    offers() {
      if (offered || search !== 'done' || isAny() || localStorage.getItem(SKIPPED)) return false;
      return offered = true;
    },
    skip:() => localStorage.setItem(SKIPPED,new Date().toISOString()),
    options:options.of,optionsAsked:learning.of,setOption:options.set,canKeepOptions:options.canKeep,
    /** step, key: see real/agent-logins. */
    login:logins.login,
    logout:logins.logout,
    providers:providers.of,providerRead:providers.read,providerLogin:providers.login,providerAnswer:providers.answer,providerCancel:providers.cancel,providerLogout:providers.logout,
    /** The user opened the page of the agent. This can start its process, so nobody asks before. */
    async open(id) {
      look(true);
      providers.read(id);
      await logins.read(id);
      if (logins.of(id).isIn === false) waiting.add(id);
      else learn(id);
    },
    install(id) {
      if (isBusy(id)) return;
      change(id,{step:'waits'});
      queue.push(id);
      next();
      tell();
    },
    cancel(id) {
      if (queue.includes(id)) {
        queue.splice(queue.indexOf(id),1);
        change(id,{step:'none'});
        return tell();
      }
      const run = active();
      if (run?.agent !== id) return;
      run.isCancelled = true;
      // Its end comes through the screen.
      if (run.screen) here().endShell(run.terminal).catch(error => finish(run,error.message));
    },
    answer(id, text) {
      const run = runOf(id);
      run.question = '';
      run.screen?.write(text + '\r');
      tell();
    }
  };
}
/** Returns null without a connection to an agent host. */
module.exports = host => host.agents ? host.agentSetup ??= connect(host.agents) : null;
