// The agents that Circus supports, which of them are on this computer, and their installation. This is a sample: it plays
// invented agents and installers. The app gets real/installs.js in its place.
const NPM = '$env:Path = "$env:LOCALAPPDATA\\Programs\\circus-node\\24.24.0;$env:Path"\nnpm.cmd install -g --prefix "$env:APPDATA\\npm" "@opencode/cli"';
const createProviderSamples = require('agents/provider-samples');
const named = (...names) => names.map(name => ({name,value:name}));
const AGENTS = [
  {id:'claude',name:'Claude Code',about:'By Anthropic, with a Claude plan or an API key',version:'2.1.358',loginAccount:'ada@example.com · Claude Max',
    command:'irm https://claude.ai/install.ps1 | iex',program:'C:\\Users\\Ada\\.local\\bin\\claude.exe',login:{browser:true,command:'claude auth login'},
    lines:['Setting up Claude Code...','Checking installation…','Installing Claude Code native build latest…','Setting up launcher and shell integration…','√ Claude Code successfully installed!'],
    options:[{id:'mode',name:'Permissions',values:named('Manual','Accept edits','Plan','Auto','Bypass permissions')},{id:'fast',name:'Fast mode',values:named('Off','On')}]},
  {id:'codex',name:'Codex',about:'By OpenAI, with a ChatGPT plan or an API key',version:'0.180.0',loginAccount:'ada@example.com · ChatGPT Plus',
    command:'irm https://chatgpt.com/codex/install.ps1 | iex',program:'C:\\Users\\Ada\\AppData\\Local\\Programs\\OpenAI\\Codex\\bin\\codex.exe',login:{browser:true,key:true,command:'codex login'},
    lines:['==> Installing Codex CLI','==> Resolved version: 0.180.0','==> Downloading Codex CLI','Codex CLI 0.180.0 installed successfully.','Start Codex now? [y/N] n'],
    options:[{id:'mode',name:'Permissions',values:named('Workspace access','Read-only','Auto review','Full access')},{id:'speed',name:'Speed',values:named('Standard','Fast','Ultrafast')}]},
  {id:'pi',writesOptions:true,name:'Pi',about:'Open source, for many providers',version:'1.12.0',loginAccount:'3 providers: Anthropic, OpenAI, OpenRouter',
    command:'irm https://pi.dev/install.ps1 | iex',program:'C:\\Users\\Ada\\.pi\\agent\\bin\\pi.cmd',login:{command:'pi',then:'/login'},
    asks:'Pi needs Node.js 22.19.0 or newer and npm. Install standalone Node.js now? [Y/n]',refusal:'Pi needs Node.js',
    lines:['Pi Installer','Downloading Node.js','Verifying Node.js download','Installing Pi','Pi 1.12.0 installed','Start pi now? [Y/n] n'],
    options:[{id:'compact',name:'Compact by itself',values:named('On','Off')},{id:'steer',name:'Messages while it works',values:named('One at a time','All at once')},{id:'extensions',name:'Your Pi extensions',values:named('On','Off')}]},
  {id:'opencode',name:'OpenCode',about:'Open source, for many providers',version:'2.7.0',loginAccount:'1 provider: OpenCode Zen',
    command:NPM,hint:'OpenCode comes through npm. This computer has no npm, so the first line takes the one of Circus.',
    program:'C:\\Users\\Ada\\AppData\\Roaming\\npm\\opencode.cmd',login:{command:'opencode auth login'},lines:['added 3 packages in 14s'],
    options:[{id:'mode',name:'Way of work',values:named('Build','Plan')}]}
];
const NO_SPACE = 'There is not enough space on the disk.';

/** scene: the state of the review bar to begin with, or nothing for a computer with three agents. */
function createSample(scene) {
  const watchers = new Set(),states = new Map(AGENTS.map(({id}) => [id,{step:'none',isIn:false,options:{}}]));
  const queue = [],runs = [];
  let search = 'done';
  const infoOf = id => AGENTS.find(agent => agent.id === id),at = id => states.get(id);
  const runOf = id => runs.findLast(({agent}) => agent === id);
  const tell = () => watchers.forEach(watcher => watcher());
  const change = (id, values) => Object.assign(at(id),values);
  const providers = createProviderSamples(tell);

  function next() {
    if (!queue.length || AGENTS.some(({id}) => at(id).step === 'installing')) return;
    begin(queue.shift());
  }
  function begin(id, done = 0) {
    const {name,command,lines,asks} = infoOf(id),left = lines.slice(done);
    if (asks) left.splice(1,0,'?');
    change(id,{step:'installing',seconds:0});
    runs.push({id:runs.length + 1,agent:id,name,command,lines:lines.slice(0,done),left});
  }
  function end(id, step, reason) {
    change(id,{step,reason});
    next();
  }
  function fail(id, reason, line) {
    const run = runOf(id);
    run.error = line;
    run.lines.push(line);
    end(id,'failed',reason);
  }
  function work() {
    const agent = AGENTS.find(({id}) => at(id).step === 'installing');
    if (!agent) return;
    const {id,asks} = agent,run = runOf(id),state = at(id);
    if (run.question) return;
    state.seconds++;
    if (state.seconds % 2 === 0) {
      const line = run.left.shift();
      if (line === '?') run.question = asks;
      else if (state.fails && run.left.length < 2) fail(id,'no space on the disk',NO_SPACE);
      else {
        if (line) run.lines.push(line);
        if (!run.left.length) end(id,'ready');
      }
    }
    tell();
  }
  setInterval(work,700);

  const has = (...ids) => ids.forEach(id => change(id,{step:'ready',isIn:true}));
  const wait = (...ids) => ids.forEach(id => {change(id,{step:'waits'});queue.push(id)});
  function past(id, isFailed) {
    begin(id,isFailed ? 3 : infoOf(id).lines.length);
    if (isFailed) fail(id,'no space on the disk',NO_SPACE);
    else end(id,'ready');
  }
  const scenes = {
    first() {},
    install() {begin('claude',2);change('claude',{seconds:9})},
    queue() {past('claude');begin('codex',2);wait('opencode','pi')},
    question() {past('claude');begin('pi',1);runOf('pi').left.splice(0,2,'Downloading Node.js');runOf('pi').question = infoOf('pi').asks;wait('codex')},
    failure() {begin('codex',2);change('codex',{fails:true});wait('claude')},
    skipped() {},none() {},
    two:() => has('claude','pi'),
    agent:() => has('claude','codex','pi','opencode')
  };
  (scenes[scene] ?? (() => has('pi','claude','codex')))();

  return {
    scene,search:() => search,runs:() => runs,
    list:() => AGENTS.map(agent => ({...agent,...at(agent.id),question:runOf(agent.id)?.question})),
    /** The options that only this agent has: [{id, name, values: [{value, name}]}]. */
    providers:providers.of,providerLogin:providers.login,providerAnswer:providers.answer,providerCancel:providers.cancel,providerLogout:providers.logout,
    options:id => infoOf(id).options,canKeepOptions:() => true,optionsAsked:() => ({}),
    knows:() => !!scene,
    isThere:id => at(id)?.step === 'ready',
    watch(watcher) {
      watchers.add(watcher);
      return () => watchers.delete(watcher);
    },
    install(id) {
      wait(id);
      change(id,{fails:false});
      next();
      tell();
    },
    cancel(id) {
      const wasRunning = at(id).step === 'installing',run = runOf(id);
      if (queue.includes(id)) queue.splice(queue.indexOf(id),1);
      change(id,{step:'none'});
      if (wasRunning) {
        run.question = '';
        run.lines.push('Cancelled.');
        next();
      }
      tell();
    },
    answer(id, typed) {
      const text = typed || 'Y';
      const run = runOf(id);
      run.lines.push(`${run.question} ${text}`);
      run.question = '';
      if (/^n/i.test(text)) fail(id,infoOf(id).refusal,'Will skip Node.js install.');
      tell();
    },
    /** step: that of agents/login-card.js, or nothing to stop. */
    login(id, step) {
      change(id,{loginStep:step});
      tell();
      if (['wait','send'].includes(step)) setTimeout(() => {
        if (at(id).loginStep !== step) return;
        change(id,{loginStep:undefined,isIn:true});
        tell();
      },2200);
    },
    logout(id) {
      change(id,{isIn:false});
      tell();
    },
    setOption(id, option, value) {
      if (value === undefined) delete at(id).options[option];
      else at(id).options[option] = value;
      tell();
    }
  };
}
/** Returns null in an app without the installation of agents. */
module.exports = (host, scene) => scene ? host.agentSetup = createSample(scene) : host.agentSetup ??= createSample();
