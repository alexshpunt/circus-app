// Settings → All agents, below the agents of Circus: the ones that the user added, and the way to one more.
const {hostWith,openPage,installed} = require('catalog/settings').parts;

const MARK = 'data:image/svg+xml;base64,' + btoa('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="M8 1l7 7-7 7-7-7z"/></svg>');
const agent = (id, name, more) => ({id,name,command:[id,'acp'],env:{},icon:null,version:null,extension:null,...more});
const GOOSE = agent('goose','Goose',{version:'1.30.0',icon:MARK}),TEAM = agent('team','Team agent',{command:['node','/home/ada/agents/team agent.mjs'],env:{API_KEY:'k'}});
const LONG = agent('review','The agent for reviews that the platform team maintains for every repository',{command:['/home/ada/work/platform/agents/review/bin/start-the-review-agent','--acp','--profile','strict-with-explanations']});
const offer = (id, name, vendor, more) => ({id,name,vendor,description:'Works in the terminal and in editors',website:'https://example.com/' + id,icon:null,version:'1.31.1',program:null,way:{kind:'npm'},...more});
const OFFERS = [offer('goose','Goose','Block'),offer('gemini','Gemini CLI','Google',{icon:MARK}),offer('cline','Cline','Cline',{program:'/home/ada/bin/cline'}),
  offer('cursor','Cursor','Cursor',{way:{kind:'archive',checked:false}}),
  offer('openhands','OpenHands','OpenHands',{way:null,description:'A platform for agents that write code, run commands, browse the web and call other services, with a long description that the maker wrote for a page much wider than this one'})];
const FILE = '/home/ada/.circus/agents.json';

/** change(method, id, agents): what Circus Core does. It can change the list, or return an answer or a promise of one. */
const answers = ({agents = [],problems = [],offers = OFFERS,status = 200,error,change}) => {
  const list = structuredClone(agents);
  return async ({method,path}) => {
    const [,kind,id] = path.split('/');
    if (!['registered','registry'].includes(kind)) return;
    if (status !== 200) return {status,body:{error}};
    if (method !== 'GET') return await change?.(method,id,list) ?? {status:200,body:{}};
    return kind === 'registry' ? Array.isArray(offers) ? {status:200,body:offers} : offers : {status:200,body:{agents:list,problems}};
  };
};
const SEEN = '.own-agents';
const page = (name, host, open) => ({name,world:{host:hostWith({installs:installed(['claude']),answerList:answers(host)})},async open(stage) {
  await openPage(stage,'All agents');
  await stage.see([SEEN,'Added agents']);
  await open?.(stage);
}});
const press = name => stage => stage.press([`${SEEN} button`,name]);
const sees = (...words) => async ({see}) => { for (const word of words) await see([SEEN,word]); };
const inRow = (id, name) => stage => stage.press([`.own-agents [data-row="${id}"] button`,name]);
const adding = (name, host, open) => page('add: ' + name,host,async stage => {
  await press('Add an agent…')(stage);
  await open(stage);
});
const typed = (name, values, text, change) => adding(name,{agents:[GOOSE],change},async stage => {
  await sees('Gemini CLI')(stage);
  await press('Enter a command…')(stage);
  for (const [field,value] of Object.entries(values)) await stage.type(`.own-form [name=${field}]`,value);
  await stage.press('.own-form .mainbtn');
  await sees(text)(stage);
});
const never = () => new Promise(() => {}),refuse = error => () => ({status:400,body:{error}});
const choose = (id, name, text) => async stage => {
  await inRow(id,name)(stage);
  await sees(text)(stage);
};

module.exports = {place:'Added agents',states:[
  page('none',{},sees('Circus can work with each agent')),
  page('some',{agents:[GOOSE,TEAM,LONG,agent('shop','Shop agent',{extension:'shop-tools'})]},sees('From the extension shop-tools')),
  page('a fault in the file',{agents:[GOOSE],problems:[{file:FILE,id:'team',message:'Team agent has no command'},{file:FILE,id:null,message:'expected a comma at line 4'}]},sees('has no command')),
  page('Circus Core is too old',{status:404,error:'not found'},sees('newer Circus Core')),
  page('the list cannot be read',{status:500,error:'The disk is full.'},sees('The disk is full.')),
  page('change one',{agents:[GOOSE,TEAM]},async stage => {
    await inRow('team','Edit…')(stage);
    await stage.see('.own-edit form');
  }),
  page('remove one',{agents:[GOOSE,TEAM]},choose('goose','Remove…','Remove Goose?')),
  page('is removed now',{agents:[GOOSE,TEAM],change:never},async stage => {
    await choose('goose','Remove…','Remove Goose?')(stage);
    await stage.press(['.own-agents [role=alertdialog] button','Remove']);
    await sees('Circus removes it…')(stage);
  }),
  page('the removal failed',{agents:[GOOSE],change:refuse('The disk is full.')},async stage => {
    await choose('goose','Remove…','Remove Goose?')(stage);
    await stage.press(['.own-agents [role=alertdialog] button','Remove']);
    await sees('is still here')(stage);
  }),
  page('a newer version installs',{agents:[GOOSE],change:never},async stage => {
    await press('Add an agent…')(stage);
    await sees('Gemini CLI')(stage);
    await stage.press('.page-back');
    await choose('goose','Update','Circus installs the new version…')(stage);
  }),
  adding('the list',{agents:[GOOSE]},sees('Found on this computer')),
  adding('a search without a result',{},async stage => {
    await stage.see([SEEN,'Gemini CLI']);
    await stage.type('.own-add [data-search]','nothing like this');
    await sees('No agent has this name.')(stage);
  }),
  adding('the list does not come',{offers:{status:400,body:{error:'the registry of agents does not answer'}}},sees('does not answer')),
  adding('waits for the list',{offers:never()},sees('Circus reads the list')),
  adding('installs one',{change:never},choose('gemini','Install','Circus installs it.')),
  adding('the installation failed',{change:refuse('install Gemini CLI: npm error code ENOTFOUND')},choose('gemini','Install','ENOTFOUND')),
  adding('one is added',{change:(method, id, list) => { list.push(agent(id,'Cline')); }},async stage => {
    await inRow('cline','Add')(stage);
    await stage.see('.own-agents [data-row=cline] .setup-done');
  }),
  adding('opens a site',{},async stage => {
    await stage.see('.own-agents [data-row=openhands]');
    await inRow('openhands','Website')(stage);
  }),
  typed('without a command',{name:'Team'},'Enter the command'),
  typed('without a name',{command:'my-agent acp',name:' '},'Enter a name'),
  typed('a name that is there',{command:'goose acp'},'There is already an agent'),
  typed('a wrong variable',{command:'my-agent acp',variables:'no value'},'Write each variable'),
  typed('the program starts',{command:'node "/home/ada/my agents/team.mjs" --acp'},'Starts it…',never),
  typed('the program is no agent',{command:'cat --acp'},'ended before',refuse('cat ended before it answered as an agent: cat: unrecognized option')),
  {name:'in the menu of a new chat',world:({newChat}) => ({agents:[{id:'claude',name:'Claude Code',options:[]},{id:'goose',name:'Goose',options:[],registered:{icon:MARK,extension:null}},{id:'team',name:'Team agent',options:[],registered:{icon:null,extension:null}}],
    selected:'new',list:[newChat()],talks:{},host:hostWith({installs:installed(['claude']),answerList:answers({agents:[GOOSE,TEAM]})})}),async open({press:touch,see}) {
    await touch('#agent');
    await see(['.pop,.menu,[role=menu]','Goose']);
  }}
]};
