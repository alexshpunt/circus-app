// Invented tasks for the prototype, in the form in which Circus Core tells them. The chat Backend works on DEV-14. The
// sessions of the sample chats are their names.
const createMany = require('tasks/samples-many'),spentOfSample = require('tasks/samples-spent');
const HOUR = 3600000;
const ago = hours => new Date(Date.now() - hours * HOUR).toISOString();
const steps = (...all) => all.map(([state,text], at) => ({number:at + 1,text,state}));
const entry = (hours, by, text) => ({time:ago(hours),by,text});

/** facts: only what is not empty. The links are numbers. */
const task = (number, title, status, priority, facts) => ({id:number,number,title,status,priority,project:'Development',project_id:'Development',shared_in:'Product launch',chat:null,changed:ago(facts.hours ?? 1),
  description:'',state:'',findings:'',deviations:'',verification:'',version:1,todo:[],blocks:[],blocked_by:[],related:[],log:[entry(24,'You','Made the task')],is_yours:false,...facts});

const createTasks = () => [
  task('DEV-14','A retry never charges a card twice','working','urgent',{reason:'three customers paid twice this month',chat:{name:'Backend',agent:'codex',session:'Backend'},
    milestone:'Checkout 2.4',labels:['payments','bug'],
    description:'A payment request can time out after the provider took the money. The next try must return the first result and not charge again.\n\n**Done when**\n\n- a second request with the same order ID returns the stored result\n- this holds after 24 hours, when the provider forgets its key\n- the three customers have their money back',
    state:'**Current:** two requests at the same time still make two rows in `payments`. A unique index comes next.\n\n- Branch: `fix/double-charge`\n- Test server: `localhost:4100`\n- Waits for: nothing',
    findings:'- The provider keeps a key for 24 hours only. So the server needs its own record.\n- The test card of the provider never times out. Use the card that ends with 0341.\n- Refunds have the same gap. New task: DEV-17.',
    deviations:'The plan had a lock in memory. The shop runs on two servers, so the lock is a unique index in the database.',
    verification:'**Plan**\n\n- the same order ID twice gives one charge\n- two requests at once give one charge\n- a retry after 24 hours gives the stored result\n\n**Done:** the first check passes.',
    todo:steps(['done','Find the orders that were charged twice'],['done','Ask the provider how long a key lives'],['done','Send the order ID as the key of a charge'],
      ['done','Return the stored result for a known order ID'],['now','Test two requests at the same time'],['next','Refund orders 4127, 4310 and 4388']),
    blocks:['DEV-15'],related:['DEV-17'],
    log:[entry(26,'You','Made the task'),entry(1,'Backend','Took the task'),
      entry(.8,'Backend','Three orders were charged twice: **4127**, **4310** and **4388**. Each had a retry after a timeout.'),
      entry(.5,'Backend','Decision: the refunds wait until the fix is live. Before that, a retry could charge the same cards again.')]}),
  task('DEV-12','Pricing page with monthly and yearly billing','working','medium',{chat:{name:'Release notes',agent:'pi',session:'Release notes'},milestone:'Checkout 2.4',labels:['website'],
    description:'Two plans, monthly and yearly. The trial needs no card.',state:'The page is built. The copy waits for a review.',verification:'Checked at 320, 768 and 1440 px, in light and dark.',
    todo:steps(['done','Build the page from the brief'],['done','Add the billing switch'],['now','Check the copy with the team'])}),
  task('DEV-15','Turn retries on again for slow connections','next','high',{reason:'one of nine payments fails on a phone',milestone:'Checkout 2.4',labels:['payments'],blocked_by:['DEV-14'],
    description:'Retries are off since the double charges. Turn them on when the fix is live.',
    todo:steps(['next','Turn on the flag for 10% of the shops'],['next','Watch the double charges for a day'],['next','Turn it on for all'])}),
  task('DEV-16','The receipt shows the tax of each item','next','medium',{milestone:'Checkout 2.4',labels:['receipts'],description:'Shops in Germany and Austria need the tax rate next to each item.'}),
  task('DEV-11','Search orders by the last four digits of the card','next','low',{labels:['support'],description:'Support finds an order when the customer has only the card at hand.'}),
  task('DEV-17','A refund that times out is not sent twice','backlog','high',{reason:'same cause as DEV-14, but no known case',labels:['payments'],related:['DEV-14'],description:'Found during DEV-14.'}),
  task('DEV-9','Remember the currency of a returning customer','backlog','low',{labels:['website']}),
  task('DEV-10','Checkout works with the keyboard alone','done','high',{hours:50,milestone:'Checkout 2.3',labels:['website'],description:'Each step of the checkout can be done without a mouse.',
    verification:'Went through the checkout with the keyboard in three browsers.',todo:steps(['done','Show the focus on all fields'],['done','Close the card dialog with Esc'])}),
  task('DEV-8','Emails about failed payments have a link to try again','done','medium',{hours:120,labels:['email']}),
  task('KIT-1','Order the tiles for the wall behind the stove','next','medium',{project:'Kitchen',project_id:'Kitchen',shared_in:'Renovation'}),
  task('TASK-1','Find a name for the newsletter','next','low',{project:null,project_id:null,shared_in:null})
];

// All chats share the samples, and the frame of the chat that made them can go. structuredClone() gives nothing after that.
const copyOf = value => value && JSON.parse(JSON.stringify(value));

/** For the checks: `statistics` (a function that tells the values, or nothing for an older Circus Core), `tasks`, `milestones`, `copies` and `own`, the steps of the chats without a task, can change. Then changed() tells the windows. An older Circus Core has no `milestones`. */
module.exports = function createSamples() {
  const many = createMany(task),few = createTasks(),used = new Set(few.map(({milestone}) => milestone));
  const watchers = new Set(),samples = {tasks:few,milestones:many.milestones.filter(({name}) => used.has(name)),own:{Website:steps(['done','Match the switch with the brief'],['now','Shorten the text of the yearly plan'],['next','Take screenshots for the phone'])},status:200,
    statistics:() => samples.tasks.map(spentOfSample).filter(Boolean),
    copies:[{project:'Product launch',project_id:'Product launch',linear:'Launch',copies:true,rounds:{minutes:30,ended:ago(.2),fault:null},waits:3,refused:[]}]};
  const isOpen = ({status}) => ['working','next','backlog'].includes(status),find = number => samples.tasks.find(task => task.number === number);
  const linked = numbers => numbers.map(find).filter(Boolean).map(({number,title,status}) => ({number,title,status}));
  const partsOf = number => samples.tasks.filter(({parent_number:up}) => up === number),counted = all => [all.filter(({status}) => status === 'done').length,all.filter(({status}) => status !== 'canceled').length];
  // A task without a milestone counts for that of its epic.
  const levelsOf = ({number,milestone:own,parent_number:up}) => {
    if (!samples.milestones) return {};
    const parent = find(up),milestone = own ?? parent?.milestone,id = samples.milestones.find(({name}) => name === milestone)?.id,parts = partsOf(number);
    return {milestone,milestone_id:id,...!own && id ? {milestone_from:up} : {},
      ...parent ? {parent:{number:up,title:parent.title,status:parent.status}} : {},...parts.length ? {parts:counted(parts)} : {}};
  };
  const milestonesNow = () => {
    const own = Map.groupBy(samples.tasks.filter(({number}) => !partsOf(number).length),task => levelsOf(task).milestone_id);
    return samples.milestones?.map(one => ({...one,tasks:counted(own.get(one.id) ?? []),working:(own.get(one.id) ?? []).filter(({status}) => status === 'working').length}));
  };
  const briefOf = ({description,state,findings,deviations,verification,version,todo,blocks,blocked_by:waits,related,log,is_yours,parent_number:up,...brief}) => ({...brief,...levelsOf({...brief,parent_number:up}),
    steps:[todo.filter(({state}) => state === 'done').length,todo.length],waits_for:waits.map(find).filter(task => task && isOpen(task)).map(({number}) => number)});
  const fullOf = task => ({...task,...briefOf(task),blocks:linked(task.blocks),blocked_by:linked(task.blocked_by),related:linked(task.related)});
  return Object.assign(samples,{
    /** As many milestones, epics and tasks as a real project has after a few months. */
    grow() {
      samples.milestones = many.milestones;
      samples.tasks.push(...many.tasks);
      for (const number of ['DEV-14','DEV-15']) find(number).parent_number = 'DEV-41';
      samples.changed();
    },
    key:'samples',
    addressOf:async session => session,
    async ask({path,body,method}) {
      if (samples.status !== 200) return {status:samples.status,body:{error:'The sample has a fault'}};
      if (path === '/tasks/take') {
        const {chat} = find(body.number);
        if (chat) return {status:409,body:{error:`“${chat.name}” works on ${body.number}. A task has one chat at most`}};
        samples.changed(body.number,{status:'working',chat:{name:body.terminal,agent:'pi',session:body.terminal}});
        return {status:200,body:fullOf(find(body.number))};
      }
      if (path === '/tasks/copy') {
        if (method === 'GET') return {status:200,body:{copies:copyOf(samples.copies)}};
        const {minutes,now} = body.wanted;
        if (now) await new Promise(resolve => setTimeout(resolve,600));
        for (const copy of samples.copies) {
          if (minutes) copy.rounds.minutes = minutes;
          if (now) Object.assign(copy,{waits:0,rounds:{...copy.rounds,ended:ago(0),fault:null}});
        }
        return {status:200,body:samples.copies[0]};
      }
      if (path === '/tasks/statistics') return samples.statistics ? {status:200,body:{tasks:samples.statistics()}} : {status:404,body:{error:'No task has the number STATISTICS'}};
      const url = new URL(path,'http://samples'),number = url.pathname.split('/')[2];
      if (number) return {status:200,body:copyOf(fullOf(find(number)))};
      return {status:200,body:url.pathname === '/tasks' ? {tasks:copyOf(samples.tasks.map(briefOf)),milestones:copyOf(milestonesNow())} : {task:null,todo:copyOf(samples.own[url.searchParams.get('session')] ?? [])}};
    },
    watch(run) {
      watchers.add(run);
      return () => watchers.delete(run);
    },
    /** facts: what is new in the task. */
    changed(number, facts) {
      if (number) Object.assign(find(number),{changed:new Date().toISOString()},facts);
      for (const run of [...watchers]) run();
    }
  });
};
