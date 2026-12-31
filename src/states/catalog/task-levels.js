// The milestones and the epics of the tab Tasks.
const {openView} = require('side-panel');
const {minutesAgo} = require('world');
const dayIn = days => minutesAgo(-days * 1440).slice(0,10);
const WHERE = {project:'Shop',project_id:'project-Shop',shared_in:null};
const milestone = (id, name, facts) => ({id,version:1,name,description:'',state:'open',position:1,date:null,finished:null,tasks:[0,0],working:0,...WHERE,...facts});
const MILESTONES = [
  milestone('m1','Checkout 2',{date:dayIn(12),tasks:[2,4],working:1,description:'A customer pays once and sees what happened to the payment, also with a bad connection.\n\n**Not in it:** new payment methods.'}),
  milestone('m2','The warehouse sees each order at once, and nobody copies a list by hand',{date:dayIn(-3),tasks:[1,1]}),
  milestone('m3','An app for the phone'),milestone('m4','Opening of the shop',{state:'finished',finished:minutesAgo(40000),tasks:[3,3]})
];
const task = (number, title, status, facts) => ({id:number,number,title,status,priority:'medium',chat:null,changed:minutesAgo(50),steps:[0,0],waits_for:[],labels:[],...WHERE,...facts});
const IN = {milestone:'Checkout 2',milestone_id:'m1'},partOf = (number, title, status) => ({...IN,milestone_from:number,parent:{number,title,status}});
const PAYMENTS = partOf('SHOP-10','Payments survive a bad connection','working'),RECEIPTS = partOf('SHOP-20','Receipts for the accountant','done');
const TASKS = [
  task('SHOP-10',PAYMENTS.parent.title,'working',{...IN,parts:[1,3]}),
  task('SHOP-4','A retry never charges a card twice','working',{...PAYMENTS,steps:[1,3],chat:{name:'Payment retries',agent:'pi',session:'retry'}}),
  task('SHOP-5','Turn the retries on again','next',{...PAYMENTS,waits_for:['SHOP-4']}),task('SHOP-6','Ask the bank how long a key lives','done',PAYMENTS),
  task('SHOP-20',RECEIPTS.parent.title,'done',{...IN,parts:[1,2]}),task('SHOP-21','Each receipt has a number','done',RECEIPTS),task('SHOP-22','A receipt shows the tax','backlog',RECEIPTS),
  task('SHOP-7','Search orders by the last four digits','next')
];
const full = brief => ({...brief,description:'This part is done when all its tasks are done.',state:'',findings:'',deviations:'',verification:'',version:1,todo:[],blocks:[],blocked_by:[],related:[],log:[],is_yours:false});
const levels = (name, view, last, {milestones = MILESTONES,tasks = TASKS} = {}) => ({name,world:{host:{taskAnswer:{steps:[],status:200,tasks,milestones},fullTasks:Object.fromEntries(tasks.map(one => [one.number,full(one)]))}},async open(stage) {
  await openView(stage,'Tasks');
  await stage.press(`.tasks-view [data-key=view-${view}]`);
  await last?.(stage);
}});
const press = (...keys) => async stage => {
  for (const key of keys) await stage.press(`.tasks-view [data-key="${key}"]`);
};

const GRAPH = '.tasks-view .graph-view',card = number => `.tasks-view [data-key="row-${number}"]`;
const turnWheel = (stage, deltaY) => stage.see(GRAPH).then(view => view.dispatchEvent(new view.ownerDocument.defaultView.WheelEvent('wheel',{deltaY,clientX:200,clientY:300,bubbles:true,cancelable:true})));
const withoutLinks = TASKS.map(one => ({...one,waits_for:[]}));

module.exports = {place:'Milestones and epics',states:[
  levels('all milestones','milestones'),
  levels('finished milestones are open','milestones',press('milestones-finished')),
  levels('no milestones yet','milestones',undefined,{milestones:[]}),
  levels('a milestone','milestones',press('open-milestone-m1')),
  levels('a milestone shows its tasks','milestones',press('milestone-m1')),
  levels('a milestone without tasks is open','milestones',press('milestone-m3')),
  levels('keys open and close a milestone','milestones',async ({key}) => {
    for (const arrow of ['ArrowRight','ArrowLeft','ArrowRight']) await key(arrow,'.tasks-view [data-key=milestone-m1]');
  }),
  levels('a task shows what it is about','all',press('row-SHOP-7')),
  {...levels('the text of a task does not come','all',press('row-SHOP-7')),world:{host:{taskAnswer:{steps:[],status:200,tasks:TASKS,milestones:MILESTONES},fullTasks:{},answerList:({path}) => path === '/tasks/SHOP-7' ? {status:500,body:{error:'The database is locked'}} : undefined}}},
  levels('a milestone without tasks','milestones',press('open-milestone-m3')),
  levels('tasks without a milestone','milestones',press('open-loose')),
  levels('tasks without a milestone below their row','milestones',press('loose')),
  levels('epics in the list','all'),
  levels('finished tasks of an epic are open','all',press('fold-SHOP-10-done')),
  levels('an epic is closed','all',press('row-SHOP-10')),
  levels('search names the epic','all',({type}) => type('.tasks-view .tasks-filter input','bad connection')),
  levels('the graph','graph'),
  levels('an epic of the graph is open','graph',stage => stage.key('ArrowRight',card('SHOP-10'))),
  levels('an epic of the graph is closed again','graph',async ({key}) => {
    for (const arrow of ['ArrowRight','ArrowLeft']) await key(arrow,card('SHOP-10'));
  }),
  levels('a task of the graph is open','graph',press('row-SHOP-7')),
  levels('a milestone of the graph is closed','graph',press('milestone-m1')),
  levels('tasks without an epic are open in the graph','graph',press('row-loose-none'),{tasks:[...TASKS,...['8','9','11'].map(number => task('SHOP-' + number,'Pack order ' + number,'next'))]}),
  levels('only what waits in the graph','graph',press('linked'),{tasks:TASKS.map(one => one.number === 'SHOP-7' ? {...one,waits_for:['SHOP-4']} : one)}),
  levels('nothing waits in the graph','graph',press('linked'),{tasks:withoutLinks}),
  levels('no open tasks in the graph','graph',undefined,{tasks:[]}),
  levels('the graph from far away','graph',stage => turnWheel(stage,150).then(() => turnWheel(stage,150)).then(() => turnWheel(stage,150))),
  levels('the graph is larger and moved','graph',async stage => {
    await press('zoom-all','zoom-in','zoom-out','fit')(stage);
    await stage.drag(GRAPH,[[.5,.97],[.6,.8]]);
    for (const key of ['=','-','0','-','a','Control+0']) await stage.key(key,GRAPH);
  }),
  levels('the mouse shows what waits for a task','graph',async stage => {
    await press('row-SHOP-10')(stage);
    await stage.hover(card('SHOP-4'));
  }),
  levels('a card is in the hand','graph',stage => stage.drag(card('SHOP-10'),[[.3,.8],[.3,1.2],[.4,1.9]],true)),
  levels('a card has another place','graph',stage => stage.drag(card('SHOP-10'),[[.3,.8],[.3,1.2],[.4,1.9]])),
  levels('the cards are back in order','graph',async stage => {
    await stage.drag(card('SHOP-10'),[[.3,.8],[.3,1.2],[.4,1.9]]);
    await press('tidy')(stage);
  }),
  levels('menu of a card','graph',stage => stage.pressRight(card('SHOP-7'))),
  levels('page of an epic','all',press('open-SHOP-10')),
  levels('from a task up to its epic','all',async stage => {
    await press('open-SHOP-4')(stage);
    await stage.press('.tasks-view .breadcrumbs button[title^="Epic: "]');
    await stage.see(['.tasks-view .task-title',PAYMENTS.parent.title]);
  }),
  levels('from a task up to its milestone and back','all',async stage => {
    await press('open-SHOP-4')(stage);
    await stage.press('.tasks-view .breadcrumbs button[title^="Milestone: "]');
    await press('back')(stage);
    await stage.see(['.tasks-view .task-title','A retry never charges a card twice']);
  })
]};
