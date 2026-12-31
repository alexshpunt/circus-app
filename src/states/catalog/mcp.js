// Settings → MCP servers: the servers whose tools scripts can call.
const {SETTINGS,hostWith,openPage} = require('catalog/settings').parts;

const tool = (name, description, more) => ({name,description,changes:false,on:true,...more});
const TOOLS = [tool('search','Finds pages by words'),tool('update_page','Changes a page',{changes:true})];
const server = (name, more) => ({id:name,name,note:'',on:true,address:`https://mcp.example.com/${name}`,is_web:true,secrets:'',state:'ready',reason:null,url:null,login:false,account:null,tools:TOOLS,...more});
const NOTION = server('notion',{note:'Pages of the team',login:true,account:'ada@example.com'});
const POSTGRES = server('postgres',{address:'npx -y postgres-mcp',is_web:false,secrets:'DATABASE_URL=postgres://localhost',tools:[TOOLS[0]]});
const FOUND = [{key:'notion',name:'notion',address:NOTION.address,agents:['claude','codex'],is_there:true},{key:'draw',name:'draw',address:'npx -y draw-mcp',agents:['opencode'],is_there:false},
  {key:'files',name:'files',address:'npx -y files-mcp',agents:['claude'],is_there:false}];

/** post(path, body, list): what Circus Core does with a change. It can change the list or return an answer. */
const answers = ({servers = [],found = [],status = 200,error,post}) => {
  const list = structuredClone(servers);
  return ({method,path,body}) => {
    if (!path.startsWith('/mcp')) return;
    if (status !== 200) return {status,body:{error}};
    if (method === 'POST') return post?.(path,body,list) ?? {status:200,body:{}};
    return {status:200,body:{servers:path === '/mcp/found' ? found : list}};
  };
};
const page = (name, host, open, {codemode = true,agents = ['claude']} = {}) => ({name,
  world:usual => ({host:hostWith({keptSettings:{...SETTINGS,codemode_agents:agents},answerList:answers(host)}),agents:usual.agents().map(agent => ({...agent,codemode}))}),
  async open(stage) {
    await openPage(stage,'MCP servers');
    await open(stage);
  }});
const sees = (...words) => async ({see}) => {
  for (const word of words) await see(['.settings-mcp',word]);
};
const details = (name, more) => async stage => {
  await stage.press(['.mcp-name',name]);
  await stage.see('.mcp-details');
  await more?.(stage);
};
const press = name => stage => stage.press(['.settings-mcp button',name]);
const fill = values => async stage => {
  await press('Add a server…')(stage);
  for (const [name,value] of Object.entries(values)) await stage.type(`.mcp-form [name=${name}]`,value);
  await stage.press('.mcp-form .mainbtn');
};
const refuse = error => () => ({status:400,body:{error}});
const NEW = {address:'https://mcp.example.com/docs',name:'docs'};
const wrong = (name, values, text) => page(name,{servers:[NOTION]},async stage => {
  await fill(values)(stage);
  await stage.see(['.mcp-form .settings-error',text]);
});
const remove = {servers:[NOTION,POSTGRES],post(path, body, list) {
  if (path.endsWith('/remove')) list.shift();
  if (path.endsWith('/restore')) list.unshift(NOTION);
}};
const removeNotion = details('notion',async stage => {
  await press('Remove')(stage);
  await stage.see(['.mcp-undo','notion is out of the list']);
});

module.exports = {place:'MCP servers',states:[
  page('No servers',{},sees('No servers yet')),
  page('Each state of a server',{servers:[NOTION,server('sentry',{state:'login',tools:[]}),server('linear',{state:'waiting',tools:[]}),server('docs',{state:'connecting',tools:[]}),
    {...POSTGRES,state:'failed',reason:'The command ended with code 1: DATABASE_URL is not set',tools:[]},server('playwright',{on:false,state:'off'})]},
    sees('2 tools','Needs a login','Waits for your browser','Connects','DATABASE_URL is not set','Off')),
  page('Details of a server with a login',{servers:[NOTION]},details('notion',sees('ada@example.com','changes data'))),
  page('Details of a login without an account',{servers:[{...NOTION,account:null}]},details('notion',sees('Logged in'))),
  page('Login waits for the browser',{servers:[server('sentry',{state:'login',tools:[]})],post(path, body, list) { if (path.endsWith('/login')) list[0].state = 'waiting'; }},async stage => {
    await press('Log in')(stage);
    await stage.see(['.mcp-state','Waits for your browser']);
  }),
  page('List changes while the user types',{servers:[NOTION,POSTGRES]},details('notion',async ({type,host,see}) => {
    await type('.mcp-details [data-note]','Pages and tasks of the team');
    host.answerList = answers({servers:[NOTION,{...POSTGRES,on:false,state:'off'}]});
    host.fromApp({type:'agents',message:{op:'work_changed',topic:'mcp'}});
    await see(['.mcp-state','Off']);
  })),
  page('Details of a server that is a command',{servers:[POSTGRES]},details('postgres',sees('npx -y postgres-mcp'))),
  page('One tool is off',{servers:[NOTION],post(path, {tool}, list) { if (tool) list[0].tools.find(({name}) => name === tool.name).on = tool.on; }},
    details('notion',async ({press,see}) => {
      await press('.mcp-tools [data-tool=update_page]');
      await see(['.mcp-state','1 of 2 tools']);
    })),
  page('Removed server can come back',remove,removeNotion),
  page('Removed server came back',remove,async stage => {
    await removeNotion(stage);
    await press('Undo')(stage);
    await stage.see(['.mcp-name','notion']);
  }),
  page('Change was refused',{servers:[NOTION],post:path => path === '/mcp/notion' && refuse('The server is not in the list any more.')()},async ({press,hold}) => {
    await press('.mcp-row input');
    await hold(['.toast,#toast','not in the list any more']);
  }),
  page('New server',{},async stage => {
    await press('Add a server…')(stage);
    await stage.see(['.page-head h1','New server']);
  }),
  page('New server without an address',{},async stage => {
    await fill({})(stage);
    await stage.see(['.mcp-form .settings-error','Enter the address']);
  }),
  wrong('New server with a wrong name',{...NEW,name:'1 docs'},'begins with a letter'),
  wrong('New server with a name of the list',{...NEW,name:'notion'},'already has a server with the name notion'),
  wrong('New server with a wrong secret',{...NEW,secrets:'4711'},'as NAME=value'),
  wrong('Name of a command comes from its package',{address:'npx -y @example/mcp-server-notion@latest'},'the name notion'),
  page('New server was closed with Escape',{},async stage => {
    await press('Add a server…')(stage);
    await stage.key('Escape','.mcp-form [name=address]');
    await stage.see(['.settings-mcp button','Add a server…']);
  }),
  page('New server was refused',{post:path => path === '/mcp' && refuse('Scripts already have a function with the name docs. Choose another name.')()},async stage => {
    await fill(NEW)(stage);
    await stage.see(['.mcp-form .settings-error','Choose another name']);
  }),
  page('New server connects',{post(path, body, list) {
    if (path !== '/mcp') return;
    list.push(server('docs',{state:'connecting',tools:[]}));
    return {status:200,body:{id:'docs'}};
  }},async stage => {
    await fill(NEW)(stage);
    await stage.see(['.mcp-state','Connects']);
  }),
  page('Servers of the agents',{servers:[NOTION],found:FOUND},async stage => {
    await press('Add from agents (2)…')(stage);
    await stage.press('.mcp-choices [value=draw]');
    await stage.see(['.mcp-choices','Already in the list']);
  }),
  page('Two servers of the agents are chosen',{servers:[NOTION],found:FOUND},async stage => {
    await press('Add from agents (2)…')(stage);
    for (const key of ['draw','files']) await stage.press(`.mcp-choices [value=${key}]`);
    await stage.see(['.mcp-form .mainbtn','Add 2 servers']);
  }),
  page('No agent works with scripts',{servers:[NOTION]},sees('nobody uses this list'),{agents:[]}),
  page('No agent on this machine can do it',{},sees('They need Linux or WSL'),{codemode:false}),
  page('Circus Core is too old',{status:404},sees('newer Circus Core')),
  page('Circus Core cannot read the list',{status:502,error:'read servers.json: it is not a list of servers'},sees('it is not a list of servers'))
]};
