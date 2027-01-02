const codex = {id:'codex',name:'Codex',options:[],login:{methods:['api-key','chat-gpt'],keepsSecret:true}};
const added = offers => ({id:'goose',name:'Goose',options:[],registered:{},login:{methods:offers.map(({id}) => id),offers:offers.map(offer => ({type:'agent',...offer}))}});
const world = ({agent = codex,...more} = {}) => ({chat,newChat,said}) => ({agents:[agent],selected:'shop',list:[newChat(),chat('shop','Shop',agent.id)],
  talks:{shop:[said(5,true,'Hello'),said(4,false,'I am here.')]},host:{needsLogin:true},...more});
const login = (name, last, more) => ({name,world:world(more),async open(stage) {
  await stage.type('#input','Move all dates to the new format.');
  await stage.key('Enter','#input');
  await stage.see('#chat .login-card');
  await last?.(stage);
}});
const begin = async ({press,see}) => {
  await press(['.login-card button','Log in']);
  await see(['.login-card','Waits for the login']);
};
module.exports = {place:'Login of an agent',states:[
  {name:'Agent of the chat is removed',world:({chat,newChat,said}) => ({agents:[codex],selected:'shop',list:[newChat(),chat('shop','Shop','goose')],talks:{shop:[said(5,true,'Hello'),said(4,false,'I am here.')]}}),open:({see}) => see(['#agent','goose'])},
  login('Agent needs a login'),
  login('Waits for the browser',begin),
  login('Login did not work',async stage => {
    await begin(stage);
    stage.host.endLogin({error:{code:-32000,message:'The service refused the code.'}});
    await stage.see(['.login-card','did not work']);
  }),
  login('Field for an API key',({press}) => press(['.login-card button','Use an API key'])),
  login('API key is checked',async ({press,type,key}) => {
    await press(['.login-card button','Use an API key']);
    await type('.login-card input','sk-example');
    await key('Enter','.login-card input');
  }),
  login('Agent has only a login in the terminal',undefined,{agent:{...codex,login:undefined}}),
  login('Agent with many providers',undefined,{agent:{id:'pi',name:'Pi'}}),
  login('Added agent with one login',undefined,{agent:added([{id:'oauth',name:'Log in with Goose'}])}),
  login('Added agent with several logins',undefined,{agent:added([{id:'google',name:'Login with Google or GitHub'},{id:'wechat',name:'Login with WeChat'},{id:'domain',name:'Login with Enterprise Domain'}])}),
  login('Login of an added agent did not work',async stage => {
    await begin(stage);
    stage.host.endLogin({error:{code:-32000,message:'The service refused the code.'}});
    await stage.see(['.login-card','did not work']);
  },{agent:added([{id:'oauth',name:'Log in with Goose'}])}),
  login('Added agent without a login in Circus',undefined,{agent:added([])}),
  // Circus Core tells it after a login in the settings, and the message goes out to a new process.
  login('Login in the settings lets the message go out',async stage => {
    stage.host.needsLogin = false;
    stage.host.tellNews('auth/status_update',{state:'authenticated'});
    await stage.until(() => stage.host.prompts.some(text => text.includes('Move all dates')),'the message');
  },{agent:{id:'pi',name:'Pi'}})
]};
