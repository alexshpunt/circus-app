const {choose,core,LONG} = require('sidebar'),{chat,project,newChat} = require('world');
const NEVER = new Promise(() => {}),HOUR = 3_600_000,DAY = 24 * HOUR;
const WEEKDAYS = {kind:'days',days:[1,2,3,4,5],time:'08:00'},HOURLY = {kind:'every',count:1,unit:'hours'};
const routine = (id, name, more) => ({id,version:1,clown:'mail',name,task:'Read the new letters and tell me what is important.',when:WEEKDAYS,tell:'important',clean:false,model:null,level:null,paused:null,failures:0,
  next:Date.now() + 9 * HOUR,edit:null,runs:[],...more});
/** ago: the hours since the end. */
const run = (id, ago, state, text, more) => ({id,agent:'pi',session:null,started:Date.now() - ago * HOUR - 60_000,ended:['done','failed'].includes(state) ? Date.now() - ago * HOUR : null,state,important:false,text,...more});
const POST = [run('p1',2,'done','The tax office wants the form until Friday.',{important:true}),run('p2',26,'done','Nothing important.'),run('p3',50,'failed','The mail server did not answer.')];
const some = () => [routine('post','Morning post',{runs:POST}),routine('inbox','Clean the inbox',{when:HOURLY,next:Date.now() + HOUR / 2,runs:Array.from({length:8},(_, n) => run('i' + n,n + 1,'done','Nothing new.'))}),
  routine('walk','Remind me of the dentist',{when:{kind:'once',date:new Date(Date.now() + 3 * DAY).toISOString().slice(0,10),time:'09:30'},next:Date.now() + 3 * DAY}),routine('photos','Sort the photos',{paused:'user',next:null})];
const record = {id:'mail',version:1,name:'Post clown',folder:'/home/ada/.circus/clowns/mail',agent:'pi',session:'mail',model:null,level:null,archived:false,icon:null,color:null,closed_projects:[],personal_memory:true};
const world = (routines, more, about) => ({selected:'mail',list:[newChat(),project('Family',[project('Taxes',[],{private:true})],{private:true}),chat('retry','Payment retries'),
  chat('mail','Post clown','pi',{clown:'mail',folder:record.folder,appearance:{icon:'Mail',color:'Coral'},parked:!!about?.archived})],
  host:{answerCore:core({clowns:[{...record,...about}],routines,more}),told:{helpers:[],closed:[],done:[]}}});
/** The tab Routines with these routines. page: the routine whose page is open. */
const tab = (name, routines, last, {page,more,about} = {}) => ({name,world:() => world(routines(),more,about),async open(stage) {
  await choose(stage,'Post clown','Routines');
  await stage.see('.clown-routines');
  if (routines().length) await stage.see('.routine-head,.day-row,.day-rest');
  if (page) {
    // The day has no row for a routine that does not start by itself.
    await all(stage);
    await stage.press(['.routine-head',page]);
    await stage.see(['.day-name','Last runs']);
  }
  await last?.(stage);
}});
const all = stage => stage.press('[data-view=all] button');
const page = (name, change, last, more) => tab('Page of a routine: ' + name,() => [routine('post','Morning post',{runs:POST,...change})],last,{page:'Morning post',more});
const live = state => [run('live',0,state,state === 'waiting' ? 'May I delete the old letters?' : null,{ended:null,session:'live'}),...POST];
/** Circus Core does not take a change. */
const refuses = ({op,request}) => op === 'list' && request.path.startsWith('/routines') && request.method !== 'GET' ? {result:{status:500,body:{error:'The disk is full'}}} : undefined;
const waits = ({op,request}) => op === 'list' && request.path.startsWith('/routines') && request.method !== 'GET' ? NEVER : undefined;

module.exports = {place:'Routines of a clown',states:[
  tab('No routines yet',() => [],({see}) => see('.clown-empty')),
  tab('Day with its routines',some,({see}) => see('.day-now')),
  tab('Quiet runs are open',some,async ({press}) => press(['.day-row','Show each run'])),
  tab('Routine runs now',() => [routine('post','Morning post',{runs:live('running')})],({see}) => see('.day-next.is-running')),
  tab('Routine needs you',() => [routine('post','Morning post',{runs:live('waiting')})],({see}) => see('.day-next.is-waiting')),
  tab('All routines',some,all),
  tab('All routines in one folded group',some,async stage => {await all(stage);await stage.press('.clown-list .fold-card summary');await stage.pause(200)}),
  tab('Paused and over',() => [routine('a','Morning post',{paused:'failures',failures:3,next:null,runs:[run('f',3,'failed','The mail server did not answer.')]}),routine('b','Clean the inbox',{paused:'user',next:null}),
    routine('c','Remind me of the dentist',{paused:'over',next:null,when:{kind:'once',date:'2026-12-01',time:'09:30'}})],all),
  tab('Very long name and task',() => [routine('a',LONG,{task:LONG.repeat(5),runs:[run('x',1,'done',LONG.repeat(3))]})],({see}) => see('.day-now')),
  tab('Forty routines',() => Array.from({length:40},(_, n) => routine('r' + n,'Routine ' + (n + 1),{next:Date.now() + (n + 1) * HOUR})),all),
  tab('Routine is being paused',some,async stage => {await all(stage);await stage.press('.set-row [data-act=turn]');await stage.pause(300)},{more:waits}),
  tab('Routine was not paused',some,async stage => {await all(stage);await stage.press('.set-row [data-act=turn]');await stage.see(['#toast','The disk is full'])},{more:refuses}),
  page('has runs',{}),
  page('has not run yet',{runs:[]}),
  page('more runs than fit',{runs:Array.from({length:30},(_, n) => run('m' + n,n * 24 + 1,n % 7 === 3 ? 'failed' : 'done','Nothing important.'))}),
  page('own model and a clean start',{clean:true,model:'openai/gpt-6.3',level:'high',tell:'all',when:HOURLY}),
  page('runs now',{runs:live('running')}),
  page('needs you',{runs:live('waiting')}),
  page('paused after failures',{paused:'failures',failures:3,next:null}),
  page('the clown made it',{edit:{at:Date.now() - DAY,reason:'You asked for the post each morning.',before:null}}),
  page('the clown changed it',{edit:{at:Date.now() - 2 * HOUR,reason:'The post comes later now.',before:{name:'Morning post',task:'Read the new letters and tell me what is important.',when:{...WEEKDAYS,time:'07:00'},tell:'important',clean:false,model:null,level:null}}}),
  page('question before it is deleted',{},async ({press,see}) => {await press('[data-act=delete]');await see('.page-ask')}),
  page('did not start',{},async ({press,see}) => {await press('[data-act=run]');await see(['#toast','The disk is full'])},refuses),
  page('is being started',{},async ({press,pause}) => {await press('[data-act=run]');await pause(300)},waits),
  page('change in the chat',{},async ({press,pause}) => {await press('[data-act=tell]');await pause(300)}),
  {name:'Results of routines in the chat',world:() => {
    const result = (id, state, more) => ({id,timestamp:new Date(Date.now() - HOUR).toISOString(),customType:'routine-result',data:{routine:'post',name:'Morning post',run:id,agent:'pi',session:null,state,important:false,text:'Nothing important.',...more}});
    const own = world(some());
    return {...own,talks:{mail:[{from_user:true,text:'Look after my letters.',time:new Date(Date.now() - DAY).toISOString()},{from_user:false,text:'I read them each morning.',time:new Date(Date.now() - DAY + 9000).toISOString()}]},
      host:{...own.host,keptEntries:{mail:[result('p1','done',{important:true,text:'The **tax office** wants the form until Friday.'}),result('p2','done'),result('p3','failed',{text:'The mail server did not answer.'}),result('p4','waiting',{text:'May I delete the old letters?'})]}}};
  },open:({see}) => see(['button','Open the routine Morning post'])},
  ...[['What a clown sees'],['Clown without the personal memory and a project',{personal_memory:false,closed_projects:['project-Family']}],['What a clown sees was not stored',undefined,true]].map(([name,about,fails]) => ({name,
    world() {
      return world([],({op,request}) => window.isFull && op === 'list' && request.path.startsWith('/clowns') && request.method !== 'GET' ? {result:{status:500,body:{error:'The disk is full'}}} : undefined,about);
    },
    async open({press,see}) {
      await press(['button','Settings of this chat']);
      await see(['.clown-projects','Family']);
      if (!fails) return;
      // The window writes this fault to the console too, which is right here.
      for (const {contentWindow} of document.querySelectorAll('iframe')) contentWindow.console.error = () => {};
      window.isFull = true;
      await press('.clown-sight input');
      await see(['.clown-sight .is-bad','The disk is full']);
    }}))
]};
