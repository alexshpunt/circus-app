// The routines of all clowns: what a clown does by a schedule. Circus Core keeps them and starts them. The clown writes them,
// and the windows only show them, turn them on and off, start them and delete them.
const PATH = '/routines';
const LIVE = ['opening','running','waiting'];
const PARTS = {name:'its name',task:'its task',when:'when it starts',tell:'what it tells you',clean:'what it knows',model:'its model',level:'its reasoning'};
const ms = time => time == null ? undefined : Date.parse(time);

/** The times as numbers. run.at: when the user looks for it. */
function routineOf(record) {
  const runs = record.runs.map(run => ({...run,started:ms(run.started),ended:ms(run.ended),at:ms(run.ended ?? run.started)}));
  return {...record,next:ms(record.next),edit:record.edit && {...record.edit,at:ms(record.edit.at)},runs};
}
const isLive = run => LIVE.includes(run.state);
/** The run that goes on, or nothing. One that waits for the user goes on too. */
const liveRun = routine => routine.runs.find(isLive);
/** What the clown changed last, in words. */
const changedParts = routine => Object.keys(PARTS).filter(part => JSON.stringify(routine[part]) !== JSON.stringify(routine.edit.before[part])).map(part => PARTS[part]);

/** ask: as for the clowns, see client.js. changed(): the routines are others now, or an action began or ended. */
module.exports = function createRoutines({ask,changed}) {
  let all = [],reads = 0;
  // By routine: what the user asked for and Circus Core did not answer yet.
  const pending = new Map();

  async function request(method, path, body) {
    const answer = await ask({method,path,body});
    if (answer.status >= 400) throw Object.assign(new Error(answer.body?.error ?? `The routines answered ${answer.status}`),{status:answer.status});
    return answer.body;
  }
  async function read() {
    const number = ++reads;
    // A Circus Core from before the routines.
    const found = await request('GET',PATH).catch(error => {
      if (error.status === 404) return [];
      throw error;
    });
    if (number !== reads) return;
    all = found.map(routineOf);
    changed();
  }
  /** send(routine) gets the version that this window knows. */
  async function act(id, kind, send) {
    if (pending.has(id)) return;
    pending.set(id,kind);
    changed();
    try {
      // The second try has the version of a change by the clown or another window.
      for (let isAgain = false;;isAgain = true) {
        const routine = all.find(one => one.id === id);
        if (!routine) return;
        try {
          await send(routine);
          break;
        } catch (error) {
          if (error.status !== 409 || isAgain || kind === 'undo') throw error;
          await read();
        }
      }
    } finally {
      pending.delete(id);
      await read().catch(changed);
    }
  }
  const at = ({id,version}) => `${PATH}/${id}?version=${version}`;
  return {read,
    of:clown => all.filter(routine => routine.clown === clown),
    get:id => all.find(routine => routine.id === id),
    /** Every run that the list still has. */
    runs:() => all.flatMap(routine => routine.runs),
    pending:id => pending.get(id),
    turn:(id, on) => act(id,'turn',({version}) => request('PATCH',`${PATH}/${id}`,{version,on})),
    start:id => act(id,'start',() => request('POST',`${PATH}/${id}/run`)),
    /** Takes back the last change of the clown. A newer one is not what the user saw, so there is no second try. */
    undo:id => act(id,'undo',({version}) => request('POST',`${PATH}/${id}/undo?version=${version}`)),
    remove:id => act(id,'remove',routine => request('DELETE',at(routine)))};
};
Object.assign(module.exports,{isLive,liveRun,changedParts});
