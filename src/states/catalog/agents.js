const {act,rested} = require('sidebar');
const {installed,hostWith,openPage,SETTINGS,OLD,FULL} = require('catalog/settings').parts;
const NONE = installed([]);
const OPTIONS = [
  {configId:'model',category:'model',name:'Model',type:'select',currentValue:'one',options:[{value:'one',name:'One'}]},
  {configId:'mode',category:'mode',name:'Permissions',type:'select',currentValue:'ask',options:[{value:'ask',name:'Ask first'},{value:'all',name:'Full access'}]},
  {configId:'fast',name:'Fast answers',type:'boolean',currentValue:false}
];
const IN = {state:'authenticated',accounts:[{label:'ChatGPT Plus',email:'ada@example.com',active:true}]},OUT = {state:'unauthenticated',accounts:[]};
const codex = {id:'codex',name:'Codex',login:{methods:['api-key','chat-gpt'],keepsSecret:true}};

// The installation of agents. The dialog of the first start and Settings → All agents have the same rows.
const terminalOf = ({until}, agent) => until(() => (JSON.parse(sessionStorage.getItem('shells')) ?? []).find(({chat}) => chat === 'install:' + agent)?.id,'the installation of ' + agent);
const rowButton = (agent, name) => [`[data-row="${agent}"] button`,name];
async function install(stage, agent = 'pi') {
  await stage.press(rowButton(agent,'Install'));
  await stage.see([`[data-row="${agent}"]`,'Installing']);
  return terminalOf(stage,agent);
}
/** The installer ends after its text is on the screen. Before that, nothing listens to its terminal. */
async function end({host,see}, terminal) {
  await see(['.setup-log',host.outputs[terminal].trim().split('\n').pop().trim().slice(0,40)]);
  host.playApp({op:'finish_shell',terminal});
}
const asks = question => async stage => {
  stage.host.print(await install(stage),'Pi Installer\nChecks the computer…\n' + question);
  await stage.see('.setup-question');
};
const fails = output => async stage => {
  const terminal = await install(stage);
  stage.host.print(terminal,output);
  await end(stage,terminal);
  await stage.see(['[data-row="pi"]','Failed']);
};
const first = (name, open) => ({name:'First start: ' + name,world:({newChat}) => ({selected:'new',list:[newChat()],talks:{},host:{installs:NONE}}),async open(stage) {
  await stage.see('.setup-dialog[open]');
  await open?.(stage);
}});
// The list knows a login after the page of the agent asked for it.
async function seenLogin({press,see}) {
  await press(['#sections button','Codex']);
  await see(['.settings-agent-page','Not logged in']);
  await press(['#sections button','All agents']);
}
const all = (name, open, host) => ({name:'All agents: ' + name,world:({newChat}) => ({...(host?.loginStatus && {agents:[{...codex,options:OPTIONS}],selected:'new',list:[newChat()],talks:{}}),host:hostWith({installs:NONE,...host})}),async open(stage) {
  await openPage(stage,'All agents');
  await open?.(stage);
}});

// The page of one agent.
const agentPage = (name, open, {agent = codex,options = OPTIONS,host,...world} = {}) => ({name:`${agent.name}: ${name}`,world:({newChat}) => ({agents:[{...agent,options}],selected:'new',list:[newChat()],
  talks:{},host:hostWith({installs:installed([agent.id],{codex:{chat_version:'1.3.0'}}),loginStatus:IN,...host}),...world}),async open(stage) {
  await openPage(stage,agent.name);
  await open?.(stage);
}});
const sees = (...words) => async ({see}) => {
  for (const text of words) await see(['.settings-agent-page',text]);
};
const press = (...names) => async stage => {
  for (const name of names) await stage.press(['.settings-agent-page button',name]);
};
const out = {host:{loginStatus:OUT}};
/** So many chats work with Codex, and the user presses Log out. */
const busy = (name, count) => ({name:'Codex: ' + name,world:({chat,newChat,said}) => ({agents:[{...codex,options:OPTIONS}],selected:'c0',
  list:[newChat(),...Array.from({length:count},(_, at) => chat('c' + at,['Shop','Payment retries','Bathroom tiles','Prices','Orders'][at],'codex'))],
  talks:Object.fromEntries(Array.from({length:count},(_, at) => ['c' + at,[said(5,true,'Hello'),said(4,false,'I am here.')]])),
  host:hostWith({installs:installed(['codex']),loginStatus:IN})}),async open(stage) {
  const ids = Array.from({length:count},(_, at) => 'c' + at);
  await stage.see(['#chat .turn','I am here.']);
  await rested(stage,...ids.map((_, at) => ['Shop','Payment retries','Bathroom tiles','Prices','Orders'][at]));
  act(stage,Object.fromEntries(ids.map(id => [id,'works'])));
  await stage.until(() => stage.find('.row.s-working').length === count,'all of them work');
  await openPage(stage,'Codex');
  await press('Log out')(stage);
  await stage.see('.settings-agent-page [role=alertdialog]');
}});
const claude = {id:'claude',name:'Claude Code'},pi = {id:'pi',name:'Pi'};

// Pi has many providers. Circus Core lists them and asks what a login to one needs.
const PROVIDERS = [
  {id:'anthropic',name:'Anthropic',ways:['browser','key'],connection:{kind:'subscription'}},
  {id:'google',name:'Google',ways:['key'],connection:{kind:'env',name:'GEMINI_API_KEY'}},
  {id:'openai',name:'OpenAI',ways:['browser','key']},
  {id:'github-copilot',name:'GitHub Copilot',ways:['browser']}
];
const answersFor = ({method}) => {
  if (method === '_app.circus/providers/list') return {result:{providers:PROVIDERS}};
  if (method === '_app.circus/providers/answer') return {result:{}};
  if (method === '_app.circus/providers/logout') return {error:'The file is locked'};
};
const manyPage = (name, open, host) => agentPage(name,open,{agent:pi,host:{loginStatus:null,answerAgent:answersFor,...host}});
/** A login to one of the providers, up to the question that Pi asks. */
const providerLogin = (provider, way, question) => async stage => {
  await press('Add a provider…')(stage);
  await stage.press([`.settings-agent-page [data-row="${provider}"] button`,way]);
  await stage.until(() => stage.host.logins.length,'the login');
  if (question) stage.host.tellNews('_app.circus/providers/question',{requestId:stage.host.logins.at(-1).id,question});
};

module.exports = {place:'Agents',states:[
  first('no agent is on the computer'),
  first('command of an agent is open',({press}) => press('[data-row="claude"] .setup-who')),
  first('agent is installed now',async stage => {
    stage.host.print(await install(stage),'Pi Installer\nDownloads pi 1.2.3…');
    await stage.see(['.setup-log','Downloads pi']);
  }),
  first('second agent waits for the first',async stage => {
    await install(stage);
    await stage.press(rowButton('codex','Install'));
    await stage.see(['[data-row="codex"]','Waiting']);
  }),
  first('installer asks a question',asks('Pi needs Node.js. Install it now? [Y/n]')),
  first('installer asks for a password',asks('[sudo] password for ada: ')),
  first('installation failed',fails('curl: (6) Could not resolve host')),
  first('installation failed with a long reason',fails('npm error '.repeat(40))),
  first('agent is there and does not start',async stage => {
    const terminal = await install(stage);
    stage.host.print(terminal,'Installed to /home/ada/bin/pi');
    stage.host.installs = installed(['pi'],{pi:{version:null}});
    await end(stage,terminal);
    await stage.see(['[data-row="pi"]','the program does not start']);
  }),
  first('installation is cancelled',async stage => {
    await install(stage);
    await stage.press(rowButton('pi','Cancel'));
    await stage.see(['.setup-log','Cancelled.']);
  }),
  first('agent is installed',async stage => {
    const terminal = await install(stage);
    stage.host.print(terminal,'pi 1.2.3 installed');
    stage.host.installs = installed(['pi']);
    await end(stage,terminal);
    await stage.see(['[data-row="pi"]','Installed · 1.2.3']);
  }),
  first('skipped, a new chat has no agent',async ({press,see}) => {
    await press(['.setup-dialog button','Skip']);
    await see(['.setup-hint','There is no agent on this computer yet']);
  }),
  all('none is installed'),
  all('some are installed',undefined,{installs:installed()}),
  all('all are installed',undefined,{installs:installed(['claude','codex','pi','opencode'])}),
  all('one is not logged in',async stage => {
    await seenLogin(stage);
    await stage.see(['.setup-row','Not logged in yet']);
  },{installs:installed(['codex']),loginStatus:OUT}),
  all('path through Codex to Tools',async ({press,see}) => {
    await press(rowButton('codex','Settings'));
    await press('.settings-agent-page [data-do=tools]');
    await see(['#settings .page-head h1','Tools']);
    await see('#settings .breadcrumbs [title="Back to All agents"]');
  },{installs:installed(['codex']),loginStatus:IN}),
  all('login from the list',async stage => {
    const {press,see} = stage;
    await seenLogin(stage);
    await press(rowButton('codex','Log in'));
    await see('[data-row="codex"] .login-card');
  },{installs:installed(['codex']),loginStatus:OUT}),
  all('installation runs',install),
  all('installer asks a question',asks('Pi needs Node.js. Install it now? [Y/n]')),
  all('Circus looks for them',({see}) => see(['.setup-search','Circus looks for the agents']),{installsNever:true}),
  all('search failed',({see}) => see(['.setup-search',FULL]),{installs:{fails:FULL}}),
  all('Circus Core is too old',({see}) => see(['.setup-search','newer Circus Core']),{installs:undefined}),
  agentPage('logged in',sees('ada@example.com')),
  agentPage('choice of an option',({press}) => press('.settings-agent-page [data-option=mode]')),
  agentPage('option is chosen',sees('Full access'),{host:{keptSettings:{...SETTINGS,agent_options:{codex:{mode:'all',fast:true}}}}}),
  agentPage('option was not saved',async ({press,see}) => {
    await press('.settings-agent-page [data-option=mode]');
    await press(['.pop-row','Full access']);
    await see(['div','The settings were not saved: ' + FULL]);
  },{host:{settingsFail:FULL}}),
  agentPage('not logged in',sees('Not logged in'),out),
  agentPage('waits for the login in the browser',press('Log in'),out),
  agentPage('login did not work',async stage => {
    await press('Log in')(stage);
    await stage.until(() => stage.host.logins.length,'the login');
    stage.host.endLogin({error:{code:-32000,message:'The service refused the code.'}});
    await sees('The login did not work')(stage);
  },out),
  agentPage('field for an API key',press('Use an API key…'),out),
  agentPage('API key is checked',async stage => {
    await press('Use an API key…')(stage);
    await stage.type('.settings-agent-page input[type=password]','sk-example');
    await press('Log in')(stage);
    await sees('checks the API key')(stage);
  },out),
  busy('logout while one chat works',1),
  busy('logout while five chats work',5),
  agentPage('logout did not work',async stage => {
    await press('Log out')(stage);
    await sees('The logout did not work: The file is locked')(stage);
  },{host:{logoutFails:'The file is locked'}}),
  agentPage('tells its options after the login',sees('after the login'),{options:[],host:{loginStatus:OUT,needsLogin:true}}),
  agentPage('waits for the login and the options',sees('for its login…','for its options…'),{agent:claude,options:[],host:{silent:{'auth/status':true,'session/new':true}}}),
  agentPage('did not answer',sees('for its login: ' + FULL,'for its options: The folder is gone'),{agent:claude,options:[],host:{silent:{'auth/status':FULL,'session/new':'The folder is gone'}}}),
  agentPage('has no options',sees('Which agents work with scripts'),{agent:{id:'opencode',name:'OpenCode'},options:[],host:{loginStatus:null}}),
  agentPage('does not tell its login',sees('does not tell Circus if it has a login'),{agent:pi,host:{loginStatus:null}}),
  manyPage('lists its providers',sees('Anthropic','Environment variable GEMINI_API_KEY')),
  manyPage('asks for its providers',sees('asks Pi for its providers'),{silent:{'_app.circus/providers/list':true}}),
  manyPage('did not tell its providers',sees('did not answer when Circus asked for its providers'),{silent:{'_app.circus/providers/list':FULL}}),
  manyPage('logout of a provider did not work',async stage => {
    await stage.press(['.settings-agent-page [data-row="anthropic"] button','Log out']);
    await sees('The logout did not work: The file is locked')(stage);
  }),
  manyPage('providers to add',press('Add a provider…')),
  manyPage('login to a provider starts',providerLogin('openai','Log in')),
  manyPage('login to a provider in the browser',providerLogin('openai','Log in',{type:'browser',url:'https://example.com/login',isPasted:true})),
  manyPage('login to a provider with a code',providerLogin('github-copilot','Log in',{type:'code',userCode:'8F2C-91BD',url:'https://example.com/device'})),
  manyPage('login to a provider asks a choice',providerLogin('github-copilot','Log in',{type:'select',message:'Select GitHub deployment type',options:[{id:'github.com',label:'GitHub.com'},{id:'enterprise',label:'GitHub Enterprise'}]})),
  manyPage('login to a provider asks a text',providerLogin('github-copilot','Log in',{type:'text',message:'GitHub Enterprise URL or domain',placeholder:'company.ghe.com',isOptional:true})),
  manyPage('API key of a provider',providerLogin('openai','Use an API key…',{type:'secret'})),
  manyPage('login to a provider is saved',providerLogin('openai','Use an API key…',{type:'checks'})),
  manyPage('login to a provider did not work',async stage => {
    await providerLogin('openai','Log in')(stage);
    stage.host.endLogin({error:{code:-32603,message:'The login was not finished in 5 minutes.'}});
    await sees('The login did not work')(stage);
  }),
  agentPage('Circus Core is too old for the options',sees('This needs a newer Circus Core.'),{agent:pi,options:[],host:{loginStatus:null,keptSettings:OLD}})
]};
