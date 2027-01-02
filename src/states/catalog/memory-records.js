// The records of the memory that come with each message: the choice in Settings, the choice of one chat, and the row in the answer.
const {SETTINGS,hostWith,openPage,FULL} = require('catalog/settings').parts,{never} = require('catalog/speech').parts;
const {minutesAgo} = require('world');

const OWN = {id:'own:1',name:'Judge of the team',by:'judge.example.com',isReady:true,own:{name:'Judge of the team',about:'Knows our words',address:'https://judge.example.com/v1',protocol:'openai',model:'judge-1',hasKey:true}};
const MODELS = [{id:'local',name:'This computer',by:'no decision model',isReady:true},{id:'typesafe',name:'Jev',by:'TypeSafe',isReady:true,keyPage:'https://example.com/keys'},{id:'openrouter',name:'Jev',by:'OpenRouter',isReady:false,keyPage:'https://example.com/router'},
  OWN,{id:'pi:openai/judge',name:'Judge',by:'Pi, OpenAI',isReady:true},
  {id:'extension:topics',name:'By topic',by:'the extension topics',isReady:true,extension:{name:'topics',about:'The newest records of the best catalog',uses:['wishes']}}];
const LOCAL = {state:'ready',received:278,total:278};
const answer = (body, status = 200) => ({status,body});
const RULES = {most:5,strictness:'normal',wishes:'',catalogs_off:[],kinds_off:[]};
const CATALOGS = [{id:'writing',project:'global',name:'Writing',description:'How each text sounds'},{id:'bank',project:'elsewhere',name:'The bank',description:'What its service answers'}];
const FOUND = {records:[{number:1,name:'Retries',summary:'Every retry of a payment uses the same order ID',score:0.94},{number:2,name:'Keys of the bank',summary:'The bank wants a new key each month',score:0.71}],
  isUnchecked:false,reason:null,wordsOnly:null,steps:{meaning:62,search:9,decision:840}};
/** rules: how they are picked, or null for an older Circus Core. catalogs: of the memory. tries: the answer to Try it. keeps: the answer to a change of the rules. chosen: the model. isOn: the switch. local: how far the local model is. fails: why a model or a key is refused. */
const recalls = ({chosen = 'typesafe',isOn = true,local = LOCAL,fails,refused,bad,choose,status = 200,rules = RULES,catalogs = CATALOGS,steps = [],tries = () => answer(FOUND),keeps,...more} = {}) => {
  let model = chosen;
  const now = {rules},projects = {};
  return {keptSettings:{...SETTINGS,memory_model:chosen ?? 'nobody',memory_recall:isOn},...more,answerList({method,path,body}) {
    if (path === '/memory/models') return status === 200 ? answer({models:MODELS,chosen:model,local,...rules && {...now,projects}}) : answer(null,status);
    if (path === '/memory' && rules) return typeof catalogs === 'function' ? catalogs() : answer({records:[],catalogs});
    if (path.startsWith('/memory/steps')) return answer(steps);
    if (path === '/memory/trial') return tries();
    if (path === '/memory/rules' || path === '/memory/own') {
      if (keeps) return keeps();
      if (path === '/memory/rules') (projects[body.project] ?? now).rules = body.rules;
      else if (body.isOwn) projects[body.project] = {chosen:model,rules:now.rules};
      else delete projects[body.project];
      return answer(null);
    }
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
    await stage.see('.memory-recall [data-picker] .settings-pick');
    await open(stage);
  }};
};
const pick = name => async ({press}) => {
  await press('.memory-recall [data-picker] .settings-pick');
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
const forShop = async ({press,see}) => {
  await press('.recall-scope .settings-pick');
  await press(['.pop-row','Shop']);
  await see(['.recall-scope','Own choice for Shop']);
};
const ownShop = async stage => {
  await forShop(stage);
  await stage.press('.recall-scope input');
};
const tryIt = async ({type,press}) => {
  await type('.recall-trial textarea','Which key does the bank want?');
  await press('.recall-trial .mainbtn');
};
/** What the search finds for a message. */
const trial = (name, found, text, host) => page('try: ' + name,{tries:() => answer({...FOUND,...found}),...host},async stage => {
  await tryIt(stage);
  await stage.see(['.recall-found',text]);
});
/** The memory behind the records that a try found. more: other answers of Circus Core. */
const BY = {agent:'pi',session:'retry'};
const KEPT = {id:'r1',number:1,version:1,from:BY,added:minutesAgo(900),project:'elsewhere',catalog:'bank',name:'Retries',kind:'lesson',summary:FOUND.records[0].summary,text:'A new ID charged a customer twice.\n\n**Reason:** the bank knows an order only by its ID.',is_deleted:false,date:'2026-12-29'};
const KEYS = {...KEPT,id:'r2',number:2,version:2,name:'Keys of the bank',kind:'fact',summary:FOUND.records[1].summary,text:'See [[m1]].'};
const openTried = (name, memory, open) => page('try: ' + name,{catalogs:() => memory.all ?? answer({catalogs:CATALOGS,records:[KEPT,KEYS]}),
  steps:memory.steps ?? [KEYS,KEPT].map(now => ({number:now.number,version:now.version,time:now.added,what:'added',by:BY,now,before:null}))},async stage => {
  await tryIt(stage);
  await stage.press(['.recall-found button','Retries']);
  await open(stage);
});
/** The card under the three dots of the chat. own: the choice of this chat. */
const card = (name, host, text, open) => ({name:'Chat: ' + name,world:{host:hostWith(recalls(host))},async open(stage) {
  await stage.press(['button','Settings of this chat']);
  await stage.see(['.chat-options','Records with each message']);
  await open?.(stage);
  await stage.see(['.recall-note',text]);
}});
const choose = name => ({press}) => press(['.chat-recall button',name]);
const row = (name, data, text) => ({name:'Answer: ' + name,world:{host:{keptEntries:{retry:[{id:'e0',timestamp:minutesAgo(20),customType:'memory_recall',data}]}}},async open({press,see}) {
  await press(['#chat .change-row summary',text]);
  await see('#chat .change-row .notice-text');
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
    await press('.memory-recall [data-picker] .settings-pick');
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
  page('an extension picks',{chosen:'extension:topics'},'go to the extension topics'),
  page('the extension is gone',{chosen:'extension:wiki'},'This extension is off, gone or broken'),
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
  page('a new model picks badly',{bad:'The model picked mostly wrong records in a test'},async stage => {
    await addModel(stage);
    await stage.see(['.model-form .settings-error','mostly wrong']);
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
    await stage.see(['.memory-recall [data-picker] .settings-pick','OpenRouter']);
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
  page('Circus Core does not know how the records are picked',{rules:null},'go to TypeSafe'),
  page('how many records at most',{},async ({press,see}) => {
    await press('.recall-rules [data-row=most] .settings-pick');
    await see(['.pop-row','20']);
  }),
  page('how sure the model must be',{},async ({press,see}) => {
    await press('.recall-rules [data-row=strictness] .settings-pick');
    await see(['.pop-row','Also unsure ones']);
  }),
  page('the catalogs that give records',{rules:{...RULES,catalogs_off:['bank']}},async stage => {
    await stage.press('.recall-rules [data-row=catalogs] .recall-open');
    await stage.see(['.recall-choices label','The bank']);
  }),
  page('no catalogs yet',{catalogs:[]},async stage => {
    await stage.press('.recall-rules [data-row=catalogs] .recall-open');
    await stage.see(['.recall-choices','no catalogs yet']);
  }),
  page('the catalogs are loading',{catalogs:never,rules:{...RULES,catalogs_off:['bank']}},async stage => {
    await stage.press('.recall-rules [data-row=catalogs] .recall-open');
    await stage.see(['.recall-choices','are loading']);
  }),
  page('the catalogs did not come',{catalogs:() => answer({error:FULL},500)},async stage => {
    await stage.press('.recall-rules [data-row=catalogs] .recall-open');
    await stage.see(['.recall-choices','did not come: ' + FULL]);
  }),
  page('the kinds that come',{rules:{...RULES,kinds_off:['episode']}},async stage => {
    await stage.press('.recall-rules [data-row=kinds] .recall-open');
    await stage.see(['.recall-rules [data-row=kinds] .recall-open','5 of 6']);
  }),
  page('the user tells what helps',{},async ({type,see}) => {
    await type('.recall-rules textarea','Leave out lessons.');
    await see('.recall-rules .mainbtn:not(:disabled)');
  }),
  page('the rules were not saved',{keeps:() => answer({error:FULL},500)},async ({type,press,see}) => {
    await type('.recall-rules textarea','Leave out lessons.');
    await press('.recall-rules .mainbtn');
    await see(['.recall-rules .settings-error','Not saved: ' + FULL]);
  }),
  page('a project as all others',{},async stage => {
    await forShop(stage);
    await stage.see(['.recall-scope','as in all projects']);
  }),
  page('a project with its own choice',{},async stage => {
    await ownShop(stage);
    await stage.see(['.recall-scope','Changes for all projects do not reach it']);
  }),
  page('the own choice was not saved',{keeps:() => answer({error:FULL},500)},async stage => {
    await ownShop(stage);
    await stage.see(['.memory-recall>.settings-error','Not saved: ' + FULL]);
  }),
  page('try: a message is missing',{},async ({press,see}) => {
    await press('.recall-trial .mainbtn');
    await see(['.recall-trial .settings-error','Write a message']);
  }),
  page('try: the search runs',{tries:never},async stage => {
    await tryIt(stage);
    await stage.see(['.recall-trial .mainbtn','Searching…']);
  }),
  page('try: the search failed',{tries:() => answer({error:'The host ends'},500)},async stage => {
    await tryIt(stage);
    await stage.see(['.recall-trial .settings-error','The search failed: The host ends']);
  }),
  trial('the records',{},'94% sure'),
  trial('no record helps',{records:[]},'no records with this message'),
  trial('nothing checked the records',{isUnchecked:true,records:FOUND.records.map(record => ({...record,score:null})),steps:{meaning:62,search:9,nearest:4}},'some may not fit',{chosen:'local'}),
  trial('the model did not answer',{isUnchecked:true,records:FOUND.records.map(record => ({...record,score:null})),reason:'TypeSafe cannot be reached',wordsOnly:'the local model took longer than 3 s',steps:{search:9,nearest:4}},'did not check them: TypeSafe'),
  trial('the extension failed',{isUnchecked:true,records:FOUND.records.map(record => ({...record,score:null})),reason:'the extension topics failed: no wiki',steps:{search:9,extension:20,nearest:4}},'The extension did not check them',{chosen:'extension:topics'}),
  trial('an extension gives no scores',{records:FOUND.records.map(record => ({...record,score:null})),steps:{search:9,extension:20}},'2 records',{chosen:'extension:topics'}),
  trial('nothing found, and the model did not answer',{isUnchecked:true,records:[],reason:'TypeSafe cannot be reached'},'did not answer: TypeSafe'),
  openTried('a record',{},({see}) => see(['.settings-memory .memory-page','A new ID charged'])),
  openTried('the catalog of a record',{},async ({press,see}) => {
    await press(['.settings-memory .memory-crumbs button','The bank']);
    await see(['.settings-memory .memory-row','Keys of the bank']);
  }),
  openTried('back from a record',{},async ({press,see}) => {
    await press(['.settings-memory .memory-crumbs button','The bank']);
    await press(['.breadcrumbs button','Memory']);
    await see(['.recall-found','94% sure']);
  }),
  openTried('the record is gone',{all:answer({catalogs:CATALOGS,records:[]}),steps:[]},({see}) => see(['.settings-memory .memory-page','not there any more'])),
  openTried('the memory is loading',{all:never()},({see}) => see(['.settings-memory .memory-page','Reading the memory'])),
  openTried('the memory did not come',{all:answer({error:FULL},500)},({see}) => see(['.settings-memory .memory-page','did not come: ' + FULL])),
  page('try: the settings changed after it',{},async stage => {
    await tryIt(stage);
    await stage.see(['.recall-found','94% sure']);
    await stage.press('.recall-rules [data-row=most] .settings-pick');
    await stage.press(['.pop-row','10']);
    await stage.see(['.recall-found','before your last change']);
  }),
  page('try: nobody picks records in the chosen project',{},async stage => {
    await ownShop(stage);
    await stage.see(['.memory-recall','go to TypeSafe']);
    await pick('Nobody')(stage);
    await stage.see(['.recall-trial','Nobody picks records for this chat']);
  }),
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
  row('the extension did not pick the records',{records:[{number:1,name:'Retries'}],isUnchecked:true,reason:'the extension topics failed: no wiki',steps:{extension:20}},'Possible records'),
  row('records came after the last step of the agent',{records:[{number:1,name:'Retries'},{number:2,name:'Keys of the bank'}],isLate:true},'Records came too late'),
  row('the search failed',{failed:'the search took longer than 20 s'},'No records')
]};
