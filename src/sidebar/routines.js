// The runs of the routines in the sidebar, and what the chat of a clown shows of its routines. A run is a chat of its own
// under the clown. A finished one has no row, and the history opens it.
const createRoutines = require('clowns/routines');
const routineWatchers = new Set();
// What each window shows only once, so that a chat that the user deleted does not come back.
const shownRuns = new Set();
let routines,runSample;
const routinesOf = item => isClown(item) && routines?.of(item.clown) || [];
const pausedByFailures = item => routinesOf(item).find(({paused}) => paused === 'failures');
const activeRoutines = item => routinesOf(item).filter(({paused}) => !paused).length;
const isRun = chat => !!ownerOf(chat)?.clown && !!routines?.runs().some(({id,session}) => id === chat.id || session && session === shell.sessionOf(chat)?.session);
/** The end of the last run that called its result important, in the form of the times of the host. */
function importantTime(item) {
  const times = routinesOf(item).flatMap(({runs}) => runs).filter(({important,ended}) => important && ended).map(({ended}) => ended);
  return times.length ? new Date(Math.max(...times)).toISOString() : '';
}

function startRoutines(ask, sample) {
  runSample = sample;
  routines = createRoutines({ask,changed() {
    showRuns();
    for (const item of everyClown()) if (!shell.isReal(item) || doneTimes(item)) followDone(item);
    readChat();
    tellRoutines({});
  }});
}
const readRoutines = () => routines.read().catch(error => {if (error.status) console.error('The routines were not read:',error)});
/** news: {show: the ID of a clown, routine} opens the tab, {result, clown} is a row of the prototype. */
function tellRoutines(news) {
  for (const run of routineWatchers) run(news);
}
/** Gives each run that goes on or failed its row. The host closes the chat of a finished run, and that takes its row away. */
function showRuns() {
  const closed = closedHere();
  // The host did not name its closed chats yet. It does so right after the connection.
  if (!closed || !routines) return;
  const fresh = [];
  for (const clown of everyClown()) for (const {name,runs} of routinesOf(clown)) for (const run of runs) {
    const {id,agent,session,state} = run;
    if (state === 'done' || !session && (!runSample || state === 'opening') || shownRuns.has(id)) continue;
    // The row has the ID of the run, so two windows never add it twice.
    if (get(id) || session && (closed.has(session) || withSession({agent,session}))) continue;
    shownRuns.add(id);
    const stored = {title:name,real:{session},state:{harness:agent,folder:clown.path}};
    const chat = topic(name,clown.path,{id,harness:agent,...(session ? {stored} : {history:runSample(run)})});
    if (runSample) chat.agent = agentOf(chat.history.at(-1));
    attachUnder(clown,chat);
    fresh.push(chat);
  }
  if (!fresh.length) return;
  render();
  openLater(fresh.filter(shell.isReal));
}
async function openRun(clown, {id,agent,session,routine}) {
  const row = get(id);
  if (row && !row.gone) return requestTopic(row);
  const {name,runs} = routines.get(routine) ?? {};
  if (session) return openFound(await chatOfSession({agent,session,name}));
  const run = runs?.find(run => run.id === id);
  if (run && runSample) selectTopic(attach(clown,topic(name,clown.path,{id,harness:agent,history:runSample(run)})));
}
function showRoutines(clown, routine) {
  requestTopic(clown);
  inChat(clown,() => setTimeout(() => tellRoutines({show:clown.id,routine})));
}
/** The ID of a row in Circus Core. */
const coreIdOf = id => state.root.shared?.pairs?.find(([own]) => own === id)?.[1] ?? id;
/** The private projects of the list, also those in the archive. depth: how many private projects are around one. */
const privateRows = (place = state.root, depth = 0) => place.children.filter(({type,gone}) => type !== 'topic' && !gone)
  .flatMap(project => [...project.private ? [{project,depth}] : [],...privateRows(project,depth + !!project.private)]);
/** Which private projects a clown sees, and if it sees the personal memory. Nothing with a Circus Core from before this choice. */
function sightOf(item) {
  const record = clowns?.records().find(({id}) => id === item?.clown);
  // In a project it sees what each agent there sees.
  if (!record?.closed_projects || record.project) return null;
  const isClosed = project => record.closed_projects.includes(coreIdOf(project.id));
  return {personal:record.personal_memory,projects:privateRows().map(({project,depth}) => ({id:project.id,name:project.name,depth,isOpen:!isClosed(project),
    // Who does not see a project sees nothing in it.
    around:ancestors(project).find(place => place.private && isClosed(place))?.name}))};
}
/** What the chat of a clown asks for. id: of its row. The actions reject with the reason. */
const routineParts = {
  schedule:require('clowns/schedule'),isLive:createRoutines.isLive,liveRun:createRoutines.liveRun,changedParts:createRoutines.changedParts,
  of(id) {
    const item = get(id);
    return item && isClown(item) ? {name:item.name,agent:item.harness,isAway:!!item.parked,routines:routinesOf(item)} : null;
  },
  sight:id => sightOf(get(id)),
  /** What a clown that comes with Circus says before the first message. Nothing for the others. */
  greeting(id) {
    const item = get(id),greeting = item && builtInOf(item)?.greeting;
    return greeting && {name:item.name,text:greeting};
  },
  /** project: the ID of its row, or none for the personal memory. */
  see:(id, project, isOpen) => clowns.see(get(id).clown,{project:project && coreIdOf(project),isOpen}),
  watch(run) {
    routineWatchers.add(run);
    return () => routineWatchers.delete(run);
  },
  pending:id => routines.pending(id),
  turn:(id, on) => routines.turn(id,on),
  start:id => routines.start(id),
  undo:id => routines.undo(id),
  remove:id => routines.remove(id),
  open:(id, run) => openRun(get(id),run),
  isRun:id => isRun(get(id))
};
