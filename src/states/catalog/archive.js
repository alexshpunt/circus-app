const {row,rested,choose,act,core,busyDay} = require('sidebar'),{chat,project,newChat} = require('world');
const old = (id, name, agent, more) => chat(id,name,agent,{parked:true,awake:false,...more});
const list = (...items) => ({list:[newChat(),chat('retry','Payment retries'),...items]});
const some = () => list(project('Shop',[old('budget','Budget','claude')]),old('tiles','Bathroom tiles','codex'),old('tax','Tax return'));
const archived = (name, world, last) => ({name,world,async open(stage) {
  await stage.press(row('Archive'));
  await last?.(stage);
}});
const day = (name, open) => ({name,world:() => ({list:busyDay(),host:{answerCore:core()}}),async open(stage) {
  await rested(stage,'Budget','Tax return','Fonts','Landing page');
  await open(stage);
}});
module.exports = {place:'Archive',states:[
  {name:'Archive is folded',world:some,open:({see}) => see(row('Archive'))},
  archived('Archive is open',() => list(old('tiles','Bathroom tiles','codex'),old('tax','Tax return')),({see}) => see(row('Tax return'))),
  archived('Archived project',() => list(project('Shop',[chat('budget','Budget','claude',{parked:true,awake:false,closedWith:'project-Shop'})],{parked:true}),old('tax','Tax return')),({see}) => see(row('Shop'))),
  archived('Hundred archived chats',() => list(...Array.from({length:100},(_, n) => old('o' + n,'Order ' + (n + 1)))),({see}) => see(row('Order 100'))),
  archived('Question before one chat is deleted',() => list(old('tax','Tax return')),async ({press,see}) => {await press(['button','Delete Tax return']);await see(['.confirm','Delete'])}),
  archived('Question before the archive is emptied',() => list(project('Shop',[chat('budget','Budget','claude',{parked:true,awake:false,closedWith:'project-Shop'})],{parked:true}),old('tax','Tax return')),async ({press,see}) => {await press(['button','Empty the archive']);await see(['.confirm','1 project'])}),
  archived('Archive was emptied',() => list(old('tax','Tax return')),async ({press,gone}) => {await press(['button','Empty the archive']);await press(['.confirm button','Delete']);await gone(row('Archive'))}),
  day('Chat went to the archive',async stage => {await choose(stage,'Budget','Archive');await stage.see(row('Archive'))}),
  day('Project went to the archive, with Undo',async stage => {await choose(stage,'Website','Archive');await stage.see(['#notice','Archived Website'])}),
  day('Chat at work was stopped and archived',async stage => {act(stage,{budget:'works'});await stage.see('.row.s-working');await choose(stage,'Budget','Archive');await stage.press(['.confirm button','Stop and archive']);await stage.see(row('Archive'))}),
  {name:'Circus without an archive',world() {localStorage.setItem('circus.no-archive','true');return {list:busyDay()}},async open(stage) {
    await rested(stage,'Budget');
    await stage.press(['button','Delete Budget']);
    await stage.see(['.confirm','Delete']);
  }}
]};
