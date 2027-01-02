// The instructions of the user, as Circus Core of this computer keeps them: one text for all projects and one for each project.
// Each change makes a version. A page reads nothing before it shows a text, because most chats never do.
const GLOBAL = 'global',GATHER_MS = 100;

/**
 * ask({method, path, body}): resolves with {status, body}, and rejects when Circus Core is not there.
 * watch(run): run() after each change of the instructions, also when Circus Core comes back. Returns a function that stops it.
 * A place is 'global' or the row of a project in Circus Core.
 */
module.exports = function createInstructionsClient({ask,watch}) {
  const listeners = new Set(),histories = new Map();
  let filled = new Set(),state = 'waiting',error = '',round = 0,isUsed = false,timer;
  const tell = () => {for (const listener of [...listeners]) listener()};

  async function request(path, body) {
    const answer = await ask({method:body ? 'POST' : 'GET',path,...body && {body}});
    // No state: an answer without a reason looks as one with a reason.
    if (answer.status >= 400) throw Object.assign(new Error(answer.body?.error ?? `Circus Core answered ${answer.status}`),{status:answer.status});
    return answer.body;
  }
  const at = place => ({user:true,place:place === GLOBAL ? GLOBAL : {row:place}});
  async function read() {
    isUsed = true;
    const mine = ++round,places = [...histories.keys()];
    try {
      const [{instructions},...all] = await Promise.all([request('/instructions'),...places.map(place => request('/instructions/steps',at(place)))]);
      if (mine !== round) return;
      filled = new Set(instructions.filter(({text}) => text.trim()).map(({place}) => place));
      places.forEach((place, index) => histories.set(place,all[index].steps));
      [state,error] = ['here',''];
    } catch (fault) {
      if (mine !== round) return;
      // A Circus Core from before the instructions of projects. It becomes newer while the window is open.
      if (fault.status === 404 || fault.status === 405) [filled,state,error] = [new Set(),'old',''];
      else [state,error] = [state === 'here' ? 'here' : 'failed',fault.message];
    }
    tell();
  }
  /** The changes of a text, the newest first: [{version, time, what, by, text, before}]. Nothing until they are here. */
  function stepsOf(place) {
    if (!histories.has(place)) {
      histories.set(place,undefined);
      read();
    }
    return histories.get(place);
  }
  async function change(path, place, more) {
    try {
      await request(path,{...at(place),...more});
    } catch (fault) {
      if (fault.status !== 409) throw fault;
      await read();
      throw new Error('they changed meanwhile.');
    }
    await read();
  }
  const stop = watch(() => {
    if (!isUsed) return;
    clearTimeout(timer);
    timer = setTimeout(read,GATHER_MS);
  });
  return {
    read,stepsOf,
    stop() {
      stop?.();
      clearTimeout(timer);
    },
    /** 'waiting', 'here', 'old' for a Circus Core without these texts, or 'failed'. */
    state:() => state,
    error:() => error,
    hasText:place => filled.has(place),
    /** {version, text}, or nothing until it is here. */
    now(place) {
      const steps = stepsOf(place);
      return steps && {version:steps[0]?.version ?? 0,text:steps[0]?.text ?? ''};
    },
    /** from: the version that the user saw. Fails when there is a newer one, and nothing is stored then. */
    change:(place, from, text) => change('/instructions/change',place,{version:from,text}),
    /** Takes back the change that made the present version. The same again brings the change back. */
    undo:(place, version) => change('/instructions/undo',place,{version}),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
};
module.exports.GLOBAL = GLOBAL;
