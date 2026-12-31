const codex = {id:'codex',name:'Codex',options:[],login:{methods:['api-key','chat-gpt'],keepsSecret:true}};
const world = more => ({SHOP}) => ({agents:[codex],selected:'shop',list:[{type:'topic',id:'shop',session:'shop',name:'Shop',harness:'codex',path:SHOP,parked:false,awake:true,children:[],expanded:true}],
  talks:{shop:[{from_user:true,text:'Hello',time:new Date().toISOString()},{from_user:false,text:'I am here.',time:new Date().toISOString()}]},host:{needsLogin:true},...more});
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
  login('Agent has only a login in the terminal',undefined,{agents:[{...codex,login:undefined}]})
]};
