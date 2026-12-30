// The subagents that the agent of this chat starts itself. Each one works in a session of its own, which only the agent
// writes to. The chat hears of it from the session of the agent, so this part follows the other one too. The step with
// the list is made again from what is known here after each change, because a replay puts other steps into the turns.
const createReader = require('real/reader');

const TIME = 'app.circus/time';
// What stays in the settings of the chat: the history of Circus Core has the work of a subagent, but not what it was for.
const MOST_KEPT = 100,LONGEST_TASK = 2000;
const ENDS = {cancelled:'stopped',error:'failed',refusal:'failed'};
const FAILED = {error:'The agent stopped with an error',refusal:'The model refused to continue'};

const isRunning = ({state}) => state === 'works' || state === 'asks';
const isOver = ({state}) => ['done','failed','stopped'].includes(state);
const textOf = content => [content ?? []].flat().map(({text}) => text ?? '').join('');
const nameOf = ({title}) => title?.trim() || 'Subagent';
const clockText = at => new Date(at).toTimeString().slice(0,8);
const itemsOf = turn => [...turn.tools.filter(({subagents}) => !subagents),...turn.thoughts,...turn.responses];
// What the last work of a subagent said at its end.
const lastAnswer = ({turns}) => turns.at(-1)?.responses.at(-1)?.text.trim() ?? '';

/**
 * saved: what save() returned in the page before this one. conversation: that of the chat, see conversation.js.
 * options: what a reader gets, see reader.js. link: {follow(session, take), page(session, before), history(session)}.
 * changed(): the chat must draw. kept(): what save() returns changed.
 */
module.exports = function createSubagents({saved = [],conversation,options,link,changed,kept}) {
  // A subagent of another subagent has a parent. The others belong to the agent of the chat.
  const children = new Map(),messages = new Map(),steps = new Map(),unfollow = new Map();
  let now = Date.now(),behind = 0,replay,isPast = false,known;
  for (const own of saved) children.set(own.id,{...own,reader:createReader(options),isWhole:false});

  // The agent tells again what was before. Only what our history has can tell when that was.
  const isTold = () => replay !== undefined;
  const timeOf = update => {
    const own = update._meta?.[TIME];
    return own ? Date.parse(own) : isTold() ? undefined : now;
  };
  const feed = (child, update) => child.reader.take({time:new Date(now).toISOString(),direction:'from_agent',message:{method:'session/update',params:{sessionId:child.id,update}}});

  function announce({sessionId,title,description,capabilities,state,...update}, parent) {
    let child = children.get(sessionId);
    const at = timeOf(update);
    if (!child) {
      // A new one has said nothing yet, so all of its work comes here.
      child = {id:sessionId,parent,at,reader:createReader(options),isWhole:!isTold() && !isPast};
      if (child.isWhole && parent === undefined) child.turn = conversation.turns.at(-1);
      children.set(sessionId,child);
    }
    follow(child);
    for (const [name,value] of Object.entries({title,description,capabilities})) if (value !== undefined) child[name] = value ?? undefined;
    if (state === undefined) return;
    setState(child,state ?? {},at);
    if (child.isWhole && !isTold()) feed(child,{sessionUpdate:'state_update',...(isRunning(child) ? {state:'running'} : {...state,state:'idle'})});
  }
  function setState(child, {state,stopReason,error}, at) {
    if (['running','requires_action'].includes(state)) {
      // A replay tells how it was, and nobody knows whether that work goes on.
      if (isTold()) child.state ??= 'unknown';
      else {
        if (!isRunning(child) || child.began === undefined) Object.assign(child,{began:at,end:undefined,reason:undefined,result:undefined});
        child.state = state === 'running' ? 'works' : 'asks';
      }
    } else if (state === 'idle') {
      // The session and its parent tell the same end, and only one of them can know the reason.
      if (isOver(child) && !stopReason) return;
      const next = ENDS[stopReason] ?? 'done';
      Object.assign(child,{state:next,end:child.end ?? at,reason:next === 'failed' ? error?.message || child.reason || FAILED[stopReason] : undefined});
    } else if (!isOver(child)) child.state = 'unknown';
  }

  // Both sessions have the same message. The first one can come without its text.
  function takeMessage({messageId,senderSessionId,recipientSessionId,content}, isPart) {
    if (!messages.has(messageId)) messages.set(messageId,{id:messageId,text:''});
    const own = messages.get(messageId),text = textOf(content);
    own.from ??= senderSessionId;
    own.to ??= recipientSessionId;
    if (content) own.text = isPart ? own.text + text : text;
    const from = children.get(own.from),to = children.get(own.to);
    if (!own.text) return;
    // What a subagent tells the one that started it is its result. All else is work for the one that gets it.
    if (to && from?.parent !== to.id) giveTask(to,own);
    else if (from) from.result = own.text;
  }
  function giveTask(child, own) {
    child.taskId ??= child.task === undefined ? own.id : 'earlier';
    if (child.taskId === own.id) child.task = own.text;
    if (!child.isWhole || isTold()) return;
    const [first] = child.reader.turns;
    // The work can begin before its task comes.
    if (!own.turn && first?.user === '' && child.reader.turns.length === 1) own.turn = first;
    if (own.turn) own.turn.user = own.text;
    else {
      feed(child,{sessionUpdate:'user_message',messageId:own.id,content:[{type:'text',text:own.text}]});
      own.turn = child.reader.turns.at(-1);
    }
  }
  const updates = {
    'subagent_update':announce,
    'session_message':update => takeMessage(update,false),
    'session_message_chunk':update => takeMessage(update,true)
  };

  // The clock of another machine can be wrong by minutes.
  function hear({time}) {
    now = Date.parse(time);
    if (!isPast) behind = Date.now() - now;
  }
  /** A line of the session of the agent, after the conversation has read it. */
  function take(line) {
    const {direction,message} = line,update = message?.params?.update;
    hear(line);
    if (direction === 'to_agent') {
      if (message.params?.replayFrom) replay = message.id;
      // The user answered the request of a subagent.
      if (!message.method) for (const {reader} of children.values()) if (reader.request) reader.take(line);
      return;
    }
    if (message && !message.method && message.id === replay || update?.sessionUpdate === 'replay_complete') endReplay();
    // The agent went back to before the start of these.
    if (update?.sessionUpdate === 'session_rewound') {
      for (const {id,parent,turn} of children.values()) if (parent === undefined && turn && !conversation.turns.includes(turn)) forget(id);
    }
    updates[update?.sessionUpdate]?.(update);
  }
  function endReplay() {
    replay = undefined;
    // Their work in our history tells where they stand in the chat.
    for (const child of children.values()) if (child.at === undefined) load(child);
  }
  function takeOwn(child, line) {
    const {direction,message} = line,update = message?.params?.update,kind = update?.sessionUpdate;
    hear(line);
    if (!isTold() && !updates[kind]) child.late?.push(line);
    if (updates[kind]) updates[kind](update,child.id);
    else if (update) {
      if (kind === 'state_update') setState(child,update,timeOf(update));
      // What is not here yet comes with the rest of the work, when the user opens it.
      if (child.isWhole && !isTold()) child.reader.take(line);
    } else if (message) {
      child.reader.take(line);
      // An answer, or the end of a request, which the chat shows to the user.
      if (direction === 'to_agent' || message.method?.startsWith('$/') || message.method === 'elicitation/complete') conversation.take(line);
    }
    changed();
  }
  function follow(child) {
    if (!unfollow.has(child.id)) unfollow.set(child.id,link.follow(child.id,line => takeOwn(child,line)));
  }
  function forget(id) {
    unfollow.get(id)?.();
    unfollow.delete(id);
    children.delete(id);
    for (const child of children.values()) if (child.parent === id) forget(child.id);
  }

  // Reads its work from our history. What came before the answer is in there too, and what comes after it waits.
  async function read(child) {
    const page = await link.page(child.id),reader = createReader(options),time = new Date().toISOString();
    child.late = [];
    if (page?.updates.length) {
      const asks = {method:'session/resume',params:{replayFrom:{type:'start'}}};
      reader.take({time,direction:'to_agent',message:{id:0,...asks}});
      for (const update of page.updates) reader.take({time,message:{method:'session/update',params:{update}}});
      reader.take({time,message:{id:0,result:{}}});
      for (let {before} = page; before;) {
        const older = await link.page(child.id,before);
        reader.addOlder(older);
        ({before} = older);
      }
      for (const line of child.late) reader.take(line);
    } else {
      const {lines} = await link.history(child.id);
      for (const line of lines) if (!updates[line.message?.params?.update?.sessionUpdate]) reader.take(line);
    }
    reader.readWritten();
    return reader;
  }
  /** Resolves when all of its work is here. A failure stays as its problem, and the next call tries again. */
  function load(child) {
    if (child.isWhole) return;
    child.problem = undefined;
    return child.loading ??= read(child).then(reader => {
      Object.assign(child,{reader,isWhole:true});
      const [first] = reader.turns,items = reader.turns.flatMap(itemsOf),isDated = !!first?.t;
      if (first && !first.user && child.task) first.user = child.task;
      if (isDated) {
        child.at ??= first.at;
        child.began ??= first.at;
        if (isOver(child)) child.end ??= Math.max(first.at,...items.map(({at,end}) => end ?? at));
      }
      // Nothing tells its time, so it stands in the last work.
      child.at ??= now;
      const stopReason = {failed:'error',stopped:'cancelled'}[child.state];
      feed(child,{sessionUpdate:'state_update',...(isRunning(child) ? {state:'running'} : {state:'idle',stopReason,...(child.reason && {error:{message:child.reason}})})});
    },error => {child.problem = error.message;}).finally(() => {
      child.loading = child.late = undefined;
      changed();
    });
  }

  // Those that started together stand in one step: nothing else happened in between, or an earlier one still worked.
  function groupsOf(turn, own) {
    const groups = [],others = [...turn.tools.filter(({subagents,sessions}) => !subagents && !sessions),...turn.responses];
    for (const child of own) {
      const last = groups.at(-1);
      const together = last?.some(({end}) => end === undefined || end > child.at)
        || last && !others.some(({at}) => at > last.at(-1).at && at < child.at);
      if (together) last.push(child);
      else groups.push([child]);
    }
    return groups;
  }
  function stepOf(turn, group) {
    const [{id,at}] = group,key = 'subagents-' + id,count = group.length;
    if (!steps.has(key)) steps.set(key,{agentId:key,name:'Subagents',args:'',live:false});
    const step = steps.get(key),ends = group.map(child => isRunning(child) ? now : child.end ?? at);
    // One in the background can end long after this work.
    const last = turn.working ? Infinity : Math.max(at,...itemsOf(turn).map(item => item.end ?? item.at));
    Object.assign(step,{at,t:clockText(at),subagents:group,members:group.map(child => child.id),end:Math.min(last,Math.max(at,...ends)),actions:[{
      kind:'other',name:'Subagents',words:['Started','Starting'],path:count > 1 ? count + ' subagents' : 'a subagent',
      output:group.map(child => [nameOf(child),child.task ?? child.description].filter(Boolean).join(': ')).join('\n')
    }]});
    return step;
  }
  const lookOf = ({subagents}) => JSON.stringify(subagents.map(({id,title,task,description,state,end}) => [id,title,task,description,state,end]));
  function place(turns, parent, hasOlder, redraw) {
    const placed = new Map();
    for (const child of children.values()) {
      if (child.parent !== parent || child.at === undefined) continue;
      if (!turns.includes(child.turn)) child.turn = turns.findLast(({at}) => at <= child.at) ?? (hasOlder ? undefined : turns[0]);
      if (child.turn) placed.set(child.turn,[...placed.get(child.turn) ?? [],child]);
    }
    for (const turn of turns) {
      const own = (placed.get(turn) ?? []).sort((a, b) => a.at - b.at);
      if (!own.length && !turn.tools.some(({subagents}) => subagents)) continue;
      const shown = groupsOf(turn,own).map(group => stepOf(turn,group)),gone = turn.tools.filter(step => step.subagents && !shown.includes(step));
      for (const step of gone) turn.tools.splice(turn.tools.indexOf(step),1);
      for (const step of shown) if (!turn.tools.includes(step)) turn.tools.push(step);
      // The call that started one says nothing more than the list does.
      for (const step of turn.tools) step.isStart = step.sessions?.length === 1 && !step.fail && own.some(({id,at}) => id === step.sessions[0] && step.at <= at);
      const look = shown.map(lookOf).join();
      if (turn.subagentsLook !== look && turn !== turns.at(-1)) redraw?.(turn);
      turn.subagentsLook = look;
    }
  }
  /** Puts the steps into the turns, and the requests of the subagents before the user. The chat calls it before it draws. */
  function settle() {
    // They end with the agent.
    if (conversation.exited) for (const child of children.values()) {
      if (!isRunning(child)) continue;
      child.state = 'unknown';
      if (child.isWhole) feed(child,{sessionUpdate:'state_update',state:'idle'});
    }
    place(conversation.turns,undefined,!!conversation.before,turn => conversation.redrawn.push(turn));
    for (const {id,reader,isWhole} of children.values()) {
      reader.readWritten();
      if (isWhole) place(reader.turns,id,false);
      if (reader.request) conversation.askFor(reader.request);
    }
    const next = JSON.stringify(save());
    if (known !== next) kept?.();
    known = next;
  }
  const save = () => [...children.values()].slice(-MOST_KEPT).map(({id,parent,title,description,task,state,reason,began,end,at}) =>
    ({id,parent,title,description,task:task?.slice(0,LONGEST_TASK),state,reason,began,end,at}));
  known = JSON.stringify(save());

  return {
    take,settle,save,
    /** The lines of the journal from before the chat opened. */
    takePast(lines) {
      isPast = true;
      for (const line of lines) take(line);
      isPast = false;
    },
    /** Hears those that the page before this one knew. */
    follow() { for (const child of children.values()) follow(child); },
    /** The chat has another session. */
    forget() { for (const id of [...children.keys()]) forget(id); },
    get:id => children.get(id),
    /** How long it works or worked, in ms. Undefined if nobody told it. */
    spent({began,end,...child}) {
      const until = isRunning(child) ? Date.now() - behind : end;
      return began === undefined || until === undefined ? undefined : Math.max(0,until - began);
    },
    load,
    /** How many work now for the agent of the chat. */
    working:() => [...children.values()].filter(child => child.parent === undefined && isRunning(child)).length
  };
};
Object.assign(module.exports,{isRunning,isOver,nameOf,lastAnswer});
