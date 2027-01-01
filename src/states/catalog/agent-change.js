// The new session of the next agent is 'empty' in the simulated host.
const world = host => ({talks}) => ({talks:{...talks(),empty:[]},...(host && {host})});
const choose = async ({press,see}, name = 'Codex') => {
  await press(['#agent','Pi']);
  await press(['.pop-row',name]);
  await see(['#agent',name]);
};
const send = async stage => {
  await choose(stage);
  await stage.type('#input','Check it with a test');
  await stage.key('Enter','#input');
};
const failed = (name, about, host, words) => ({name,about,world:world(host),async open(stage) {
  await send(stage);
  await stage.see(['#status',words]);
  await stage.see(['#composer','Check it with a test']);
}});
module.exports = {place:'Another agent in a chat',states:[
  {name:'Choice of the next agent',async open({press,see}) {
    await press(['#agent','Pi']);
    await see(['.pop-row','Codex']);
  }},
  {name:'Chosen agent waits for the next message',about:'The row in the sidebar keeps the former agent until then.',open:stage => choose(stage)},
  {name:'Chosen agent in a narrow window',width:620,open:stage => choose(stage)},
  {name:'Agent goes on from here',world:world(),async open(stage) {
    await send(stage);
    await stage.see(['.new-agent','Codex goes on from here']);
    await stage.see(['#chat','Check it with a test']);
    stage.host.tell('empty',{sessionUpdate:'agent_message',messageId:'a1',content:stage.world.text('The test passes: one order pays once.')});
    stage.rest('empty');
    await stage.see(['#chat','The test passes']);
  }},
  {name:'Next agent starts',about:'Stop keeps the former agent.',world:world({silent:{'session/new':true}}),async open(stage) {
    await send(stage);
    await stage.pause(500);
  }},
  failed('Next agent did not start','The former agent is still there, and the message is in the field.',{startFails:'spawn codex ENOENT'},'Codex did not start'),
  failed('Next agent needs a login','Log in opens its page in the settings.',{needsLogin:true},'Log in'),
  {name:'Agent cannot change during the work',async open({work,hover,see}) {
    work('retry','Find the slow query');
    await see(['#chat','Find the slow query']);
    await hover('#agent');
  }}
]};
