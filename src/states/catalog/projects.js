const {row,rested,menu,choose,act,insist,drag,LONG,busyDay} = require('sidebar'),{chat,project,newChat} = require('world');
const list = (...items) => ({list:[newChat(),chat('retry','Payment retries'),...items]});
const shop = (name, open, change = item => item) => ({name,world:() => ({list:busyDay().map(change)}),async open(stage) {
  await rested(stage,'Bathroom tiles');
  await open(stage);
}});
const fold = item => item.type === 'group' ? {...item,expanded:false} : item;
const picked = (name, action, last) => shop(name,async stage => {await choose(stage,'Website',action);await stage.see('.piece');await last?.(stage)});
const create = (name, last) => shop(name,async stage => {await stage.press(['.sidebar-head button','New project']);await stage.see('dialog[open] #new-name');await last?.(stage)});
const nested = depth => project('Level ' + depth,depth < 7 ? [nested(depth + 1)] : [chat('deep','Deepest chat','pi',{awake:false})]);

module.exports = {place:'Projects',states:[
  {name:'Empty project',world:() => list(project('Bakery',[])),open:({see}) => see(['.empty','Empty project'])},
  {name:'All in the project is hidden',world:() => list(project('Bakery',[chat('tiles','Oven','pi',{hidden:true})])),open:({see}) => see(['.empty','All in this project is hidden'])},
  {name:'Projects in projects',world:() => list(nested(1)),open:({see}) => see(row('Deepest chat'))},
  {name:'Many projects',world:() => list(...Array.from({length:40},(_, n) => project('Client ' + (n + 1),[],{expanded:false,appearance:{icon:['Folder','Briefcase','Home','Star'][n % 4],color:['','Blue','Olive','Rose'][n % 4]}}))),open:({see}) => see(row('Client 40'))},
  {name:'All colors',world:() => list(...['Slate','Violet','Blue','Teal','Olive','Amber','Coral','Rose','#13a4ff'].map(color => project(color,[chat('in' + color,'A chat','pi',{awake:false})],{appearance:{color}}))),open:({see}) => see(row('Rose'))},
  {name:'Very long name',world:() => list(project(LONG,[chat('tiles',LONG)],{appearance:{color:'Amber'}})),open:({see}) => see(row(LONG))},
  shop('Folded projects that rest',({see}) => see(row('Website')),fold),
  shop('Folded project shows its active chats',async stage => {
    await insist(stage,{budget:'needs',import:'works',search:'failed'},['.calls','needs you'],'.crew .dot.s-working','.crew .dot.s-failed');
  },fold),
  {name:'Folded project has more active chats than fit',world:() => list(project('Bakery',Array.from({length:16},(_, n) => chat('b' + n,'Order ' + (n + 1),['pi','claude','codex'][n % 3])),{expanded:false})),async open(stage) {
    await insist(stage,Object.fromEntries(Array.from({length:16},(_, n) => ['b' + n,n % 5 === 4 ? 'needs' : 'works'])),'.crew .rest');
  }},
  {name:'Folded project with only its name',world() {
    localStorage.setItem('circus.project-look','name');
    return {list:busyDay().map(fold)};
  },async open(stage) {await insist(stage,{budget:'needs'},['.row .word','Needs you'])}},
  shop('Menu of a project',stage => menu(stage,'Shop')),
  shop('Menu of a private project',stage => menu(stage,'Website'),item => item.name === 'Website' ? {...item,private:true} : item),
  {name:'Menu of a project in a private one',world:() => list(project('Family',[project('Taxes',[])],{private:true})),open:stage => menu(stage,'Taxes')},
  shop('Menu of a project with active chats',async stage => {act(stage,{landing:'works'});await stage.see('.row.s-working');await menu(stage,'Website')}),
  shop('Project became private',async stage => {await choose(stage,'Website','Private');await stage.see(['#toast','cannot read it'])}),
  shop('Project gets another name',async stage => {await choose(stage,'Website','Rename');await stage.see('.renaming input')}),
  picked('Project gets another icon','Change Icon'),
  picked('All icons for a project','Change Icon',async ({press,pause}) => {await press('.piece [aria-expanded=false]');await pause(300)}),
  picked('Search for an icon finds nothing','Change Icon',async ({press,type,pause}) => {await press('.piece [aria-expanded=false]');await type('.piece input:not([type=radio],[type=file])','zzzz');await pause(300)}),
  picked('Project gets another color','Change Color'),
  picked('Own color for a project','Change Color',async ({press,pause}) => {await press('.piece [aria-expanded=false]');await pause(300)}),
  shop('Folder of a project',async stage => {await choose(stage,'Website','Set Default Folder');await stage.see('.folder-menu.show')}),
  create('New project'),
  create('New project without a name',async ({press,see}) => {await press(['dialog button','Create']);await see(['.error','Enter a name.'])}),
  create('New project: all icons',async ({press,pause}) => {await press('dialog[open] #appearance [aria-expanded=false]');await pause(300)}),
  create('New project: choice of the folder',async ({press,see}) => {await press('dialog #folder');await see('dialog .folder-menu.show')}),
  shop('New project in a project',async stage => {await stage.press(['button','New project in Shop']);await stage.see(['dialog h2','New project in Shop'])}),
  shop('New chat in a project',async stage => {await stage.press(['button','New chat in Shop']);await stage.see(row('New chat'))}),
  shop('New tab in a project',async stage => {await stage.press(['button','New tab in Shop']);await stage.see('#docNew .view-row')}),
  shop('Question before a tab with terminals closes',async stage => {
    await stage.press(['button','New tab in Shop']);
    await stage.press(['#docNew .view-row','Terminal']);
    await stage.see(['.term-pane','ada@shop']);
    await menu(stage,'Terminal');
    await stage.press(['.sidebar-menu.show button','Close']);
    await stage.see(['.confirm','Your terminals in']);
  }),
  shop('Menu of a tab without an agent',async stage => {await stage.press(['button','New tab in Shop']);await stage.see('#docNew .view-row');await menu(stage,'New tab')}),
  shop('Question before a project closes',async stage => {await rested(stage,'Fonts','Landing page');await choose(stage,'Website','Close Project');await stage.see(['.confirm','stays in Settings → Projects'])}),
  shop('Question before a project at work closes',async stage => {act(stage,{landing:'works'});await stage.see('.row.s-working');await choose(stage,'Website','Close Project');await stage.see(['.confirm','Stop and close'])}),
  {name:'Empty project closed, with Undo',world:() => list(project('Bakery',[])),async open(stage) {await choose(stage,'Bakery','Close Project');await stage.see(['#notice','Closed Bakery'])}},
  {name:'New project: the folder has a closed project',world:() => list(project('Bakery',[],{path:'/home/ada/shop',parked:true,closed:true})),async open({press,see}) {
    await press(['.sidebar-head button','New project']);
    await press('dialog #folder');
    await press(['dialog .folder-menu button','shop']);
    await see(['.known-project','Bakery']);
  }},
  shop('Project is hidden',async stage => {await rested(stage,'Fonts','Landing page');await choose(stage,'Website','Hide');await stage.see(row('Hidden'))}),
  shop('Project is dragged into another one',stage => drag(stage,row('Website'),row('Shop')).then(() => stage.see('.inside'))),
  shop('Project cannot go into itself',stage => drag(stage,row('Shop'),row('Budget')).then(() => stage.see('nav.invalid'))),
  shop('Project is moved with the keyboard',async ({key,see}) => {await key('Space',row('Website'));await key('ArrowUp');await key('ArrowUp');await see('.source')})
]};
