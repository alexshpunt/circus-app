const {openView,addView} = require('side-panel');
const {minutesAgo} = require('world'),ABOUT = 'app.circus/background';
/** A view of what Circus Core keeps. host: its answers. */
const view = (tab, sees) => (name, host, last, about) => ({name:tab + ': ' + name,about,world:{host},async open(stage) {
  await openView(stage,tab);
  await stage.see(sees);
  await last?.(stage);
}});

// Tasks
const steps = (...all) => all.map(([state,text], index) => ({number:index + 1,text,state}));
const HERE = {name:'Payment retries',agent:'pi',session:'retry'};
const task = (number, title, status, priority, facts = {}) => ({id:number,number,title,status,priority,project:'Shop',project_id:'project-Shop',shared_in:null,chat:null,changed:minutesAgo(50),steps:[0,0],waits_for:[],...facts});
const OWN = task('SHOP-4','A retry never charges a card twice','working','urgent',{chat:HERE,steps:[1,3],milestone:'Checkout 2',labels:['payments','bug']});
const TASKS = [OWN,task('SHOP-5','Turn the retries on again','next','high',{waits_for:['SHOP-4']}),
  task('SHOP-6','The receipt shows the tax of each item, also for orders from other countries and for orders with a voucher','next','medium'),
  task('SHOP-7','Search orders by the last four digits','backlog','low'),task('SHOP-2','Checkout works with the keyboard','done','high',{changed:minutesAgo(3000)}),
  task('SHOP-1','Payment by fax','canceled','low',{changed:minutesAgo(5000)})];
const TODO = steps(['done','Find the orders'],['now','Test two requests at once'],['next','Refund the orders']);
const full = (brief, facts) => ({...brief,description:'',state:'',findings:'',deviations:'',verification:'',version:1,todo:[],blocks:[],blocked_by:[],related:[],log:[{time:minutesAgo(90),by:'You',text:'Made the task'}],is_yours:false,...facts});
const link = ({number,title,status}) => ({number,title,status});
const FULL = {
  'SHOP-4':full(OWN,{description:'The next try must return the first result.\n\n**Done when**\n\n- a second request returns the stored result\n- the customers have their money back',state:'**Current:** two requests at once still make two rows.',
    findings:'- The bank keeps a key for 24 hours only.',deviations:'The lock is an index and not a lock in memory.',verification:'The same order twice gives one charge.',todo:TODO,blocks:[link(TASKS[1])],related:[link(TASKS[3])],
    log:[{time:minutesAgo(90),by:'You',text:'Made the task'},{time:minutesAgo(40),by:'Payment retries',text:'Decision: the **refunds** wait until the fix is live.'}]}),
  'SHOP-5':full(TASKS[1],{blocked_by:[link(OWN)]}),'SHOP-2':full(TASKS[4],{todo:steps(['done','Show the focus'])})};
const tasks = (all, more) => ({taskAnswer:{steps:[],status:200,tasks:all},fullTasks:FULL,...more});
const tasksOf = view('Tasks','.tasks-view'),openTask = number => async ({press,see}) => {
  await press('.tasks-view [data-key=view-all]');
  await press(`.tasks-view [data-key="open-${number}"]`);
  await see('.tasks-view [data-key=back]');
};
const toAll = async ({press,see}) => {
  await press('.tasks-view [data-key=view-all]');
  await see('.tasks-view [data-key^=row-]');
};

// Memory
const catalogs = [{id:'c1',project:'project-Shop',name:'Payments',description:'How the shop charges and retries.'},{id:'c2',project:'project-Shop',name:'Prices',description:'What the bread costs, and why.'},
  {id:'c3',project:'project-Shop',name:'Empty catalog',description:'Nothing is in it yet.'},{id:'c4',project:'global',name:'Writing',description:'How each text sounds.'}];
const from = {agent:'pi',session:'retry'};
const record = (number, catalog, name, kind, summary, text = '', more) => ({id:'r' + number,number,version:number,from,added:minutesAgo(900),project:catalogs.find(({id}) => id === catalog).project,
  catalog,name,kind,summary,text,is_deleted:false,date:'2026-12-29',...more});
const RECORDS = [record(1,'c1','Retries','lesson','Every retry uses the same order ID','A new ID charged a customer twice. See [[m2]].\n\n**Reason:** the bank knows an order only by its ID.'),
  record(2,'c1','Keys of the bank','fact','The bank keeps a key for 24 hours'),record(3,'c2','Price of bread','decision','Bread costs 3.20, and it stays so until the summer, because the flour is paid already'),
  record(4,'c4','Short sentences','decision','Texts for customers have short sentences'),record(5,'c1','Old bank','fact','The old bank closes in May','',{is_deleted:true})];
const step = (number, what, minutes, before = null) => ({number,version:number,time:minutesAgo(minutes),what,by:from,now:RECORDS[number - 1],before});
const STEPS = [step(5,'deleted',5),step(1,'corrected',30,{...RECORDS[0],summary:'Every retry uses a new ID'}),step(3,'added',200)];
const memory = more => ({memoryAnswer:{all:{catalogs,records:RECORDS.filter(({is_deleted}) => !is_deleted)},steps:STEPS,status:200},...more});
const memoryOf = view('Memory','#docMemory'),row = name => ['#docMemory .tree-row,#docMemory .memory-row',name];
const openRows = (...names) => async ({press,see}) => {
  for (const name of names) await press(row(name));
  await see('#docMemory .tree-row,#docMemory .memory-page');
};

// Terminals
const terminal = (id, name, {ended,exit,command = 'npm run ' + id} = {}) => ({sessionUpdate:'terminal_update',terminalId:id,command,capabilities:ended === undefined ? {cancel:{}} : null,
  _meta:{[ABOUT]:{name,machine:null,program:'node',toolCallId:'call-' + id,startedAt:minutesAgo(12),endedAt:ended === undefined ? null : minutesAgo(ended)}},...(ended !== undefined && {exitStatus:{exitCode:exit ?? null}})});
const OUTPUT = '\x1b[32m✓\x1b[0m pays once\r\n\x1b[32m✓\x1b[0m retries\r\n\x1b[31m✗ refunds an order\x1b[0m\r\n  \x1b[2mexpected 3.20, got 0\x1b[0m\r\n';
const SEVERAL = [['server','dev-server'],['tests','unit-tests'],['build','build-of-the-whole-shop-with-all-packages']];
const SOME_ENDED = [['server','dev-server'],['tests','unit-tests',{ended:3,exit:1}],['build','build',{ended:8,exit:0}]];
/** Terminals of the agent. list: [id, name, facts]. The page of a new tab shows them, and last() opens one. */
const agentTerminals = (name, list, last, outputs = {}) => ({name:'Terminals: ' + name,async open(stage) {
  const {host,see,press} = stage;
  for (const [id] of list) host.outputs[id] = outputs[id] ?? OUTPUT;
  host.tell('retry',{sessionUpdate:'user_message',messageId:'t',content:[{type:'text',text:'Run it'}]});
  for (const [id,title,facts] of list) host.tell('retry',terminal(id,title,facts));
  host.tell('retry',{sessionUpdate:'state_update',state:'running',background:list.filter(([,,facts]) => facts?.ended === undefined).map(([terminalId]) => ({type:'terminal',terminalId}))});
  await press(['button','Open side panel']);
  await see(['#docNew .view-row',list.some(([,,facts]) => facts?.ended === undefined) ? list[0][1] : 'Ended terminals']);
  await last?.(stage);
}});
const openTerminal = (name, last) => async stage => {
  await stage.press(['#docNew .view-row',name]);
  await stage.see(['#paneTabs [aria-selected=true]',name]);
  await last?.(stage);
};
const openEnded = (name, last) => async stage => {
  await stage.press(['#docNew .view-row','Ended terminals']);
  if (!name) return stage.see(['.pop-row,[role=menuitem]','Clear ended']);
  await stage.press(['.pop-row,[role=menuitem]',name]);
  await stage.see('.term-foot');
  await last?.(stage);
};
const inFoot = name => ['.term-foot button',name];
/** The user types in a terminal of the agent only after a press on Take over. */
const TAKE = {'circus.terminals.look':{typing:'take'}};
const own = (name, last, host) => ({name:'Terminals: ' + name,world:{host},async open(stage) {
  await openView(stage,'Terminal');
  await last?.(stage);
}});
const started = ({see}) => see(['.term-pane','ada@shop']);
const ofUser = () => JSON.parse(sessionStorage.getItem('shells'))[0].id;
/** run(stage, row): the address fills this row, and goes on in the next ones. */
const overLink = run => async stage => {
  await started(stage);
  stage.host.print(ofUser(),'\r\nOpen this address to log in:\r\nhttps://www.example.org/login?token=' + 'a1b2c3'.repeat(60) + '\r\n');
  await run(stage,['.term-row','https://www.example.org/login']);
};
// The pointer goes to the middle of the row, so the path stands there. The second one is behind other words.
const TRACE = '\r\n' + ' '.repeat(14) + 'at pay (/home/ada/shop/src/pay.js:2:5) and then the bank\r\n';
const HIDDEN = '\r\n\x1b]8;;file:///home/ada/shop/src/pay.js#2\x07' + 'See how one order pays once and why the bank is not asked'.padEnd(60,'.') + '\x1b]8;;\x07\r\n';
/** run(stage, row): the row has a file that is there. */
const overFile = (run, output = TRACE) => async stage => {
  await started(stage);
  stage.host.print(ofUser(),output);
  const row = ['.term-row',output === TRACE ? 'at pay' : 'See how'];
  await stage.hover(row);
  await stage.see('.term-link-line');
  await run?.(stage,row);
};

// Plans of the agent
const plan = (name, entries, last, planId = 'main') => ({name:'Plan: ' + name,async open({work,host,see,press}) {
  work('retry');
  host.tell('retry',typeof entries === 'string' ? {sessionUpdate:'plan_update',plan:{type:'markdown',planId,content:entries}} :
    {sessionUpdate:'plan_update',plan:{type:'items',planId,entries:entries.map(([status,content]) => ({status,content,priority:'medium'}))}});
  await see('#plans .field-row');
  await last?.({press});
}});
const PLAN = [['completed','Read the payment'],['in_progress','Test a retry with the same order'],['pending','Refund the orders']];
const openPlan = ({press}) => press('#plans .field-row summary');

module.exports = {place:'Tasks, memory and terminals',states:[
  tasksOf('none in the project',tasks([]),({press}) => press('.tasks-view [data-key=view-all]')),
  tasksOf('chat has no task',tasks(TASKS.slice(1))),
  tasksOf('task of this chat',tasks(TASKS)),
  tasksOf('all of the project',tasks(TASKS),toAll),
  tasksOf('another task waits for this one',tasks(TASKS.slice(1),{fullTasks:FULL}),openTask('SHOP-5')),
  tasksOf('finished task',tasks(TASKS.slice(1)),async ({press,see}) => {
    await press('.tasks-view [data-key=view-all]');
    await press(['.tasks-view summary','Done']);
    await press('.tasks-view [data-key="open-SHOP-2"]');
    await see('.tasks-view [data-key=back]');
  }),
  tasksOf('a row shows the text and the steps',tasks(TASKS),async stage => {
    await toAll(stage);
    await stage.press('.tasks-view [data-key="row-SHOP-4"]');
    await stage.see('.tasks-view .peek-part');
  }),
  tasksOf('a row without a text',tasks(TASKS,{fullTasks:{...FULL,'SHOP-5':{...FULL['SHOP-5'],description:'',todo:[]}}}),async stage => {
    await toAll(stage);
    await stage.press('.tasks-view [data-key="row-SHOP-5"]');
    await stage.see('.tasks-view .task-peek p');
  }),
  tasksOf('still load',tasks(TASKS,{isWorkSlow:true})),
  tasksOf('did not load',{taskAnswer:{steps:[],status:500,tasks:[]}}),
  tasksOf('Circus Core is too old',{taskAnswer:{steps:[],status:404,tasks:[]}}),
  tasksOf('pointer over the start of a task',tasks(TASKS.slice(1)),async stage => {
    await openTask('SHOP-5')(stage);
    await stage.see('.tasks-view .task-start');
    await stage.hover('.tasks-view .task-main');
  }),
  tasksOf('steps of a chat without a task',{taskAnswer:{steps:TODO,status:200,tasks:[]}}),
  memoryOf('empty',{}),
  memoryOf('start page',memory()),
  memoryOf('catalog',memory(),openRows('Payments')),
  memoryOf('empty catalog',memory(),openRows('Empty catalog')),
  memoryOf('record',memory(),openRows('Payments','Retries')),
  memoryOf('recent changes',memory(),openRows('Recent changes')),
  memoryOf('deleted record',memory(),openRows('Recent changes','Old bank')),
  memoryOf('global memory',memory(),openRows('Writing')),
  memoryOf('still loads',memory({isWorkSlow:true})),
  memoryOf('did not load',{memoryAnswer:{all:{},steps:[],status:500}}),
  memoryOf('Circus Core is too old',{memoryAnswer:{all:{},steps:[],status:404}}),
  ...[['page of a project','Payments','Retries','Shop'],['page of a catalog','Payments','Retries','Payments'],['page of the global memory','Writing','Short sentences','Global']].map(([name,catalog,record,place]) => memoryOf(name,memory(),async stage => {
    await openRows(catalog,record)(stage);
    await stage.press(['#docMemory .memory-page a,#docMemory .memory-page button',place]);
    await stage.gone(['#docMemory .memory-page','History']);
  })),
  memoryOf('over the whole window',memory(),async stage => {
    await stage.press('#expandPanel');
    await openRows('Payments','Retries')(stage);
  }),
  own('one of the user',started),
  own('did not start',({see}) => see(['.term-empty','The terminal did not start']),{startFails:'Circus Core does not answer'}),
  own('several of the user',async stage => {
    await started(stage);
    for (let count = 0; count < 2; count++) await addView(stage,'Terminal');
  }),
  own('connection is lost',async stage => {
    await started(stage);
    stage.host.breakTerminals(true);
    await stage.pause(400);
  }),
  own('program ended with an error',async stage => {
    await started(stage);
    const [{id}] = JSON.parse(sessionStorage.getItem('shells'));
    stage.host.playApp({op:'leave_shell',terminal:id,code:1});
    await stage.see('.term-foot');
  }),
  own('long output with colors',async stage => {
    await started(stage);
    const [{id}] = JSON.parse(sessionStorage.getItem('shells'));
    stage.host.print(id,Array.from({length:200},(_, line) => `\x1b[3${line % 7 + 1}mline ${line + 1}\x1b[0m ${'bread '.repeat(line % 40)}`).join('\r\n'));
    await stage.see(['.term-row','line 200']);
  }),
  own('pointer over a web address',overLink(({hover},row) => hover(row))),
  own('menu of a web address',overLink(async ({pressRight,see},row) => {
    await pressRight(row);
    await see(['.pop-row','Copy link']);
  })),
  own('press on a web address',overLink(({press},row) => press(row,{}))),
  own('pointer over a file',overFile()),
  own('menu of a file',overFile(async ({pressRight,see},row) => {
    await pressRight(row);
    await see(['.pop-row','Copy path']);
  })),
  own('pointer over words with a file behind them',overFile(undefined,HIDDEN)),
  own('press on a file',overFile(async ({press,see},row) => {
    // The empty list gives the click its place.
    await press(row,{});
    await see('#docFiles .review-page:not([hidden])');
  })),
  own('press on a file without a move before it',async stage => {
    await started(stage);
    stage.host.print(ofUser(),TRACE);
    await stage.press(['.term-row','at pay'],{});
    await stage.see('#docFiles .review-page:not([hidden])');
  }),
  own('a program writes into the clipboard, but it is blocked',async stage => {
    await started(stage);
    const {navigator} = (await stage.see('.term-screen')).ownerDocument.defaultView;
    navigator.clipboard.writeText = () => Promise.reject(new Error('blocked'));
    stage.host.print(ofUser(),'\x1b]52;c;c2hvcA==\x07');
    await stage.hold(['.toast,#toast','Could not copy']);
  }),
  own('drawing tools above the last line',async stage => {
    await started(stage);
    await stage.press('.term-foot .draw-view');
    await stage.see('.picture-bar.over');
    // At the end of the view the wheel brings out what lies under the tools.
    stage.find('.term-pane')[0].dispatchEvent(new WheelEvent('wheel',{deltaY:60,bubbles:true,cancelable:true}));
  }),
  own('the keyboard is in the last line',async stage => {
    await started(stage);
    await stage.key('F6','.term-stage textarea:not(.term-early)');
    await stage.see('.term-foot button:focus');
  }),
  own('the cross does not end it',async stage => {
    await started(stage);
    await stage.press(['#paneTabs .dismiss','End Terminal']);
    await stage.see(['div','Terminal did not end: The core does not answer']);
  },{endFails:'The core does not answer'}),
  own('menu of the tab',async stage => {
    await started(stage);
    await stage.pressRight(['#paneTabs [role=tab]','Terminal']);
    await stage.pause(300);
  }),
  {name:'Terminals: not in the list after a restart',world:({chat,newChat}) => ({selected:'retry',list:[newChat(),chat('retry','Payment retries','pi',{saved:{layout:{
    look:{open:true,expanded:false},space:{root:{id:'pane1',tabs:['t'],active:'t'},active:'t'},tabs:{t:{by:'docExtension-terminals',label:'Terminal',state:{id:'gone',isOwn:true}}}}}})]}),
    open:({see}) => see(['.term-empty button','Start again'])},
  agentTerminals('one of the agent',[['tests','unit-tests']],openTerminal('unit-tests',({see}) => see(['.term-pane','refunds an order']))),
  agentTerminals('without a tab',SEVERAL),
  agentTerminals('several of the agent',SEVERAL,async stage => {
    for (const [,name] of SEVERAL) {
      if (name !== SEVERAL[0][1]) await stage.press(['#panelHeader button','New tab']);
      await openTerminal(name)(stage);
    }
  }),
  agentTerminals('menu above the message field',SOME_ENDED.concat([['tests-2','more-tests']]),({press}) => press('.term-call')),
  agentTerminals('menu of the ended ones',SOME_ENDED,openEnded()),
  agentTerminals('one that failed',SOME_ENDED,openEnded('unit-tests')),
  agentTerminals('output is gone',[['old','old-tests',{ended:60,exit:0}]],async stage => {
    delete stage.host.outputs.old;
    await openEnded('old-tests',({pause}) => pause(400))(stage);
  }),
  agentTerminals('no output yet',[['server','dev-server']],openTerminal('dev-server'),{server:''}),
  {...agentTerminals('one that does not stop',[['server','dev-server']],openTerminal('dev-server',async ({press,see}) => {
    await press(inFoot('Stop'));
    await see(['.term-foot','It is still busy']);
  })),world:{host:{stopFails:'It is still busy'}}},
  {...agentTerminals('one of the agent, the user can take it over',[['tests','unit-tests']],openTerminal('unit-tests',({see}) => see(inFoot('Take over')))),stored:TAKE},
  {...agentTerminals('a key before the user takes it over',[['tests','unit-tests']],openTerminal('unit-tests',async ({key,see}) => {
    await see(inFoot('Take over'));
    await key('z','.term-stage textarea:not(.term-early)');
    await see('.term-foot.refused');
  })),stored:TAKE},
  agentTerminals('its step is not loaded',[['tests','unit-tests']],openTerminal('unit-tests',({press}) => press(inFoot('Show the step that started it')))),
  {...agentTerminals('user took one over',[['tests','unit-tests']],openTerminal('unit-tests',async ({press,see}) => {
    await press(inFoot('Take over'));
    await see(inFoot('Hand back'));
  })),stored:TAKE},
  plan('steps',PLAN),
  plan('steps are open',PLAN,openPlan),
  plan('one step',[['in_progress','Read the payment']],openPlan),
  plan('all steps are done',PLAN.map(([,words]) => ['completed',words]),openPlan),
  plan('many long steps',Array.from({length:18},(_, index) => [index < 4 ? 'completed' : index === 4 ? 'in_progress' : 'pending',`Step ${index + 1}: read the orders of the week and compare each of them with the answer of the bank`]),openPlan),
  plan('text',"# Plan\n\n1. Read the payment\n2. Test a retry\n\n> The refunds wait.\n",openPlan)
]};
