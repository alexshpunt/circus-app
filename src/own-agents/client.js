// The agents that the user added, and those that the registry of ACP offers. Circus Core keeps and installs them.

/**
 * The name of a maker for the user. The registry has what stands in the package: also an address for mail, or the account of a person
 * with a number. Without a name in it the row shows only the description.
 */
function makerOf(vendor) {
  const name = (vendor ?? '').replace(/\s*<[^>]*>/g,'').trim();
  return name.includes('@') || /^\S*\d{4,}$/.test(name) ? '' : name;
}

/**
 * ask({method, path, body}): resolves with {status, body}, and rejects when Circus Core is not there.
 */
module.exports = function createOwnAgents({ask}) {
  const listeners = new Set(),work = new Map();
  let agents = [],problems = [],state = 'waiting',reason = '',round = 0;
  let offers = [],offersState = 'waiting',offersReason = '',reading;
  const tell = () => { for (const listener of [...listeners]) listener(); };

  async function request(method, path, body) {
    const answer = await ask({method,path,...body && {body}});
    if (answer.status >= 400) throw Object.assign(new Error(answer.body?.error ?? `Circus Core answered ${answer.status}`),{status:answer.status});
    return answer.body;
  }
  async function read() {
    const mine = ++round;
    try {
      const list = await request('GET','/registered');
      if (mine !== round) return;
      ({agents,problems} = list);
      [state,reason] = ['here',''];
    } catch (fault) {
      if (mine !== round) return;
      // An old Circus Core has no such list. It becomes newer while the window is open.
      [state,reason] = fault.status === 404 ? ['old',''] : [state === 'here' ? 'here' : 'failed',fault.message];
    }
    tell();
  }
  /** The list comes from the web, so Circus asks for it only when the user wants to see it. */
  function readOffers() {
    reading ??= request('GET','/registry').then(list => {
      offers = list.map(offer => ({...offer,vendor:makerOf(offer.vendor)}));
      [offersState,offersReason] = ['here',''];
    },fault => {
      [offersState,offersReason] = [offers.length ? 'here' : 'failed',fault.message];
    }).finally(() => {
      reading = undefined;
      tell();
    });
    if (offersState === 'failed') offersState = 'waiting';
    tell();
    return reading;
  }
  /** An installation takes minutes. The user can leave the page in the meantime. */
  async function change(id, step, run) {
    if (work.get(id)?.step === step) return;
    work.set(id,{step});
    tell();
    try {
      await run();
      work.delete(id);
    } catch (error) {
      work.set(id,{step:'failed',was:step,reason:error.message});
    }
    await read();
  }
  const path = id => `/registered/${encodeURIComponent(id)}`;
  const offerOf = id => offers.find(offer => offer.id === id);
  return {
    state:() => state,
    reason:() => reason,
    /** update: the version that the registry has now, if Circus installed an older one. */
    agents:() => agents.map(agent => {
      const offer = agent.version && offerOf(agent.id);
      return {...agent,...work.has(agent.id) && {work:work.get(agent.id)},...offer?.way && offer.version !== agent.version && {update:offer.version}};
    }),
    problems:() => problems,
    offers:() => ({state:offersState,reason:offersReason,list:offers.map(offer => ({...offer,isThere:agents.some(({id}) => id === offer.id),work:work.get(offer.id)}))}),
    read,readOffers,
    add:id => change(id,'adding',() => request('POST',`/registry/${encodeURIComponent(id)}`)),
    remove:id => change(id,'removing',() => request('DELETE',path(id))),
    /** Circus Core starts the program once. Rejects with its reason if it does not answer as an agent. */
    async save(id, registration) {
      await request('PUT',path(id),registration);
      work.delete(id);
      await read();
    },
    watch(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
};
