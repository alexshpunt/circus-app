const {row,rested,menu,choose,act,core,LONG} = require('sidebar'),{chat,project,newChat,minutesAgo} = require('world');
const NEVER = new Promise(() => {}),HOUR = 3_600_000;
const LOOKS = [['Mail','Coral'],['Star','Violet'],['Food','Amber'],['Heart','Rose'],['Home','Teal'],['Planet','Blue']];
const clown = (id, name, agent = 'pi', more) => chat(id,name,agent,{clown:id,folder:'/home/ada/.circus/clowns/' + id,appearance:{icon:LOOKS[id.length % 6][0],color:LOOKS[id.length % 6][1]},...more});
const three = () => [clown('mail','Post clown'),clown('bills','Bills','claude'),clown('garden','Garden','codex')];
const record = ({id,name,harness}, more) => ({id,version:1,name,folder:'/home/ada/.circus/clowns/' + id,agent:harness,session:id,model:null,level:null,archived:false,icon:null,color:null,closed_projects:[],personal_memory:true,...more});
const routine = (id, own, name, more) => ({id,version:1,clown:own,name,task:'Read the new letters and tell me what is important.',when:{kind:'days',days:[1,2,3,4,5],time:'08:00'},tell:'important',clean:false,model:null,level:null,paused:null,failures:0,next:Date.now() + 9 * HOUR,edit:null,runs:[],...more});
const run = (id, own, state, more) => ({id,routine:own,agent:'pi',session:id,started:Date.now() - HOUR,ended:['done','failed'].includes(state) ? Date.now() - HOUR / 2 : null,state,important:false,text:null,...more});
/** The clowns in the panel, with what Circus Core knows of them. */
const world = (clowns = three(), more = {}, extra) => ({list:[newChat(),chat('retry','Payment retries'),chat('budget','Budget','claude'),...clowns],
  host:{answerCore:core({clowns:clowns.map(one => record(one)),...more}),told:{helpers:[],closed:[],done:[]}},...extra});
const panel = (name, open, make = world) => ({name,world:() => make(),open});
const dialog = (name, last, make) => panel(name,async stage => {
  await stage.press(['button','New clown']);
  await stage.see('dialog[open] #new-name');
  await last?.(stage);
},make);
const create = async ({type,press}, name) => {
  if (name) await type('dialog #new-name',name);
  await press(['dialog button','Create']);
};

module.exports = {place:'Clowns',states:[
  panel('No clowns yet',({see}) => see(['button','New clown']),() => world([])),
  panel('Circus Core has no clowns',({see}) => see(row('Payment retries')),() => world([],{clowns:undefined})),
  panel('One clown',({see}) => see(row('Post clown')),() => world([clown('mail','Post clown')])),
  panel('Several clowns',({see}) => see(row('Garden'))),
  panel('Clowns are folded',async ({press,gone}) => {await press(row('Clowns'));await gone(row('Garden'))}),
  panel('Many clowns',({see}) => see(row('Clown 30')),() => world(Array.from({length:30},(_, n) => clown('c'.repeat(n % 6 + 1) + n,'Clown ' + (n + 1),['pi','claude','codex'][n % 3],{awake:false})))),
  panel('Very long name',({see}) => see(row(LONG)),() => world([clown('mail',LONG)])),
  panel('Clowns of each condition',async stage => {
    await rested(stage,'Post clown','Bills','Garden');
    act(stage,{mail:'works',bills:'needs',garden:'failed'});
    await stage.see(['.row .word','Failed']);
  }),
  panel('Clown has an important result',({see}) => see('.row.unread'),() => world(three(),{routines:[routine('r1','mail','Morning post',{runs:[run('run1','r1','done',{important:true,text:'The tax office wrote.'})]})]})),
  panel('Clown is open',({see}) => see(['#paneTitle','Post clown']),() => world(three(),{},{selected:'mail'})),
  panel('Menu of a clown',stage => menu(stage,'Post clown')),
  panel('Clown got new colors',async stage => {await choose(stage,'Post clown','New Clown Colors');await stage.pause(300)}),
  panel('Clown went to the archive',async stage => {await rested(stage,'Garden');await choose(stage,'Garden','Archive');await stage.see(row('Archive'))}),
  panel('Question before a clown with a routine goes to the archive',async stage => {await rested(stage,'Post clown');await choose(stage,'Post clown','Archive');await stage.see(['.confirm','does not start until you restore it'])},
    () => world(three(),{routines:[routine('r1','mail','Morning post')]})),
  panel('Question before a clown at work goes to the archive',async stage => {
    await rested(stage,'Post clown');
    act(stage,{mail:'works'});
    await stage.see('.row.s-working');
    await choose(stage,'Post clown','Archive');
    await stage.see(['.confirm','do not start']);
  },() => world(three(),{routines:[routine('r1','mail','Morning post'),routine('r2','mail','Evening post')]})),
  panel('Question before a clown is deleted',async stage => {await rested(stage,'Post clown');await choose(stage,'Post clown','Delete');await stage.see(['.confirm','The folder with its notes stays'])}),
  panel('Question before a clown with a routine is deleted',async stage => {await rested(stage,'Post clown');await choose(stage,'Post clown','Delete');await stage.see(['.confirm','its routines'])},
    () => world(three(),{routines:[routine('r1','mail','Morning post')]})),
  panel('Routine runs now',({see}) => see(['.fold','1 helper of Post clown']),() => world(three(),{routines:[routine('r1','mail','Morning post',{runs:[run('run1','r1','running')]})]})),
  panel('Runs under a clown',async ({press,see}) => {await press(['.fold','2 helpers of Post clown']);await see(row('Morning post'))},
    () => world(three(),{routines:[routine('r1','mail','Morning post',{runs:[run('run1','r1','running')]}),routine('r2','mail','Clean the inbox',{runs:[run('run2','r2','failed',{text:'The mail server did not answer.'})]})]})),
  panel('Run is open',async ({press,see}) => {await press(['.fold','1 helper of Post clown']);await press(row('Morning post'));await see(['#ownerButton','Routine of Post clown'])},
    () => world(three(),{routines:[routine('r1','mail','Morning post',{runs:[run('run1','r1','running')]})]})),
  panel('Routine is paused after failures',({see}) => see(['.row .word','Needs you']),() => world(three(),{routines:[routine('r1','mail','Morning post',{paused:'failures',failures:3,next:null})]})),
  dialog('New clown'),
  dialog('New clown: other hats and colors',async ({press,pause}) => {await press('#other-faces');await pause(200)}),
  dialog('New clown: another agent',async ({press,pause}) => {await press('[name=clown-agent][value=codex]');await pause(200)}),
  dialog('New clown: choice of the model',async ({press,see}) => {await press('#clown-model');await see('.clown-menu.show')}),
  dialog('New clown: choice of the reasoning level',async ({press,see}) => {
    await press('#clown-model');
    await press(['.clown-menu.show button','sonnet']);
    await press('#clown-level');
    await see(['.clown-menu.show button','high']);
  }),
  dialog('New clown with a task',async ({type}) => {await type('dialog #new-name','Letters');await type('dialog #new-task','Look after my letters. Tell me at once when the tax office writes, and collect the rest for Friday.')}),
  dialog('New clown without a name',async stage => {await create(stage);await stage.see(['#validation','Enter a name.'])}),
  dialog('New clown: the name is taken',async stage => {await create(stage,'bills');await stage.see(['#validation','is here already'])}),
  dialog('New clown was not created',async stage => {await create(stage,'Letters');await stage.see(['#validation','The disk is full'])}),
  dialog('New clown is being created',async stage => {await create(stage,'Letters');await stage.pause(300)},
    () => world(three(),{more:({op,request}) => op === 'list' && request.path === '/clowns' && request.method === 'POST' ? NEVER : undefined}))
]};
