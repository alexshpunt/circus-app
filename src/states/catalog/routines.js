// What is rare in the chat of a clown: faults of its routines, their results in the chat and what the clown sees. The usual is in clown-routines.js.
const {core} = require('sidebar');
const HOUR = 3_600_000,ago = hours => new Date(Date.now() - hours * HOUR).toISOString();
const then = (...steps) => async stage => {for (const step of steps) await step(stage)};
const press = (...places) => async stage => {for (const place of places) await stage.press(place)};
const sees = (...place) => ({see}) => see(place);

const run = (hours, state, text, more) => ({id:'run-' + hours + '-' + state,agent:'pi',session:'run-' + hours,started:ago(hours + .1),ended:['done','failed'].includes(state) ? ago(hours) : null,state,important:false,text,...more});
const routine = (id, name, more) => ({id,version:1,clown:'pip',name,task:'Do it.',when:{kind:'days',days:[0,1,2,3,4,5,6],time:'08:00'},tell:'all',clean:false,model:null,level:null,paused:null,failures:0,next:ago(-14),edit:null,runs:[],...more});
const DIGEST = 'Three mails wait for an answer.\n\n- **Mara** asks for the numbers of December.\n- **Theo** wants to move the call to Friday.';
const digest = more => routine('digest','Morning digest',{task:'Read the new mail and tell me what needs an answer today.',when:{kind:'days',days:[1,2,3,4,5],time:'08:00'},
  runs:[run(10,'done',DIGEST),run(34,'done','Nothing waits for you.')],...more});
const shop = more => routine('shop','Watch the shop',{task:'Look at the orders of the last hour. Tell me only what I must decide.',when:{kind:'every',count:1,unit:'hours'},tell:'important',next:ago(-.6),
  runs:[run(.4,'done','Two new orders, both paid.'),run(.8,'done','No new orders.'),run(1.2,'done','One new order.'),run(1.6,'done','The stock of the red lamp is at zero.',{important:true})],
  edit:{at:ago(3),reason:'You said that every half an hour is too much.',before:{when:{kind:'every',count:30,unit:'minutes'}}},...more});
const backups = more => routine('backups','Check the backups',{task:'Check that the backup of last night is complete, and restore one file as a test.',tell:'failures',clean:true,model:'openai/gpt-6.3',level:'high',next:ago(-9),
  runs:[run(15,'failed','The disk with the backups is not connected.'),run(39,'failed','The disk with the backups is not connected.')],...more});
const passport = routine('passport','Remind me of the passport',{when:{kind:'once',date:'2027-01-04',time:'09:00'},paused:'over',next:null,runs:[run(20,'done','Your passport is ready. The office closes at 16:00.')]});
const newsletter = routine('newsletter','Old newsletter',{paused:'user',next:null});
const MANY = [digest(),shop(),backups(),passport,newsletter];
const LONG = 'Compare the prices of all shops in the old town with ours and tell me about each product that is cheaper there';

/** The world of a user with the clown Pip. given: {routines, clown, answer(request), list, entries, talk}. */
const withClown = ({routines = [],clown,answer,projects = [],entries,talk} = {}) => ({chat,said,newChat}) => ({selected:'pip',list:[newChat(),chat('pip','Pip','pi',{clown:'pip',folder:'/home/ada/.circus/clowns/pip',parked:!!clown?.archived}),...projects],
  talks:{pip:talk ?? [said(42,true,'Look after my shop.'),said(41,false,'I look at the orders every hour and tell you what you must decide.')]},
  host:{keptEntries:{pip:entries ?? []},told:{helpers:[],closed:[],done:[]},answerCore:core({routines:structuredClone(routines),clowns:[
    {id:'pip',version:1,name:'Pip',folder:'/home/ada/.circus/clowns/pip',agent:'pi',session:'pip',model:null,level:null,archived:false,icon:null,color:null,closed_projects:[],personal_memory:true,built_in:null,...clown},
    {id:'guide',version:1,name:'Ringmaster',folder:'/home/ada/.circus/clowns/guide',agent:'pi',session:null,archived:true,closed_projects:[],personal_memory:true,built_in:'guide'}],
    more:({op,request}) => {
      const own = op === 'list' && answer?.(request);
      return own && (own.then ? own : {result:own});
    }})}});
/** The tab Routines. */
const tab = (name, routines, open, given) => ({name:name[0].toUpperCase() + name.slice(1),world:withClown({routines,...given}),async open(stage) {
  await stage.press('#actToggle');
  await stage.press('#addPane');
  await stage.press(['#docNew .view-row','Routines']);
  await stage.see(routines.length ? '.clown-list [data-routine]' : '.clown-empty');
  await open?.(stage);
}});
const ALL = ['.clown-bar .tab button,.clown-bar [role=tab]','All routines'];
/** The page of a routine. */
const page = (name, one, open, given) => tab(name,[one],then(press(ALL,'.set-row .routine-head'),sees('.routine-page'),open ?? (() => {})),given);
/** Circus Core does not do what the user asks for. body: nothing, and it never answers. */
const refuses = body => ({answer:({method,path}) => path.startsWith('/routines') && method !== 'GET' ? body ? {status:500,body:{error:body}} : new Promise(() => {}) : undefined});
// What the window changed in the record of the clown.
const kept = {};
const FULL = 'The disk is full.';

/** Results in the chat. */
const result = (n, name, state, text, more) => ({customType:'routine-result',id:'result-' + n,timestamp:ago(.5),data:{routine:'shop',name,run:'run-' + n,agent:'pi',session:'run-' + n,state,important:false,text,...more}});
const results = (name, entries, open, given) => ({name:'Result in the chat: ' + name,world:withClown({entries,routines:[shop()],...given}),async open(stage) {
  await stage.see('#chat .answer-entry .hc');
  await open?.(stage);
}});

const secret = (name, children = [], more) => ({chat,project}) => project(name,[...children.map(make => make({chat,project})),chat('in-' + name,'Plans of ' + name)],{private:true,...more});
const sight = (name, projects, open, given) => ({name:'What the clown sees: ' + name,world:tools => withClown({projects:projects.map(make => make(tools)),...given})(tools),async open(stage) {
  await stage.press('#chatOptions');
  await stage.see('.clown-sight');
  await open?.(stage);
}});

module.exports = {place:'Clowns, sight and faults',states:[
  tab('Circus Core has no routines',[],undefined,{answer:({path}) => path.startsWith('/routines') ? {status:404,body:{error:'Not found'}} : undefined}),
  page('page with very long words',routine('long',LONG,{task:(LONG + '. ').repeat(8),runs:[run(3,'done',LONG)]})),
  page('one is deleted',digest(),then(press('.routine-page [data-act=delete]','.routine-page [data-act=sure]'),sees('.page-state','Deleting…')),refuses()),
  page('one was not deleted',digest(),then(press('.routine-page [data-act=delete]','.routine-page [data-act=sure]'),({hold}) => hold(['.toast,#toast',FULL])),refuses(FULL)),
  page('change is taken back',shop(),then(press('.routine-page [data-act=undo]'),sees('.page-state','Taking it back…')),refuses()),
  results('unfolded',[result(1,'Morning digest','done',DIGEST)],press('#chat .answer-entry .hc')),
  results('without a text',[result(1,'Morning digest','done',null)],press('#chat .answer-entry .hc')),
  results('very long',[result(1,LONG,'done',(LONG + '. ').repeat(12))],press('#chat .answer-entry .hc')),
  results('its routine is gone',[result(1,'Old newsletter','done','Four links.',{routine:'gone'})],then(async ({hover}) => hover('#chat .answer-entry .hc'),press('#chat .answer-entry [data-routine]'),({hold}) => hold(['.toast,#toast','not there any more']))),
  sight('no private project',[]),
  sight('private projects',[secret('Shop'),secret('Garden')]),
  sight('project inside a closed one',[secret('Shop',[secret('Suppliers')]),secret('Garden')],then(press(['.clown-projects label','Shop']),({until,find}) => until(() => find('.clown-projects input:disabled')[0],'the project inside is off')),{answer:({method,path,body}) => method === 'PATCH' && path.startsWith('/clowns') ?
    {status:200,body:{id:'pip',version:body.version + 1,name:'Pip',folder:'/home/ada/.circus/clowns/pip',agent:'pi',session:'pip',archived:false,built_in:null,closed_projects:[],personal_memory:true,...Object.assign(kept,body.changes)}} : undefined}),
  sight('without the personal memory',[secret('Shop')],sees('.clown-own'),{clown:{personal_memory:false}})
]};
