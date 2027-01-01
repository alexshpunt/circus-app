const {row,menu,choose,act,insist,core,LONG} = require('sidebar'),{chat,project,newChat,minutesAgo} = require('world');
const NEVER = new Promise(() => {}),HOUR = 3_600_000;
const LOOKS = [['Mail','Coral'],['Star','Violet'],['Food','Amber'],['Heart','Rose'],['Home','Teal'],['Planet','Blue']];
const clown = (id, name, agent = 'pi', more) => chat(id,name,agent,{clown:id,folder:'/home/ada/.circus/clowns/' + id,appearance:{icon:LOOKS[id.length % 6][0],color:LOOKS[id.length % 6][1]},...more});
const three = () => [clown('mail','Post clown'),clown('bills','Bills','claude'),clown('garden','Garden','codex')];
const record = ({id,name,harness}, more) => ({id,version:1,name,folder:'/home/ada/.circus/clowns/' + id,agent:harness,session:id,model:null,level:null,archived:false,icon:null,color:null,project:null,works_in:null,former:[],...more});
const routine = (id, own, name, more) => ({id,version:1,clown:own,name,task:'Read the new letters and tell me what is important.',when:{kind:'days',days:[1,2,3,4,5],time:'08:00'},tell:'important',clean:false,model:null,level:null,paused:null,failures:0,next:Date.now() + 9 * HOUR,edit:null,runs:[],...more});
const run = (id, own, state, more) => ({id,routine:own,agent:'pi',session:id,started:Date.now() - HOUR,ended:['done','failed'].includes(state) ? Date.now() - HOUR / 2 : null,state,important:false,text:null,...more});
const told = (isUser, id, text) => ({sessionUpdate:isUser ? 'user_message' : 'agent_message',messageId:id,content:[{type:'text',text}]});
/** The chat of the clown is open, and it has these messages. */
const inChat = (own = clown('mail','Post clown'), former = [], more) => ({...world([],{clowns:[record(own,{former:former.map(({harness,session}) => ({agent:harness,session}))})]}),
  list:[newChat(),{...own,...(former.length && {saved:{real:{session:own.session,former}}})}],selected:own.id,
  pages:{first:[told(true,'u1','Which letters are important today?'),told(false,'a1','Two of them: the tax office wants the report by Friday, and the bank has a new card for you.')],
    mail:[told(true,'u2','Remind me of the report on Thursday.'),told(false,'a2','I will remind you on Thursday at nine.')]},
  talks:{mail:[{from_user:true,text:'Remind me of the report on Thursday.'},{from_user:false,text:'I will remind you on Thursday at nine.'}]},...more});
/** A chat that had a conversation with its agent. */
const talked = () => ({...world(),list:[newChat(),{...chat('retry','Payment retries'),saved:{real:{session:'retry'}}},...three()]});
/** The clowns in the panel, with what Circus Core knows of them. */
const world = (clowns = three(), more = {}, extra) => ({list:[newChat(),chat('retry','Payment retries'),chat('budget','Budget','claude'),...clowns],
  host:{answerCore:core({clowns:clowns.map(one => record(one)),...more}),told:{helpers:[],closed:[],done:[]}},...extra});
/** Each clown is in the project Shop. */
const inShop = (clowns = [clown('mail','Post clown')], more, about) => ({list:[newChat(),project('Shop',[chat('retry','Payment retries'),...clowns],about),chat('budget','Budget','claude')],
  host:{answerCore:core({clowns:clowns.map(one => record(one,{project:'project-Shop',works_in:'/home/ada/shop'})),...more}),told:{helpers:[],closed:[],done:[]}}});
/** The first two questions for the clowns fail, and then Circus Core has one that the list does not have. */
function restarting() {
  let tries = 0;
  return world([],{clowns:[record(clown('mail','Post clown'))],more:({op,request}) => op === 'list' && request.path === '/clowns' && ++tries < 3 ? {error:'Circus Core restarts'} : undefined});
}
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
  panel('Circus Core has no clowns',async ({see,gone}) => {await see(row('Payment retries'));await gone(['button','New clown'])},() => world([],{clowns:undefined})),
  panel('Circus Core restarted while the window started',({see}) => see(row('Post clown')),restarting),
  panel('One clown',({see}) => see(row('Post clown')),() => world([clown('mail','Post clown')])),
  panel('Several clowns',({see}) => see(row('Garden'))),
  panel('Clowns are folded',async ({press,gone}) => {await press(row('Clowns'));await gone(row('Garden'))}),
  panel('Many clowns',({see}) => see(row('Clown 30')),() => world(Array.from({length:30},(_, n) => clown('c'.repeat(n % 6 + 1) + n,'Clown ' + (n + 1),['pi','claude','codex'][n % 3],{awake:false})))),
  panel('Very long name',({see}) => see(row(LONG)),() => world([clown('mail',LONG)])),
  panel('Clowns of each condition',async stage => {
    await insist(stage,{mail:'works',bills:'needs',garden:'failed'},'.row.s-working',['.row .word','Needs you'],['.row .word','Failed']);
  }),
  panel('Clown has an important result',({see}) => see('.row.unread'),() => world(three(),{routines:[routine('r1','mail','Morning post',{runs:[run('run1','r1','done',{important:true,text:'The tax office wrote.'})]})]})),
  panel('Clown is open',({see}) => see(['#chat .turn','Where is it']),() => world(three(),{},{selected:'mail'})),
  panel('First message to a clown that lost its agent',async ({press,type,key,see}) => {
    await press(row('Ringmaster'));
    await see('body.of-clown #input');
    await type('#input','Introduce yourself');
    await key('Enter','#input');
    await see(['#chat .turn','Introduce yourself']);
    await see(row('Ringmaster'));
  },() => world([{...clown('guide','Ringmaster',null),session:undefined}])),
  panel('Agents for the chat of a clown',async ({press,see}) => {await press('#agent');await see(['.pop.show .pop-row','Codex'])},inChat),
  panel('Clown got another agent',async ({press,see}) => {
    await press('#agent');
    await press(['.pop.show .pop-row','Codex']);
    await see(['#agent','Codex']);
    await see(['#chat .turn','Remind me of the report']);
  },inChat),
  panel('Another agent goes on in the chat of a clown',({see}) => see(['#chat .new-agent','Pi goes on from here']),
    () => inChat(undefined,[{harness:'claude',session:'first'}])),
  panel('Clown works and keeps its agent',async stage => {
    await insist(stage,{mail:'works'},'#agent:disabled');
  },inChat),
  panel('Menu of a clown',stage => menu(stage,'Post clown')),
  panel('Menu of a chat that can become a clown',async stage => {await stage.see(row('Post clown'));await menu(stage,'Payment retries');await stage.see(['.sidebar-menu.show button','Make Clown'])},talked),
  panel('Make a chat a clown',async stage => {await stage.see(row('Post clown'));await choose(stage,'Payment retries','Make Clown');await stage.see('dialog[open] #new-name')},talked),
  panel('Circus Core does not make a clown of a chat',async stage => {
    await stage.see(row('Post clown'));
    await choose(stage,'Payment retries','Make Clown');
    await stage.press(['dialog button','Make Clown']);
    await stage.see(['dialog #validation','The disk is full']);
  },talked),
  panel('Clown got new colors',async stage => {await choose(stage,'Post clown','New Clown Colors');await stage.pause(300)}),
  panel('Clown went to the archive',async stage => {await choose(stage,'Garden','Archive');await stage.see(row('Archive'))},
    () => world([...three().slice(0,2),clown('garden','Garden','codex',{awake:false})])),
  panel('Question before a clown with a routine goes to the archive',async stage => {await stage.pause(5000);await choose(stage,'Post clown','Archive');await stage.see(['.confirm','does not start until you restore it'])},
    () => world(three(),{routines:[routine('r1','mail','Morning post')]})),
  panel('Question before a clown at work goes to the archive',async stage => {
    await insist(stage,{mail:'works'},'.row.s-working');
    await choose(stage,'Post clown','Archive');
    await stage.see(['.confirm','do not start']);
  },() => world(three(),{routines:[routine('r1','mail','Morning post'),routine('r2','mail','Evening post')]})),
  panel('Question before a clown is deleted',async stage => {await stage.pause(5000);await choose(stage,'Post clown','Delete');await stage.see(['.confirm','The folder with its notes stays'])}),
  panel('Question before a clown with a routine is deleted',async stage => {await stage.pause(5000);await choose(stage,'Post clown','Delete');await stage.see(['.confirm','its routines'])},
    () => world(three(),{routines:[routine('r1','mail','Morning post')]})),
  panel('Routine runs now',({see}) => see(['.fold','1 helper of Post clown']),() => world(three(),{routines:[routine('r1','mail','Morning post',{runs:[run('run1','r1','running')]})]})),
  panel('Runs under a clown',async ({press,see}) => {await press(['.fold','2 helpers of Post clown']);await see(row('Morning post'))},
    () => world(three(),{routines:[routine('r1','mail','Morning post',{runs:[run('run1','r1','running')]}),routine('r2','mail','Clean the inbox',{runs:[run('run2','r2','failed',{text:'The mail server did not answer.'})]})]})),
  panel('Run is open',async ({press,see}) => {await press(['.fold','1 helper of Post clown']);await press(row('Morning post'));await see(['#chatOrigin button','Post clown'])},
    () => world(three(),{routines:[routine('r1','mail','Morning post',{runs:[run('run1','r1','running')]})]})),
  panel('Routine is paused after failures',({see}) => see(['.row .word','Needs you']),() => world(three(),{routines:[routine('r1','mail','Morning post',{paused:'failures',failures:3,next:null})]})),
  panel('Clown in a project',({see}) => see(row('Post clown')),inShop),
  panel('Menu of a project with New Clown',async stage => {await menu(stage,'Shop');await stage.see(['button','New Clown'])},inShop),
  panel('Menu of a project on another computer',async stage => {await menu(stage,'Shop');await stage.see(['button','New Clown'])},() => inShop(undefined,{},{lastLaunch:{machine:'studio',folder:'/srv/shop'}})),
  panel('New clown in a project',async stage => {await choose(stage,'Shop','New Clown');await stage.see(['dialog[open]','New clown in Shop'])},inShop),
  panel('Question before a project with the routine of a clown goes to the archive',async stage => {await stage.pause(5000);await choose(stage,'Shop','Archive');await stage.see(['.confirm','A routine of its clowns does not start'])},
    () => inShop(undefined,{routines:[routine('r1','mail','Morning post')]})),
  panel('Question before a project with the routines of a clown goes to the archive',async stage => {await stage.pause(5000);await choose(stage,'Shop','Archive');await stage.see(['.confirm','2 routines of its clowns do not start'])},
    () => inShop(undefined,{routines:[routine('r1','mail','Morning post'),routine('r2','mail','Evening post')]})),
  panel('Question before a project with the routine of a clown is deleted',async stage => {await stage.pause(5000);await choose(stage,'Shop','Delete');await stage.see(['.confirm','The routines of its clowns go too'])},
    () => inShop(undefined,{routines:[routine('r1','mail','Morning post')]})),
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
