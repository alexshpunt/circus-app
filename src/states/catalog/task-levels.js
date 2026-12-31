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

module.exports = {place:'Milestones and epics',states:[
  levels('all milestones','milestones'),
  levels('finished milestones are open','milestones',press('milestones-finished')),
  levels('no milestones yet','milestones',undefined,{milestones:[]}),
  levels('a milestone','milestones',press('milestone-m1')),
  levels('a milestone without tasks','milestones',press('milestone-m3')),
  levels('tasks without a milestone','milestones',press('loose')),
  levels('epics in the list','all'),
  levels('finished tasks of an epic are open','all',press('epic-SHOP-10-done')),
  levels('an epic is closed','all',press('epic-SHOP-10')),
  levels('search names the epic','all',({type}) => type('.tasks-view .tasks-filter input','bad connection')),
  levels('page of an epic','all',press('row-SHOP-10')),
  levels('from a task up to its epic','all',async stage => {
    await press('row-SHOP-4')(stage);
    await stage.press('.tasks-view .breadcrumbs button[title^="Epic: "]');
    await stage.see(['.tasks-view .task-title',PAYMENTS.parent.title]);
  }),
  levels('from a task up to its milestone and back','all',async stage => {
    await press('row-SHOP-4')(stage);
    await stage.press('.tasks-view .breadcrumbs button[title^="Milestone: "]');
    await press('back')(stage);
    await stage.see(['.tasks-view .task-title','A retry never charges a card twice']);
  })
]};
