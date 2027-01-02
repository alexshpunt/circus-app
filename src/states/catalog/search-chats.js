const {row,core,LONG,busyDay} = require('sidebar'),{chat,project,newChat,minutesAgo} = require('world');
const FIELD = '.finder input',NEVER = new Promise(() => {});
const HITS = {
  retry:[['user','How can we avoid charging twice when a cake is paid?'],['agent','Store the result of the cake payment against the order ID.'],['agent','The cake order has one ID.'],['user','And a cake that was sent back?'],['agent','Then the cake order gets a refund.']],
  search:[['agent','The search now finds a cake by its taste.']],
  tiles:[['user','The pattern must look like a cake.']]
};
const STORED = ['Cake prices for the winter','Photos of each cake','Cake box sizes','Why the cake page is slow','Cake of the month','Translate the cake names'];
const stored = names => ({method,agent}) => method === 'session/list' ? {result:{sessions:agent !== 'pi' ? [] : names.map((title, n) => ({sessionId:'s' + n,title,cwd:'/home/ada/' + (n % 2 ? 'website' : 'shop'),updatedAt:minutesAgo(1500 * (n + 1))}))}} : undefined;
const none = stored([]);
const hits = (more, answerAgent = none) => ({answerCore:core({hits:HITS,...more}),answerAgent});
/** A state with these words in the field. */
const found = (name, words, host, last, more) => ({name,world:() => ({list:busyDay(),host:{answerAgent:none,...host},...more?.()}),async open(stage) {
  await stage.see('#chat .turn');
  await stage.type(FIELD,words);
  await last(stage);
}});
// The user started a terminal in the chat Price import.
const ownTerminal = () => ({answerCore:core({started:{t9:'shell'}}),told:{shells:[{id:'shell',chat:'import',number:1,started_at:minutesAgo(30),ended_at:null,exit_code:null}]}});
const withTerminal = () => ({list:[newChat(),project('Shop',[chat('retry','Payment retries'),chat('import','Price import','pi',{saved:{terminals:{chat:'import',machines:['']}}})])]});
const see = (...place) => stage => stage.see(place.length > 1 ? place : place[0]);
const options = ({press}) => press('.find-options');

module.exports = {place:'Search of chats',states:[
  {name:'Field has the focus',world:() => ({list:busyDay()}),open:({key}) => key('Control+Shift+f')},
  found('Found in names and messages','cake',hits(),see('#found .hits')),
  found('Found only in names','budget',{answerCore:core()},see('#found .row.topic','Budget')),
  found('All places in a chat','cake',hits(),async ({press,gone}) => {await press(['#found button.rest','3 more in this chat']);await gone('#found button.rest')}),
  found('The other places did not come','cake',hits({more:({op,search}) => op === 'search' && search.limit > 100 ? {error:'The index is busy'} : undefined}),async ({press,see}) => {
    await press(['#found button.rest','3 more in this chat']);
    await see(['#toast','The index is busy']);
  }),
  found('Found chat is open at the place','retry',{answerCore:core({hits:{retry:[['agent','Use the same order ID on every retry. Store the result']]}})},async ({press,pause}) => {await press('#found .hits button');await pause(500)}),
  found('Next result has the focus','cake',hits(),async ({see,key}) => {await see('#found .hits');await key('ArrowDown',FIELD);await key('ArrowDown')}),
  found('Search runs','cake',{answerCore:core({more:({op}) => op === 'search' ? NEVER : undefined})},see('#found .asking')),
  found('Search failed','cake',{answerCore:core({more:({op}) => op === 'search' ? {error:'The index is damaged'} : undefined})},see('#found .empty','was not searched')),
  found('Nothing found','zebra',{answerCore:core()},see('#found .empty','Nothing found')),
  found('Nothing found, and not all was searched','zebra',{answerCore:core()},async stage => {
    await options(stage);
    await stage.press('.find-settings [data-part=archive]');
    await stage.key('Escape','.find-settings [data-part=archive]');
    await stage.see(['#found .again','Search everywhere']);
  }),
  {name:'Choice of what to search',world:() => ({list:busyDay()}),open:options},
  {name:'Other choice of what to search',world:() => ({list:busyDay()}),async open(stage) {
    await options(stage);
    await stage.press('.find-settings [data-part=messages]');
    await stage.press('.find-settings [data-part=sessions]');
    await stage.see('.find-note [data-reset]');
  }},
  {name:'Search looks everywhere',world:() => ({list:busyDay()}),async open(stage) {
    await options(stage);
    await stage.press('.find-settings [data-part=steps]');
    await stage.see(['.find-note','Everything']);
    await stage.key('Escape','.find-settings [data-part=steps]');
  }},
  found('Found in steps, files and words of Circus','npm',{answerCore:core({hits:{retry:[['step','bash npm test'],['circus','The terminal npm start ended']],import:[['step','edit package.json: npm run import']]}})},see('#found .hits')),
  found('Sessions of the agents on the disk','cake',hits({},stored(STORED.slice(0,3))),see('#found .name','Agent sessions')),
  found('More sessions than fit','cake',hits({},stored(STORED)),see('#found button.rest','more sessions')),
  found('All sessions of the agents','cake',hits({},stored(STORED)),async ({press,see}) => {await press(['#found button.rest','more sessions']);await see(['#found .name','Translate the cake names'])}),
  found('Session without a name in a folder','ada/shop',{answerCore:core(),answerAgent:stored(['','',''])},see('#found .name','Untitled session')),
  found('Agents are asked for their sessions','cake',{answerCore:core({hits:HITS}),answerAgent:undefined,silent:{'session/list':true}},see('#found .empty','Asking')),
  found('Agent did not tell its sessions','cake',hits({},({method,agent}) => method !== 'session/list' ? undefined : agent === 'codex' ? {error:'Codex is not signed in'} : {result:{sessions:[]}}),see('#found .empty','did not answer')),
  found('Archived, closed and deleted chats','cake',{answerCore:core({closed:[{agent:'pi',session:'closed1',title:'Cake photos',folder:'/home/ada/shop',owner:null,time:minutesAgo(3000)}]})},see('#found .word','Archive'),
    () => ({list:[newChat(),project('Shop',[chat('retry','Payment retries'),chat('budget','Cake budget','claude',{parked:true,awake:false})]),chat('tiles','Cake tiles','codex',{parked:true,awake:false})]})),
  found('Address of a chat','t7',{answerCore:core({terminals:{t7:'import'}})},see('#found .word','t7')),
  found('Address of a terminal in the side panel','t9',ownTerminal(),see('#found .word','t9'),withTerminal),
  found('Terminal with this address is gone','t9',ownTerminal(),async ({see,press,pause,host}) => {
    await see('#found .word','t9');
    host.told.shells = [];
    host.playApp({op:'join'});
    // The sidebar draws its rows again without the terminal.
    await pause(400);
    await press('#found .primary');
    await see(['#toast','not in the chat any more']);
  },withTerminal),
  found('Address that nobody has','t99',{answerCore:core()},see('#found .empty','Nothing found')),
  found('Very long names and quotes','the',{answerCore:core({hits:{retry:[['agent',LONG.repeat(2)],['user','the'.repeat(80)]]}}),answerAgent:stored([LONG + ' the'])},see('#found .hits'),
    () => ({list:[newChat(),project(LONG,[chat('retry',LONG)])]})),
  found('Hundred found chats','order',{answerCore:core()},see('#found .name','Order 100'),
    () => ({list:[newChat(),chat('retry','Payment retries'),...Array.from({length:100},(_, n) => chat('c' + n,'Order ' + (n + 1),['pi','claude','codex'][n % 3],{awake:false}))]})),
  {name:'Search in a narrow window',width:700,world:() => ({list:busyDay(),host:hits()}),async open({key,type,see}) {await see('#chat .turn');await key('Control+Shift+f');await type(FIELD,'cake');await see('#found .hits')}}
]};
