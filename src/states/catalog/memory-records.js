// The records of the memory that come with each message: the choice in Settings, the choice of one chat, and the row in the answer.
const {SETTINGS,hostWith,openPage,FULL} = require('catalog/settings').parts,{never} = require('catalog/speech').parts;
const {minutesAgo} = require('world');

const OWN = {id:'own:1',name:'Judge of the team',by:'judge.example.com',isReady:true,own:{name:'Judge of the team',about:'Knows our words',address:'https://judge.example.com/v1',protocol:'openai',model:'judge-1',hasKey:true}};
const MODELS = [{id:'local',name:'This computer',by:'no decision model',isReady:true},{id:'typesafe',name:'Jev',by:'TypeSafe',isReady:true,keyPage:'https://example.com/keys'},{id:'openrouter',name:'Jev',by:'OpenRouter',isReady:false,keyPage:'https://example.com/router'},
  OWN,{id:'pi:openai/judge',name:'Judge',by:'Pi, OpenAI',isReady:true}];
const LOCAL = {state:'ready',received:278,total:278};
const answer = (body, status = 200) => ({status,body});
/** chosen: the model. isOn: the switch. local: how far the local model is. fails: why a model or a key is refused. */
const recalls = ({chosen = 'typesafe',isOn = true,local = LOCAL,fails,refused,bad,choose,status = 200,...more} = {}) => {
  let model = chosen;
  return {keptSettings:{...SETTINGS,memory_model:chosen ?? 'nobody',memory_recall:isOn},...more,answerList({method,path,body}) {
    if (path === '/memory/models') return status === 200 ? answer({models:MODELS,chosen:model,local}) : answer(null,status);
    if (method !== 'POST' || !/^\/memory\/(model|key|wake|model\/save|model\/remove)$/.test(path)) return;
    if (path === '/memory/wake') return answer(null);
    if (fails) return answer({error:fails},400);
    if (choose) return choose();
    if (path === '/memory/model' && bad) return answer({error:bad},400);
    if (path === '/memory/model') model = body.model;
    if (path === '/memory/model/save') return refused ? answer({error:refused},400) : answer({id:OWN.id});
    if (path === '/memory/model/remove') model = 'local';
    return answer(null);
  }};
};
const page = (name, host, ...rest) => {
  const last = rest.pop(),open = typeof last === 'function' ? last : ({see}) => see(['.memory-recall',last]);
  return {name:'Settings: ' + name,world:{host:hostWith(recalls(host))},async open(stage) {
    await openPage(stage,'Memory');
    await stage.see('.memory-recall .settings-pick');
    await open(stage);
  }};
};
const pick = name => async ({press}) => {
  await press('.memory-recall .settings-pick');
  await press(['.pop-row',name]);
};
const addModel = async stage => {
  await pick('Add a model')(stage);
  for (const [name,value] of Object.entries({name:'Judge of the team',address:'https://judge.example.com',model:'judge-1'})) await stage.type(`.model-form input[name=${name}]`,value);
  await stage.press(['.model-form button','Save']);
};
const typeKey = async stage => {
  await pick('OpenRouter')(stage);
  await stage.type('.memory-recall input[type=password]','a key');
  await stage.press(['.memory-recall button','Save']);
};
/** The card under the three dots of the chat. own: the choice of this chat. */
const card = (name, host, text, open) => ({name:'Chat: ' + name,world:{host:hostWith(recalls(host))},async open(stage) {
  await stage.press(['button','Settings of this chat']);
  await stage.see(['.chat-options','Records with each message']);
  await open?.(stage);
  await stage.see(['.recall-note',text]);
}});
const choose = name => ({press}) => press(['.chat-recall button',name]);
const row = (name, data, text) => ({name:'Answer: ' + name,world:{host:{keptEntries:{retry:[{id:'e0',timestamp:minutesAgo(20),customType:'memory_recall',data}]}}},async open({press,see}) {
  await press(['#chat .memory-note summary',text]);
  await see('#chat .memory-note .notice-text');
}});

module.exports = {place:'Records of the memory with a message',states:[
  page('nobody picks them',{chosen:null},'Nobody'),
  page('this computer picks them',{chosen:'local'},'No text leaves the computer'),
  page('a model picks them',{},'go to TypeSafe'),
  page('a model of the user picks them',{chosen:OWN.id},'go to judge.example.com'),
  page('a model of Pi picks them',{chosen:'pi:openai/judge'},'with your login in Pi'),
  page('off, and the model stays',{isOn:false},'It is off'),
  page('the user turns them off',{},async ({press,see}) => {
    await press(['.memory-recall label','Records come with each message']);
    await see(['.memory-recall','It is off']);
  }),
  page('the switch was not saved',{settingsFail:FULL},async ({press,see}) => {
    await press(['.memory-recall label','Records come with each message']);
    await see(['div','The settings were not saved: ' + FULL]);
  }),
  page('choice of the model',{},async ({press,see}) => {
    await press('.memory-recall .settings-pick');
    await see(['.pop-row','Needs a key']);
  }),
  page('the user chooses nobody',{},async stage => {
    await pick('Nobody')(stage);
    await stage.see(['.memory-recall','Choose what picks them to change this']);
  }),
  page('looks if the model answers',{choose:never},async stage => {
    await pick('Judge')(stage);
    await stage.see(['.memory-recall','Checking if it answers']);
  }),
  page('the model does not answer',{fails:'OpenAI does not answer'},async stage => {
    await pick('Judge')(stage);
    await stage.see(['.memory-recall .settings-error','OpenAI does not answer']);
  }),
  page('the model is gone',{chosen:'pi:openai/old'},'is not there any more'),
  page('the form for a model',{},async stage => {
    await pick('Add a model')(stage);
    await stage.see('.model-form input[name=address]');
  }),
  page('the protocols of a model',{},async stage => {
    await pick('Add a model')(stage);
    await stage.press('.model-form .settings-pick');
    await stage.see(['.pop-row','OpenAI Decisions']);
  }),
  page('the form for a model is not complete',{},async stage => {
    await pick('Add a model')(stage);
    await stage.press(['.model-form button','Save']);
    await stage.see(['.model-form .settings-error','Fill in']);
  }),
  page('a new model works',{},async stage => {
    await addModel(stage);
    await stage.gone('.model-form input');
    await stage.see(['.memory-recall','go to judge.example.com']);
  }),
  page('a new model does not answer',{refused:'judge.example.com has no decision model at this address'},async stage => {
    await addModel(stage);
    await stage.see(['.model-form .settings-error','has no decision model']);
  }),
  page('a new model picks badly',{bad:'the model picked mostly wrong records in a test'},async stage => {
    await addModel(stage);
    await stage.see(['.memory-recall>.settings-error','mostly wrong']);
  }),
  page('change of a model',{chosen:OWN.id},async ({press,see}) => {
    await press(['.memory-recall button','Change model']);
    await see('.model-form input[placeholder^="Saved"]');
  }),
  page('the user removes a model',{chosen:OWN.id},async ({press,see}) => {
    await press(['.memory-recall button','Change model']);
    await press(['.model-form button','Remove']);
    await see(['.memory-recall','No text leaves the computer']);
  }),
  page('a key is missing',{},async stage => {
    await pick('OpenRouter')(stage);
    await stage.press(['.memory-recall button','Save']);
    await stage.see(['.memory-recall .settings-error','Paste the key']);
  }),
  page('a new key for the service',{},async ({press,see}) => {
    await press(['.memory-recall button','Change key']);
    await see('.memory-recall input[placeholder^="Saved"]');
  }),
  page('the key works',{},async stage => {
    await typeKey(stage);
    await stage.gone('.memory-recall input[type=password]');
    await stage.see(['.memory-recall .settings-pick','OpenRouter']);
  }),
  page('looks if the key works',{choose:never},async stage => {
    await typeKey(stage);
    await stage.see(['.memory-recall button','Checking…']);
  }),
  page('the key is wrong',{fails:'OpenRouter refused the key'},async stage => {
    await typeKey(stage);
    await stage.see(['.memory-recall .settings-error','refused the key']);
  }),
  page('the local model loads',{local:{state:'loading',received:120e6,total:278e6}},'120 of 278 MB'),
  page('the local model did not load',{local:{state:'failed',received:0,total:278e6,reason:'cannot reach example.com'}},'cannot reach example.com'),
  {name:'Settings: Circus Core is too old',world:{host:hostWith(recalls({status:404}))},async open(stage) {
    await openPage(stage,'Memory');
    await stage.see(['.memory-recall','newer Circus Core']);
  }},
  {name:'Settings: the models did not come',world:{host:hostWith(recalls({status:500}))},async open(stage) {
    await openPage(stage,'Memory');
    await stage.see(['.memory-recall .settings-error','Circus Core answered 500']);
  }},
  card('as in Settings',{},'It is on in Settings'),
  card('on only here',{isOn:false},'Only this chat: the agent gets',choose('On')),
  card('off only here',{},'Only this chat: no message',choose('Off')),
  {name:'Chat: the user begins to write',about:'The models start now, and nothing shows it.',world:{host:hostWith(recalls())},open:({type}) => type('#input','Which key does the bank want?')},
  row('records came',{records:[{number:1,name:'Retries'},{number:2,name:'Keys of the bank'}]},'From the memory'),
  row('nothing checked the records',{records:[{number:1,name:'Retries'},{number:2,name:'Keys of the bank'}],isUnchecked:true},'Possible records'),
  row('the model did not check the records',{records:[{number:1,name:'Retries'}],isUnchecked:true,reason:'TypeSafe cannot be reached',wordsOnly:'the local model took longer than 3 s'},'Possible records'),
  row('records came after the last step of the agent',{records:[{number:1,name:'Retries'},{number:2,name:'Keys of the bank'}],isLate:true},'Records came too late'),
  row('the search failed',{failed:'the search took longer than 20 s'},'No records')
]};
