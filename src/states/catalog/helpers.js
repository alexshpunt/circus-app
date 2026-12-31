// The services and the kinds of helpers that the agents use: the pages Web search and Workflow of the settings.
const {hostWith,openPage,SETTINGS,OLD,FULL} = require('catalog/settings').parts,{never,wrong} = require('catalog/speech').parts;
const press = (...places) => async stage => {for (const place of places) await stage.press(place)};
const then = (...steps) => async stage => {for (const step of steps) await step(stage)};

const FOUND = [{id:'exa',name:'Exa',about:'Finds pages by their meaning.',keyPage:'https://exa.example/keys',isReady:false,hasPictures:false},
  {id:'brave',name:'Brave Search',about:'An index of its own, with pictures.',keyPage:'https://brave.example/keys',isReady:false,hasPictures:true},
  {id:'serper',name:'Serper',about:'The results of Google, with pictures.',keyPage:'https://serper.example/keys',isReady:false,hasPictures:true}];
const services = (used, ...ready) => ({used,services:FOUND.map(one => ({...one,isReady:ready.includes(one.id)}))});
const CREDIT = {services:[{id:'exa',text:'$8.20 left.',page:'https://exa.example/billing'},{id:'brave',text:'The free plan is used up for this month.',page:'https://brave.example/billing',problem:true}]};
const search = (name, given, open) => ({name:'Web search: ' + name,world:{host:hostWith({runCommand([command,action]) {
  const answer = {show:services(null),credit:CREDIT,...given}[action];
  return command !== 'search-services' || !answer ? {error:'Circus Core is too old for this.'} : typeof answer === 'function' ? answer() : structuredClone(answer);
}})},async open(stage) {
  await openPage(stage,'Web search');
  await open?.(stage);
}});
const sees = (place, text) => ({see}) => see([place,text]);
const setUp = press('.web-search [data-edit=exa]'),save = press('.web-search form .mainbtn');
const key = ({type}) => type('.web-search form input','example-key');

const PROFILES = [{name:'review',description:'Reads a finished change with fresh eyes and looks for mistakes.',agent:'codex',model:'openai/gpt-6.3',effort:'high',fallback:{agent:'claude',model:'sonnet'}},
  {name:'research',description:'Finds facts in the web and in large code.',agent:'pi'},
  {name:'a-very-long-name-of-a-profile-for-the-shop-in-the-old-town',description:'Does everything that nobody else wants to do. '.repeat(8),agent:'claude',model:'opus',effort:'medium',instructions:'Be short.'}];
const workflow = (name, profiles, open, host) => ({name:'Workflow: ' + name,world:{host:hostWith({keptSettings:profiles ? {...SETTINGS,profiles} : OLD,...host})},async open(stage) {
  await openPage(stage,'Workflow');
  await open?.(stage);
}});
const form = '.workflow form ';

module.exports = {place:'Helpers of agents',states:[
  search('no service is set up',undefined,sees('.web-search','Your agents cannot search the web.')),
  search('one service without pictures',{show:services('exa','exa')},sees('.web-search','$8.20 left.')),
  search('two services',{show:services('brave','exa','brave')},sees('.web-search','used up')),
  search('another service finds the pictures',{show:services('exa','exa','brave')},sees('.web-search','so Brave Search finds them')),
  search('choice of the service',{show:services('brave','exa','brave')},then(sees('.web-search','used up'),press('.web-search .settings-pick'),sees('.pop,.menu,.popover','Exa'))),
  search('asks for the credit',{show:services('exa','exa'),credit:never},sees('.web-search','Asking for the credit…')),
  search('credit did not come',{show:services('exa','exa'),credit:wrong('The service does not answer.')},sees('.web-search','The service does not answer.')),
  search('services did not come',{show:wrong('Circus Core is too old for this.')},sees('.web-search .settings-error','too old')),
  search('service was not removed',{show:services('exa','exa'),forget:wrong(FULL)},then(press('.web-search [data-forget=exa]'),sees('.settings-error',FULL))),
  search('form for a key',undefined,setUp),
  search('form without the key',undefined,then(setUp,save,sees('.settings-error','Paste the key.'))),
  search('form of a service that is set up',{show:services('exa','exa')},setUp),
  search('key is checked',{connect:never},then(setUp,key,save,sees('.web-search','Checking…'))),
  search('key is wrong',{connect:wrong('The service does not accept this key.')},then(setUp,key,save,sees('.settings-error','does not accept'))),
  workflow('no profiles',[]),
  workflow('profiles',PROFILES,({see}) => see('.workflow li')),
  workflow('Circus Core is too old',undefined,sees('.workflow','has no profiles')),
  workflow('menu of a profile',PROFILES,press('.workflow [data-more="1"]')),
  workflow('profiles were not saved',PROFILES,then(press('.workflow [data-more="1"]',['.pop-row','Remove']),sees('.settings-error',FULL)),{settingsFail:FULL}),
  workflow('new profile',PROFILES,press('.workflow [data-do=add]')),
  workflow('new profile with mistakes',PROFILES,then(press('.workflow [data-do=add]'),press(form + '.mainbtn'),sees('.settings-error','Give the profile a name.'))),
  workflow('name is taken',PROFILES,then(press('.workflow [data-do=add]'),({type}) => type(form + '[name=name]','Review'),press(form + '.mainbtn'),sees('.settings-error','already a profile'))),
  workflow('change of a profile',PROFILES,press('.workflow [data-edit="0"]')),
  workflow('choice of the agent',PROFILES,press('.workflow [data-edit="0"]',form + '[data-do=agent]')),
  workflow('choice of the fallback',PROFILES,then(press('.workflow [data-edit="1"]'),async ({find,press}) => press(find(form + '[data-do=agent]')[1]))),
  workflow('choice of the model',PROFILES,press('.workflow [data-edit="1"]',form + '[data-do=model]')),
  workflow('choice of the reasoning',PROFILES,press('.workflow [data-edit="0"]',form + '[data-do=level]')),
  workflow('profile was not saved',PROFILES,then(press('.workflow [data-edit="0"]',form + '.mainbtn'),sees('.settings-error','The profile was not saved')),{settingsFail:FULL})
]};
