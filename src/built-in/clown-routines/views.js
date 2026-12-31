// The two views of the routines: the timeline, and the whole set. Each one gets the tools of the tab and returns elements.
const {create,button} = require('./dom');
const capital = text => text.replace(/^./,letter => letter.toUpperCase());
const titleOf = (name, note, className = '') => create('span',{className:'day-title'},create('b',{textContent:name}),...note ? [create('small',{className,textContent:note})] : []);
const textOf = text => create('span',{className:'day-text',textContent:text});

/** What the timeline has of a routine: its runs since yesterday, the one that goes on, and the next start. */
function eventsOf(routine, {now,store:{isLive,liveRun,schedule:{dayStart}},isAway,folds}) {
  const {id,runs,when,next,paused} = routine,events = [],quiet = {};
  for (const [n,run] of runs.entries()) {
    if (isLive(run) || dayStart(run.at) < dayStart(dayStart(now) - 1)) continue;
    // A routine that runs all day fills the list. So its quiet runs of one day are one row.
    const isQuiet = n > 0 && when.kind === 'every' && run.state === 'done' && !run.important;
    if (isQuiet) (quiet[id + ' ' + dayStart(run.at)] ??= []).push(run);
    else events.push({at:run.at,routine,run,key:run.id});
  }
  for (const [key,some] of Object.entries(quiet)) {
    if (some.length === 1 || folds.has(key)) events.push(...some.map(run => ({at:run.at,routine,run,key:run.id})));
    else events.push({at:some[0].at,routine,runs:some,key});
  }
  if (liveRun(routine)) events.push({at:now,routine,live:liveRun(routine)});
  if (next && !paused && !isAway) events.push({at:Math.max(next,now),routine});
  return events;
}
/** The timeline: what happened, now, and what is planned. */
exports.time = tools => {
  const {routines,stateOf,head,openRun,icon,textOf:resultOf,folds,showAll,store} = tools,{words,sayDay,timeOf,dayStart,away} = store.schedule,now = Date.now();
  const events = routines.flatMap(routine => eventsOf(routine,{...tools,now})).sort((a,b) => a.at - b.at || !!b.live - !!a.live);
  const nodes = [],line = () => create('div',{className:'day-now'},create('time',{textContent:timeOf(now)}),create('span',{textContent:'Now'}));
  let day,isPast = true;
  function pastRow({at,routine:{name},run,runs,key}) {
    const {state,important} = run ?? {},note = runs ? runs.length + ' runs' : state === 'failed' ? 'Failed' : important ? 'Important' : '';
    const row = button('day-row is-past' + (state === 'failed' ? ' is-failed' : important ? ' is-important' : ' is-done'),'',() => runs ? folds.open(key) : openRun(run),runs ? 'Show each run' : 'Open the chat of this run');
    row.dataset.key = key;
    row.append(create('time',{textContent:timeOf(at)}),icon(),create('span',{className:'day-words'},titleOf(name,note,'clown-state'),textOf(runs ? 'Nothing important since ' + timeOf(runs.at(-1).at) : resultOf(run))));
    return row;
  }
  function nextRow({at,routine,live}) {
    const needs = live?.state === 'waiting';
    const row = create('div',{className:'day-next' + (needs ? ' is-waiting' : live ? ' is-running' : '')},head(routine,'day-row',create('time',{textContent:timeOf(at)}),icon(),
      create('span',{className:'day-words'},titleOf(routine.name,live ? stateOf(routine) : away(at - now)),textOf(needs && resultOf(live) || words(routine.when)))));
    row.dataset.routine = routine.id;
    return row;
  }
  for (const event of events) {
    const isRun = event.run || event.runs;
    if (isPast && !isRun) {
      isPast = false;
      nodes.push(line());
      day = dayStart(now);
    }
    if (dayStart(event.at) !== day) {
      day = dayStart(event.at);
      nodes.push(create('h4',{className:'day-name',textContent:capital(sayDay(event.at,now))}));
    }
    nodes.push(isRun ? pastRow(event) : nextRow(event));
  }
  if (isPast) nodes.push(line());
  const off = routines.filter(({paused}) => paused).length;
  if (off) nodes.push(button('day-rest',off + (off === 1 ? ' does not start by itself' : ' do not start by themselves'),showAll,'Show all routines'));
  return nodes;
};

const GROUPS = [['Again and again','reload',({when}) => when.kind !== 'once'],['Once','timer',({when}) => when.kind === 'once']];
/** The whole set, also what is paused or over. */
exports.all = ({store:{liveRun,schedule:{words}},routines,stateOf,head,icon,toggle,group}) => GROUPS.flatMap(([name,sign,belongs]) => {
  const own = routines.filter(belongs);
  return own.length ? group(name,sign,own.map(routine => {
    const {id,paused,runs} = routine,isBad = paused === 'failures' || runs[0]?.state === 'failed';
    const state = liveRun(routine) || paused ? stateOf(routine) : isBad ? 'Failed' : '';
    const row = create('div',{className:'set-row' + (paused && paused !== 'failures' ? ' is-off' : '') + (isBad ? ' is-bad' : '')},
      head(routine,'set-head',icon(),create('span',{className:'day-words'},titleOf(routine.name,state),textOf(words(routine.when)))),...toggle(routine));
    row.dataset.routine = id;
    return row;
  })) : [];
});
