// What the states of the list of chats share: the places of the sidebar, the work of the agents and the answers of Circus Core.
const {minutesAgo,chat,project,newChat,text} = require('world');

const {find} = require('user');
const bar = () => find('#projects')[0].shadowRoot;
const row = name => ['.row .primary',name];
/** A chat with a session shows × only after its agent is there. Before that, the window does not know what the agent does. */
const rested = ({until}, ...names) => until(() => names.every(name => [...bar().querySelectorAll('.row.topic')]
  .some(own => own.querySelector('.name').textContent === name && own.querySelector('[data-action=park]'))),'the agents of ' + names.join(', '));
const menu = async ({pressRight,see}, name) => {
  await pressRight(row(name));
  await see('.sidebar-menu.show');
};
const choose = async (stage, name, action) => {
  await menu(stage,name);
  await stage.press(['.sidebar-menu.show button',action]);
};

// What an agent that stopped waits for, as the commands that still run. An agent can tell a terminal without its command.
const WAITS = {waits:['npm run build'],waitsForTwo:['npm run build','npm test'],waitsForUnknown:['']};
/** What the agents of these sessions do: works, needs, failed, limited, silent or one of WAITS. */
function act({host,work,step}, states) {
  for (const [session,state] of Object.entries(states)) {
    if (state === 'silent') {
      const tell = (update, time = minutesAgo(12)) => host.fromApp({type:'agents',message:{op:'line',agent:'pi',session,line:{time,agent:'pi',direction:'from_agent',message:{method:'session/update',params:{sessionId:session,update}}}}});
      tell({sessionUpdate:'user_message',messageId:'work',content:text('Run the tests')});
      tell({sessionUpdate:'state_update',state:'running'});
      // The window takes the time from the last line, and this one is no news of the agent.
      tell({sessionUpdate:'session_info_update'},new Date().toISOString());
      continue;
    }
    work(session);
    if (WAITS[state]) {
      const background = WAITS[state].map((_, at) => ({type:'terminal',terminalId:`build-${session}-${at}`}));
      for (const [at,command] of WAITS[state].entries()) host.tell(session,{sessionUpdate:'terminal_update',terminalId:background[at].terminalId,...(command && {command})});
      host.tell(session,{sessionUpdate:'state_update',state:'idle',stopReason:'end_turn',background});
      continue;
    }
    step(session,{toolCallId:'c1',name:'bash',kind:'execute',status:'in_progress',rawInput:{command:'npm test'}});
    if (state === 'needs') host.ask(session,{id:'ask-' + session,method:'session/request_permission',params:{sessionId:session,title:'Allow this command?',
      options:[{optionId:'no',name:'Deny',kind:'reject_once'},{optionId:'yes',name:'Allow',kind:'allow_once'}],subject:{type:'command',command:'npm install left-pad'}}});
    if (state === 'failed') host.tell(session,{sessionUpdate:'state_update',state:'idle',stopReason:'error',error:{code:-32603,message:'The model is overloaded.'}});
  }
}
/**
 * The same for chats that show no × when their agents are there, such as folded ones and clowns: again and again until the place
 * is on the screen, because a window reads nothing of an agent before it is connected.
 */
async function insist(stage, states, ...places) {
  const isThere = () => places.every(place => stage.find(place).length);
  for (let n = 0; n < 12 && !isThere(); n++) {
    act(stage,states);
    await stage.pause(1500);
  }
  for (const place of places) await stage.see(place);
}
/** A press that moves with the button down. to: [selector, text]. at: the place in the target from its top, 0 to 1. */
async function drag({see,pause}, from, to, at = .5) {
  const source = await see(from),target = await see(to),nav = bar().querySelector('nav');
  const center = (element, part = .5) => {
    const {left,top,width,height} = element.getBoundingClientRect();
    return [left + Math.min(width / 2,120),top + height * part];
  };
  const send = (element, type, [clientX,clientY]) => element.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,composed:true,button:0,buttons:1,pointerId:1,pointerType:'mouse',isPrimary:true,clientX,clientY}));
  const [x,y] = center(source);
  send(source,'pointerdown',[x,y]);
  send(nav,'pointermove',[x + 8,y + 8]);
  send(nav,'pointermove',center(target,at));
  await pause(100);
  return drop => send(nav,drop ? 'pointerup' : 'pointercancel',center(target,at));
}

/**
 * window.answerCore for a state: what Circus Core tells. closed: the closed chats, sizes, clowns, routines, sessions: by the
 * agent, hits: found messages by the session, terminals: {address: session}, started: {address: ID}, the terminals of the
 * user. more(message) comes first and has the same answers as the hook.
 */
function core({closed = [],clowns,routines = [],open = [],hits = {},terminals = {},started = {},more} = {}) {
  const about = {list:'list',generation:'first',rev:1},rows = new Map(),removed = [];
  // A routine of a state has its times in milliseconds, and Circus Core tells them as text.
  const time = value => value == null ? null : new Date(value).toISOString();
  const told = routines.map(one => ({...one,next:time(one.next),edit:one.edit && {...one.edit,at:time(one.edit.at)},runs:one.runs.map(run => ({...run,started:time(run.started),ended:time(run.ended)}))}));
  const ok = body => ({result:{status:200,body}}),fault = (status, error) => ({result:{status,body:{error}}});
  function changeClown({path,body}) {
    const clown = clowns?.find(({id}) => id === path.split(/[/?]/)[2]);
    return clown ? ok(Object.assign(clown,body?.changes,{version:clown.version + 1})) : fault(404,'Not found');
  }
  function list({method,path,body}) {
    if (method === 'GET') return ok({...about,rows:[...rows.values()],parts:[],removed,imports:[]});
    about.rev++;
    if (path === '/list/imports') {
      const count = new Map();
      for (const {id,parent = null,...own} of body.rows) {
        count.set(parent,(count.get(parent) ?? 0) + 1);
        rows.set(id,{fields:{},identity:null,...own,id,parent,position:count.get(parent),rev:about.rev});
      }
      return ok({...about,ids:Object.fromEntries(body.rows.map(({id}) => [id,id])),conflicts:[]});
    }
    const inside = parent => [...rows.values()].filter(one => one.parent === parent).sort((a, b) => a.position - b.position);
    const place = (parent, before) => {
      const others = inside(parent),at = others.findIndex(({id}) => id === before);
      return at < 0 ? (others.at(-1)?.position ?? 0) + 1 : ((others[at - 1]?.position ?? others[at].position - 2) + others[at].position) / 2;
    };
    const take = ({op,id,parent = null,before,fields = {},...own}) => {
      const row = rows.get(id),rev = about.rev;
      if (op === 'add') rows.set(id,{identity:null,...own,id,parent,position:place(parent,before),fields,rev});
      if (op === 'set' && row) rows.set(id,{...row,fields:Object.fromEntries(Object.entries({...row.fields,...fields}).filter(([,value]) => value !== null)),rev});
      if (op === 'move' && row) rows.set(id,{...row,parent,position:place(parent,before),rev});
      if (op === 'remove' && rows.delete(id)) removed.push(id);
      return op === 'add' ? {id} : {};
    };
    return ok({...about,results:(body.changes ?? []).map(take)});
  }
  return message => {
    const own = more?.(message);
    if (own) return own;
    const {op,request,search,terminal} = message;
    if (op === 'closed_chats') return {result:closed};
    if (op === 'open_sessions') return {result:open};
    if (op === 'chat_in') return terminals[terminal] ? {result:{agent:'pi',session:terminals[terminal],title:null}} : {error:'The terminal is gone'};
    if (op === 'shell_at') return started[terminal] ? {result:started[terminal]} : {error:'The terminal is gone'};
    if (op === 'search') return {result:search.sessions.filter(({session}) => hits[session]).map(({agent,session}) =>
      ({agent,session,count:hits[session].length,places:hits[session].length,hits:hits[session].slice(0,search.limit).map(([from,quote], index) => ({id:'m' + index,from,quote,time:minutesAgo(60 * (index + 1))}))}))};
    if (op !== 'list') return;
    if (request.path.startsWith('/list')) return list(request);
    if (request.path.startsWith('/clowns')) return !clowns ? fault(404,'Not found') : request.method === 'GET' ? ok(clowns) : request.method === 'POST' ? fault(500,'The disk is full') : changeClown(request);
    if (request.path.startsWith('/routines')) return ok(told);
    if (request.path.startsWith('/chats/closed/sizes')) return ok([]);
    if (request.path.startsWith('/chats')) return ok(request.path.startsWith('/chats/forks') ? [] : {});
  };
}

const LONG = 'Why does the import of the supplier price list stop after 5,000 rows, and can it go on from the last good row?';
const said = (session, agent = 'pi') => ({agent,session});
/** The chats of a day: one of each kind in two projects. */
const busyDay = () => [newChat(),
  project('Shop',[chat('retry','Payment retries'),chat('budget','Budget','claude'),chat('import','Price import'),chat('search','Search of cakes','codex')],{appearance:{icon:'Planet',color:'Violet'}}),
  project('Website',[chat('landing','Landing page'),chat('fonts','Fonts','claude')],{appearance:{icon:'Megaphone',color:'Teal'}}),
  chat('tiles','Bathroom tiles','codex'),chat('tax','Tax return')];
module.exports = {bar,row,rested,menu,choose,act,insist,drag,core,LONG,said,busyDay};
