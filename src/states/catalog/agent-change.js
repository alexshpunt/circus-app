// The new session of the next agent is 'empty' in the simulated host.
const world = (host, more) => given => ({talks:{...given.talks(),empty:[]},...(host && {host}),...more?.(given)});
const withoutModels = ({agents}) => ({agents:agents().map(agent => agent.id === 'codex' ? {...agent,options:[]} : agent)});
const choose = async ({press,see}, name = 'Codex') => {
  await press(['#agent','Pi']);
  await press(['.pop-row',name]);
  await see(['#agent',name]);
};
const sendNow = async stage => {
  await stage.type('#input','Check it with a test');
  await stage.key('Enter','#input');
};
const send = async stage => {
  await choose(stage);
  await sendNow(stage);
};
const cameBack = async (stage, words) => {
  await stage.see(['#status',words]);
  await stage.until(() => stage.find('#input')[0]?.value === 'Check it with a test','the message in the field');
};
const failed = (name, about, host, words) => ({name,about,world:world(host),async open(stage) {
  await send(stage);
  await cameBack(stage,words);
}});
module.exports = {place:'Another agent in a chat',states:[
  {name:'Choice of the next agent',async open({press,see}) {
    await press(['#agent','Pi']);
    await see(['.pop-row','Codex']);
  }},
  {name:'Chosen agent waits for the next message',about:'The row in the sidebar keeps the former agent until then.',open:stage => choose(stage)},
  {name:'Chosen agent in a narrow window',width:620,open:stage => choose(stage)},
  {name:'Chosen agent tells no models',world:world(undefined,withoutModels),open:stage => choose(stage)},
  {name:'Agent goes on from here',world:world(),async open(stage) {
    await send(stage);
    await stage.see(['.new-agent','Codex goes on from here']);
    await stage.until(() => stage.host.prompts.length,'the message at the agent');
    stage.host.tell('empty',{sessionUpdate:'agent_message',messageId:'a1',content:stage.world.text('The test passes: one order pays once.')});
    stage.rest('empty');
    await stage.see(['#chat','The test passes']);
  }},
  {name:'Next agent starts',about:'Stop keeps the former agent.',world:world({silent:{'session/new':true}}),async open(stage) {
    await send(stage);
    await stage.pause(500);
  }},
  {name:'Start of the next agent was stopped',about:'The former agent is still there, and the message is in the field.',world:world({silent:{'session/new':true}}),async open(stage) {
    await send(stage);
    await stage.see(['.new-agent','Codex goes on from here']);
    await stage.press(['button','Stop']);
    await stage.gone('.new-agent');
  }},
  failed('Next agent did not start','The former agent is still there, and the message is in the field.',{startFails:'spawn codex ENOENT'},'Codex did not start'),
  failed('Next agent needs a login','Log in opens its page in the settings.',{needsLogin:true},'Log in'),
  {name:'Next agent tells only after the message that its login is missing',world:world(),async open(stage) {
    await send(stage);
    await stage.until(() => stage.host.prompts.length,'the message at the agent');
    stage.host.tell('empty',{sessionUpdate:'state_update',state:'idle',stopReason:'error',error:{code:-32000,message:'Authentication required'}});
    await cameBack(stage,'Log in');
  }},
  {name:'Former agent works again before the message',about:'A helper woke it after the choice. The message stays in the field.',async open(stage) {
    await choose(stage);
    stage.work('retry','Find the slow query');
    await stage.see(['#chat','Find the slow query']);
    await sendNow(stage);
    await cameBack(stage,'still works');
  }},
  {name:'Agent cannot change during the work',async open({work,hover,see}) {
    work('retry','Find the slow query');
    await see(['#chat','Find the slow query']);
    await hover('#agent');
  }}
]};
