const {row,rested,menu,choose,act,insist,core,LONG,said} = require('sidebar'),{chat,project,newChat,minutesAgo} = require('world');
const TASKS = [['h1','Read the bank API'],['h2','Write the tests','claude'],['h3','Review the change','codex'],['h4','Check the refunds'],['h5','Measure the speed','claude'],['h6','Update the guide'],['h7','Look for other retries','codex'],['h8','Try it with a slow bank']];
const helpers = (count, more) => TASKS.slice(0,count).map(([id,name,agent]) => chat(id,name,agent,more));
const team = (children, more) => ({list:[newChat(),project('Shop',[chat('retry','Payment retries','pi',{children,...more}),chat('budget','Budget','claude')],{appearance:{icon:'Planet',color:'Violet'}})]});
const fork = () => chat('f1','Fork: Payment retries','pi',{source:'retry'});
const folded = {expanded:false};
const stack = world => () => {
  localStorage.setItem('circus.helper-look','stack');
  return world();
};
const shown = name => ({see}) => see(row(name));
/** The helpers do this. Their agents must be there first. */
const doing = (name, world, states, last) => ({name,world,open:stage => insist(stage,states,last)});
const told = more => ({helpers:[{...said('h1'),folder:'/home/ada/shop',title:'Read the bank API',owner:said('retry'),with_user:false,...more}],closed:[],done:[]});
const open = (name, host, last) => ({name,world:() => ({...team(helpers(1)),selected:'h1',host}),async open(stage) {
  await stage.see(['#chatOrigin button','Payment retries']);
  await last?.(stage);
}});
// The user started these terminals in the chat Payment retries, and they still run.
const withTerminals = (numbers, children = [], more) => ({...team(children,{saved:{terminals:{chat:'retry',machines:['']}},...more}),
  host:{told:{shells:numbers.map(number => ({id:'shell' + number,chat:'retry',number,started_at:minutesAgo(30),ended_at:null,exit_code:null}))}}});

module.exports = {place:'Chats of helpers',states:[
  {name:'One helper',world:() => team(helpers(1)),open:shown('Read the bank API')},
  {name:'Many helpers',world:() => team(helpers(8)),open:shown('Try it with a slow bank')},
  {name:'Helpers of helpers',world:() => team([chat('h1','Read the bank API','pi',{children:[chat('h2','Read the errors','claude',{children:[chat('h3','Count the errors','codex')]})]})]),open:shown('Count the errors')},
  {name:'One folded helper',world:() => team(helpers(1),folded),open:({see}) => see('.crew .dot')},
  {name:'Folded helpers',world:() => team(helpers(4),folded),open:({see}) => see('.crew .dot')},
  {name:'More folded helpers than fit',world:() => team([...helpers(8),...helpers(8).map(one => ({...one,id:one.id + 'b',session:one.id + 'b'}))],folded),open:({see}) => see('.crew .rest')},
  {name:'Folded helpers asleep',world:() => team(helpers(4,{awake:false}),folded),open:({see}) => see('.crew .dot.asleep')},
  doing('Folded helpers work',() => team(helpers(4),folded),{h1:'works',h3:'works'},'.crew .dot.s-working'),
  doing('Folded helper needs you',() => team(helpers(4),folded),{h1:'works',h2:'needs'},['.crew .calls','1 needs you']),
  doing('Several folded helpers need you',() => team(helpers(4),folded),{h1:'needs',h2:'needs',h3:'works'},['.crew .calls','2 need you']),
  doing('Folded helper failed',() => team(helpers(4),folded),{h2:'failed',h1:'works'},['.crew .calls','1 failed']),
  doing('Helpers of each condition',() => team(helpers(4)),{h1:'works',h2:'needs',h3:'failed'},['.row .word','Failed']),
  {name:'Helpers as a stack',world:stack(() => team(helpers(4),folded)),open:({see}) => see('.stacked .edge')},
  {name:'One helper as a stack',world:stack(() => team(helpers(1),folded)),open:({see}) => see('.stacked .edge')},
  doing('Helper in a stack needs you',stack(() => team(helpers(4),folded)),{h1:'works',h2:'needs'},['.stacked .word','needs you']),
  {name:'Fork inside its source',world:() => team([...helpers(1),fork()]),open:shown('Fork: Payment retries')},
  {name:'Fork in a folded chat',world:() => team([...helpers(1),fork()],folded),open:({see}) => see(['.fold','1 helper and 1 fork of Payment retries'])},
  {name:'Question before a chat with a fork is deleted',world:() => team([fork()]),async open(stage) {await rested(stage,'Payment retries','Fork: Payment retries');await choose(stage,'Payment retries','Delete');await stage.see(['.confirm','with 1 fork'])}},
  {name:'Terminal of the user in a folded chat',world:() => withTerminals([1],[],folded),open:({see}) => see('.crew .dot')},
  {name:'Folded helpers and terminals of the user',world:() => withTerminals([1,2],helpers(2),folded),open:({see}) => see(['.fold','2 helpers and 2 terminals of Payment retries'])},
  {name:'Helpers and terminals of the user',world:() => withTerminals([1,2],helpers(2)),open:shown('Terminal 2')},
  {name:'Helpers and terminals of the user as a stack',world:stack(() => withTerminals([1,2],helpers(2),folded)),open:({see}) => see('.stacked .edge')},
  {name:'Terminal of the user opens from the sidebar',world:() => withTerminals([1]),async open({press,see,host}) {host.outputs.shell1 = 'ada@shop:~$ ';await press(row('Terminal'));await see(['.term-pane','ada@shop'])}},
  {name:'Terminal of the user did not end',world:() => withTerminals([1]),async open({press,see,hover}) {
    window.endFails = 'The core does not answer';
    await hover(row('Terminal'));
    await press('[data-action=end]');
    await see(['#toast','Terminal did not end']);
  }},
  {name:'Card of a folded helper',world:() => team(helpers(4),folded),async open({see,hover}) {await see('.crew .dot');await hover(['.crew .dot','Write the tests']);await see('.agent-tip')}},
  {name:'Very long names of helpers',world:() => team([chat('h1',LONG),chat('h2',LONG,'claude',{children:[chat('h3',LONG,'codex')]})]),open:({see}) => see('.owner')},
  {name:'Agent started a helper',world:() => ({...team([]),host:{told:told()}}),open:({see}) => see(['.fold','1 helper of Payment retries'])},
  {name:'Helper with the start of its task as its name',about:'The host cuts the name, also inside the tag of the message.',world:() => ({...team([]),host:{told:told({title:'<circus from="t3 lead">Read the bank API</circ'})}}),async open({press,see}) {await press(['.fold','1 helper of Payment retries']);await see(row('Read the bank API'))}},
  {name:'Agent started a helper without a name',world:() => ({...team([]),host:{told:told({title:null})}}),async open({press,see}) {await press(['.fold','1 helper of Payment retries']);await see(row('New helper'))}},
  open('Helper is open'),
  {name:'Helper of a helper is open',about:'Its way leads over both owners.',world:() => ({...team([chat('h1','Read the bank API','pi',{children:[chat('h2','Read the errors','claude')]})]),selected:'h2'}),open:({see}) => see(['#chatOrigin button','Read the bank API'])},
  {name:'Way to a helper has no room',about:'The names without room are in a menu.',width:560,world:() => ({...team([chat('h1',LONG,'pi',{children:[chat('h2',LONG,'claude',{children:[chat('h3',LONG)]})]})]),selected:'h3'}),async open({press,see}) {
    await press(['#chatOrigin button','…']);
    await see('.pop.show');
  }},
  open('User talks with the helper',{told:told({with_user:true})},({see}) => see('#giveBack')),
  open('Helper did not go back',{told:told({with_user:true}),answerCore:({op}) => op === 'give_back' ? {error:'The owner is gone'} : undefined},async ({press,see}) => {await press('#giveBack');await see(['#toast','did not get the helper'])}),
  {name:'Menu of a helper',world:() => team(helpers(2)),open:stage => menu(stage,'Read the bank API')},
  {name:'Menu of a chat with helpers',world:() => team(helpers(2)),open:stage => menu(stage,'Payment retries')},
  {name:'Question before a chat with helpers is deleted',world:() => team(helpers(2)),async open(stage) {await rested(stage,'Payment retries','Read the bank API','Write the tests');await choose(stage,'Payment retries','Delete');await stage.see('.confirm')}},
  {name:'Question before a chat with helpers at work goes to the archive',world:() => team(helpers(2)),async open(stage) {
    await rested(stage,'Payment retries','Read the bank API','Write the tests');
    act(stage,{h1:'works'});
    await stage.see('.row.s-working');
    await choose(stage,'Payment retries','Archive');
    await stage.see('.confirm');
  }},
  {name:'Chat with helpers went to the archive, with Undo',world:() => ({...team(helpers(2)),host:{answerCore:core()}}),async open(stage) {
    await rested(stage,'Payment retries','Read the bank API','Write the tests');
    await choose(stage,'Payment retries','Archive');
    await stage.see(['#notice','Undo']);
  }},
  {name:'Helper outlives its chat',world:() => ({selected:'budget',...team([chat('h1','Read the bank API')],{parked:true,awake:false})}),open:shown('Read the bank API')}
]};
