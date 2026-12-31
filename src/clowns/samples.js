// Stands in for the clowns and the routines of Circus Core in the prototype. They go with the page.
const HOUR = 3_600_000,MINUTE = 60_000,RUN_MS = 1500;
const EVERY_DAY = [0,1,2,3,4,5,6],WORKDAYS = [1,2,3,4,5];
const DIGEST = 'Three mails wait for an answer.\n\n- **Mara** asks for the numbers of December.\n- **Theo** wants to move the call to Friday.\n- The invoice of the print shop is due tomorrow.';

// ends: how each start of the routine ends. runs: [hours ago, state, text, important].
const ROUTINES = [
  {name:'Morning digest',task:'Read the new mail and tell me what needs an answer today.',when:{kind:'days',days:WORKDAYS,time:'08:00'},inHours:14,ends:['done',DIGEST],runs:[[10,'done',DIGEST],[34,'done','Nothing waits for you.']]},
  {name:'Watch the shop',task:'Look at the orders of the last hour. Tell me only what I must decide.',when:{kind:'every',count:1,unit:'hours'},tell:'important',inHours:0.6,ends:['done','A customer wants to cancel an order of 40 lamps. Shall I accept it?',true],
    runs:[[0.4,'done','Two new orders, both paid.'],[1.4,'done','No new orders.'],[2.4,'done','One new order.'],[3.4,'done','The stock of the red lamp is at zero, and four people ordered it.',true]],
    edit:{hoursAgo:3,reason:'You said that every half an hour is too much.',before:{when:{kind:'every',count:30,unit:'minutes'}}}},
  {name:'Check the backups',task:'Check that the backup of last night is complete, and restore one file as a test.',when:{kind:'days',days:EVERY_DAY,time:'22:00'},tell:'failures',clean:true,inHours:9,failures:2,ends:['failed','The disk with the backups is not connected.'],
    runs:[[15,'failed','The disk with the backups is not connected.'],[39,'failed','The disk with the backups is not connected.']]},
  {name:'Pay the invoices',task:'Prepare the payments of this week and ask me before you send them.',when:{kind:'days',days:[5],time:'15:00'},inHours:50,ends:['waiting','Shall I pay these three invoices?'],runs:[]},
  {name:'Notes for Monday',task:'Collect the open points of last week from the notes.',when:{kind:'days',days:[1],time:'08:30'},inHours:70,ends:['done','The notes have five open points.'],runs:[],edit:{hoursAgo:20,reason:'You asked for this on the last three Mondays.',before:null}},
  {name:'Remind me of the passport',task:'Remind me to collect the passport.',when:{kind:'once',date:'2027-01-04',time:'09:00'},paused:'over',runs:[[20,'done','Your passport is ready. The office closes at 16:00.']]},
  {name:'Old newsletter',task:'Collect links for the newsletter.',when:{kind:'days',days:[3],time:'10:00'},paused:'user',runs:[]}
];
const iso = ms => new Date(ms).toISOString();
const newRun = (routine, agent, started) => ({id:crypto.randomUUID(),routine,agent,session:null,started:iso(started),ended:null,state:'opening',important:false,text:null});

/** changed(): the routines are others. tell(clown, result): a run ended, and its row belongs into the chat of the clown. */
module.exports = ({changed,tell}) => {
  const clowns = new Map(),routines = new Map(),endings = new Map();
  function addRoutines({id:clown,agent}) {
    const now = Date.now();
    for (const {runs,edit,inHours,ends,...about} of ROUTINES) {
      const id = crypto.randomUUID(),routine = {id,version:1,clown,tell:'all',clean:false,model:null,level:null,paused:null,failures:0,...about,next:inHours ? iso(now + inHours * HOUR) : null,edit:null};
      const {hoursAgo,before,...why} = edit ?? {};
      if (edit) routine.edit = {...why,at:iso(now - hoursAgo * HOUR),before:before && {...routine,...before}};
      routine.runs = runs.map(([hours,state,text,important = false]) => ({...newRun(id,agent,now - hours * HOUR - MINUTE),ended:iso(now - hours * HOUR),state,text,important}));
      routines.set(id,routine);
      endings.set(id,ends);
    }
  }
  function start(routine) {
    const run = newRun(routine.id,clowns.get(routine.clown).agent,Date.now()),[state,text,important = false] = endings.get(routine.id);
    routine.runs.unshift(run);
    setTimeout(() => {
      Object.assign(run,{state,text,important,ended:state === 'waiting' ? null : iso(Date.now())});
      routine.failures = state === 'failed' ? routine.failures + 1 : 0;
      if (routine.failures >= 3) Object.assign(routine,{paused:'failures',next:null});
      const isTold = state === 'failed' || state === 'waiting' || routine.tell === 'all' || important && routine.tell === 'important';
      if (isTold) tell(routine.clown,{...run,run:run.id,name:routine.name});
      changed();
    },RUN_MS);
  }
  function askRoutines(method, [id,act], body) {
    if (method === 'GET') return [...routines.values()];
    const routine = routines.get(id);
    if (act === 'run') return start(routine);
    if (method === 'DELETE') return void routines.delete(id);
    if (act === 'undo') Object.assign(routine,routine.edit.before,{edit:null,runs:routine.runs});
    else Object.assign(routine,{paused:body.on ? null : 'user',failures:0,next:body.on ? iso(Date.now() + 5 * HOUR) : null});
    routine.version++;
  }
  async function ask({method,path,body}) {
    const [,kind,...rest] = path.split('?')[0].split('/'),[id] = rest;
    if (kind === 'routines') return {status:200,body:structuredClone(askRoutines(method,rest,body))};
    if (method === 'GET') return {status:200,body:[...clowns.values()]};
    const built_in = id === 'built-in' ? rest[1] : null,there = built_in && [...clowns.values()].find(clown => clown.built_in === built_in);
    if (there) return {status:200,body:there};
    if (method === 'DELETE') {
      for (const {id:routine,clown} of routines.values()) if (clown === id) routines.delete(routine);
      return {status:clowns.delete(id) ? 204 : 404};
    }
    const {task,...about} = method === 'PATCH' ? body.changes : body,known = clowns.get(id);
    const clown = known ? {...known,...about,version:known.version + 1}
      : {id:crypto.randomUUID(),version:1,folder:'~/.circus/clowns/' + about.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-'),archived:false,closed_projects:[],personal_memory:true,project:null,works_in:null,built_in,...about};
    clowns.set(clown.id,clown);
    if (!known) {
      if (!built_in) addRoutines(clown);
      setTimeout(changed);
    }
    return {status:200,body:clown};
  }
  /** What the chat of a run has. */
  function historyOf({routine,at,state,text}) {
    const time = new Date(at).toTimeString().slice(0,8),{task} = routines.get(routine);
    return [{t:time,past:true,user:task,tools:[],...(state === 'failed' ? {fault:'exit',reason:text} : state === 'waiting' ? {waits:{text,answers:['Yes','Not now']}} : {responses:[{rt:time,text:text ?? ''}]})}];
  }
  return {ask,historyOf};
};
