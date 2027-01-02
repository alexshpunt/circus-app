// The list of the tasks with its filters and groups, what the copy in Linear tells, and the places without a task.
const {openView} = require('side-panel');
const {chat,project,newChat,minutesAgo} = require('world');
const HERE = {name:'Payment retries',agent:'pi',session:'retry'};
const task = (number, title, status, priority, facts = {}) => ({id:number,number,title,status,priority,project:'Shop',project_id:'project-Shop',shared_in:null,chat:null,changed:minutesAgo(50),steps:[0,0],waits_for:[],labels:[],...facts});
const TASKS = [task('SHOP-4','A retry never charges a card twice','working','urgent',{chat:HERE,milestone:'Checkout 2',labels:['payments','bug']}),
  task('SHOP-8','The voucher counts for one order only','working','high',{chat:{name:'Budget',agent:'claude',session:'budget'},milestone:'Checkout 2',labels:['payments']}),
  task('SHOP-9','Print the labels of the boxes','working','low',{chat:{name:'Labels',agent:'codex',session:'elsewhere'}}),
  task('SHOP-5','Turn the retries on again','next','high',{milestone:'Checkout 2'}),task('SHOP-7','Search orders by the last four digits','backlog','low',{labels:['search']}),
  task('SHOP-2','Checkout works with the keyboard','done','high',{changed:minutesAgo(3000)})];
const full = (brief, facts) => ({...brief,description:'The next try must return the first result.',state:'',findings:'',deviations:'',verification:'',version:1,todo:[],blocks:[],blocked_by:[],related:[],log:[],is_yours:false,...facts});
const answers = (tasks, facts, statistics) => ({taskAnswer:{steps:[],status:200,statistics,tasks:tasks.map(one => ({...one,...facts}))},fullTasks:Object.fromEntries(tasks.map(one => [one.number,full(one,facts)]))});

const openAll = async stage => {
  await openView(stage,'Tasks');
  await stage.press('.tasks-view [data-key=view-all]');
};
const all = (name, last, {facts,tasks = TASKS,statistics,...more} = {}) => ({name:'All tasks: ' + name,world:{host:answers(tasks,facts,statistics)},...more,async open(stage) {
  await openAll(stage);
  await last?.(stage);
}});
const filters = async (stage, ...names) => {
  await stage.press(['.tasks-view button','Choose filters']);
  for (const name of names) await stage.press(['.tasks-view .find-settings :is(button,label)',name]);
  // The open filters cover the list.
  if (names.length) await stage.press(['.tasks-view button','Choose filters']);
};
const groupBy = name => async stage => {
  await stage.press('.tasks-view [data-group]');
  await stage.press(['.pop-row,[role=menuitem],[role=menuitemradio]',name]);
};
const openTask = number => async ({press,see}) => {
  await press(`.tasks-view [data-key="open-${number}"]`);
  await see('.tasks-view .task-title');
};
const menuOf = number => async stage => {
  await stage.pressRight(`.tasks-view [data-key="row-${number}"]`);
  await stage.see(['[role=menuitem],.pop-row','Copy number and title']);
};

// What the tasks took. An epic has nothing of its own, one task was only recorded, and one agent tells no cost.
const MINUTE = 60000;
const used = (agent, model, cost, facts) => ({agent,model,is_helper:false,input:2400000,cached:2210000,output:31000,cost,on_subscription:true,...facts});
const spent = (number, minutes, usage, ended = minutesAgo(200)) => ({number,started:new Date(Date.parse(ended ?? minutesAgo(0)) - minutes * MINUTE).toISOString(),ended,clock_ms:minutes * MINUTE,worked_ms:minutes * MINUTE / 2,usage});
const EPIC = {parent:{number:'SHOP-20',title:'Payments that fail',status:'done'}};
const FINISHED = [TASKS[0],task('SHOP-20','Payments that fail','done','high',{parts:[2,2]}),task('SHOP-21','Keep the cart after a failed payment','done','high',{...EPIC,milestone:'Checkout 2',labels:['payments','bug']}),
  task('SHOP-22','Tell why a card was refused','done','medium',{...EPIC,labels:['payments']}),task('SHOP-23','Rename the button of the cart','done','low'),task('SHOP-2','Checkout works with the keyboard','done','high')];
const SPENT = [spent('SHOP-4',18,[used('pi','claude-opus-5-6',.84)],null),spent('SHOP-21',95,[used('pi','claude-opus-5-6',6.2),used('codex','gpt-5.5-codex',1.1,{is_helper:true})]),
  spent('SHOP-22',40,[used('claude','claude-sonnet-5',2.05,{on_subscription:false})]),spent('SHOP-23',.4,[used('pi','claude-opus-5-6',.05)]),spent('SHOP-2',61,[used('kimi','',null,{input:null,cached:null,output:null,on_subscription:null})])];
const statistics = (name, last, {tasks = FINISHED,spent:values = SPENT} = {}) => ({name:'Statistics: ' + name,world:{host:answers(tasks,{},values)},async open(stage) {
  await openView(stage,'Tasks');
  await stage.press('.tasks-view [data-key=view-statistics]');
  await last?.(stage);
}});
const CHOOSE = '.tasks-view .tasks-filter:not([hidden]) ';
const choose = (button, name) => async stage => {
  await stage.press(CHOOSE + button);
  if (name) await stage.press(['.pop-row,[role=menuitem],[role=menuitemradio]',name]);
};
const only = name => async stage => {
  await stage.press(CHOOSE + '.find-options');
  if (name) await stage.press([CHOOSE + '.find-settings label',name]);
};
const LINK = 'https://linear.app/shop/issue/SHO-9';

// The page Linear of the settings: it is there only when a project has a copy.
const copyOf = (name, waits, more) => ({project:name,project_id:'project-' + name,linear:'Shop',copies:true,waits,refused:[],rounds:{minutes:60,ended:minutesAgo(12),fault:null},...more});
const linear = (name, copies, last, refuses) => ({name:'Settings of Linear: ' + name,world:{host:{answerList:({method,path}) => {
  if (path !== '/tasks/copy') return;
  if (method === 'GET') return {status:200,body:{copies}};
  return refuses === 'never' ? new Promise(() => {}) : refuses ? {status:500,body:{error:refuses}} : {status:200,body:{copies}};
}}},async open(stage) {
  await stage.see('#composer .ProseMirror,#input');
  await stage.pause(300);
  await stage.key('Control+,');
  await stage.press(['#sections button','Linear']);
  await stage.see('.settings-linear .linear-state .settings-row');
  await last?.(stage);
}});
const sendNow = ({press}) => press('.settings-linear [data-do=send]');

module.exports = {place:'List of the tasks',states:[
  all('of several chats'),
  all('filters are open',stage => filters(stage)),
  all('one filter',stage => filters(stage,'High')),
  all('several filters',stage => filters(stage,'High','In progress','Checkout 2')),
  all('search',({type}) => type('.tasks-view .tasks-filter input','retry')),
  all('filter fits no task',async ({type,see}) => {
    await type('.tasks-view .tasks-filter input','bicycle');
    await see(['.tasks-empty','No task fits the filter.']);
  }),
  all('choice of the groups',({press}) => press('.tasks-view [data-group]')),
  all('by milestone',groupBy('Milestone')),
  all('by priority',groupBy('Priority')),
  all('menu of a free task',menuOf('SHOP-5')),
  all('menu of a task of another chat',menuOf('SHOP-8')),
  all('task of another chat is open',openTask('SHOP-8')),
  all('task of a chat that this window does not show',openTask('SHOP-9')),
  all('task with milestone and labels, opened from the list',openTask('SHOP-4')),
  all('task is copied to Linear',openTask('SHOP-5'),{facts:{linear:{url:LINK,copied:minutesAgo(3),fault:null}}}),
  all('Linear refused a task',openTask('SHOP-5'),{facts:{linear:{url:LINK,copied:null,fault:'The title is too long'}}}),
  {name:'All tasks: chat without a project, no tasks',world:{selected:'tiles'},open:openAll},
  {name:'All tasks: chat on another computer, no tasks',world:w => ({list:[newChat(),project('Shop',[chat('retry','Payment retries','pi',{machine:'studio'})])],disks:{'':w.createDisk(w.SHOP,w.files),studio:w.createDisk(w.SHOP,w.files)}}),open:openAll},
  {name:'Task of this chat: linked task is open, with the way back',world:{host:answers(TASKS,{related:[{number:'SHOP-5',title:'Turn the retries on again',status:'next'}]})},async open(stage) {
    await openView(stage,'Tasks');
    await stage.press('.tasks-view [data-key="open-link-SHOP-5"]');
    await stage.see('.tasks-view .task-title');
  }},
  ...[['in work','SHOP-4'],['with a helper','SHOP-21'],['paid with an API key','SHOP-22'],['under one minute','SHOP-23'],['without tokens and cost','SHOP-2'],['of an epic','SHOP-20']].map(([name,number]) =>
    all('usage of a task ' + name,async stage => {
      // The finished ones are folded until a word looks for them.
      await stage.type('.tasks-view .tasks-filter input',number);
      await openTask(number)(stage);
      await stage.see('.tasks-view .task-usage');
    },{tasks:FINISHED,statistics:SPENT})),
  statistics('finished tasks'),
  statistics('choice of the order',choose('[data-order]')),
  statistics('choice of the groups',choose('[data-group]')),
  statistics('sorted by work time',choose('[data-order]','Work time')),
  ...['Model','Agent','Priority','Milestone','Label'].map(name => statistics('by ' + name.toLowerCase(),async stage => {
    await choose('[data-group]',name)(stage);
    await stage.press('.tasks-page .fold-card:nth-child(2)>summary');
  })),
  statistics('filters are open',only()),
  statistics('with those recorded afterwards',only('Recorded afterwards')),
  statistics('filter fits no task',null,{tasks:FINISHED.slice(0,1)}),
  statistics('no values yet',null,{spent:[]}),
  statistics('values are read',null,{spent:'never'}),
  statistics('task is open, with the way back',openTask('link-SHOP-21')),
  statistics('task took longer than a day, and nobody knows who pays',openTask('link-SHOP-21'),{spent:[spent('SHOP-21',1700,[used('opencode','deepseek-v4',3.4,{on_subscription:null})])]}),
  statistics('values did not come',null,{spent:'fails'}),
  linear('nothing waits',[copyOf('Shop',0)]),
  linear('tasks wait, one copy is off',[copyOf('Shop',3),copyOf('Website',1),copyOf('Bakery',0,{copies:false})]),
  linear('no round yet',[copyOf('Shop',5,{rounds:{minutes:15,ended:null,fault:null}})]),
  linear('Linear takes no more requests',[copyOf('Shop',5,{rounds:{minutes:60,ended:minutesAgo(12),fault:'Linear: Rate limit exceeded'}})]),
  linear('unknown fault and refused changes',[copyOf('Shop',1,{rounds:{minutes:60,ended:minutesAgo(12),fault:'Linear: The team was not found'},refused:['SHOP-4: somebody changed the status there. The copy left it as it is','SHOP-7: the title is too long']})]),
  linear('choice of the interval',[copyOf('Shop',0)],({press}) => press('.settings-linear [data-do=pick]')),
  linear('changes are sent',[copyOf('Shop',3)],sendNow,'never'),
  linear('changes were not sent',[copyOf('Shop',3)],async stage => {
    await sendNow(stage);
    await stage.see(['.settings-linear','The changes were not sent']);
  },'The disk is full')
]};
