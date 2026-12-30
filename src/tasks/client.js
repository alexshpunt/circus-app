// The tasks of one machine, as Circus Core keeps them. All chats of the window on this machine read the same client. The
// agents change the tasks with `hc tasks` and `hc todo`, and the window only shows them.
const OPEN = ['working','next','backlog'],GATHER_MS = 100,READERS = 6;

/**
 * ask({method, path}): resolves with {status, body}, and rejects when Circus Core is not there.
 * watch(run): run() after each change of the tasks, also when Circus Core comes back.
 */
module.exports = function createTaskClient({ask,watch}) {
  const listeners = new Set(),texts = new Map(),reading = new Map(),queue = [];
  let tasks = [],linked = [],byNumber = new Map(),state = 'waiting',error = '',running = 0,round = 0,timer;
  const tell = () => {for (const listener of [...listeners]) listener()};

  async function request(path) {
    const answer = await ask({method:'GET',path});
    if (answer.status >= 400) throw Object.assign(new Error(answer.body?.error ?? `The tasks answered ${answer.status}`),{status:answer.status});
    return answer.body;
  }
  async function read() {
    const mine = ++round;
    try {
      const {tasks:found,linked:projects = []} = await request('/tasks');
      if (mine !== round) return;
      [tasks,linked] = [found,projects];
      byNumber = new Map(tasks.map(task => [task.number,task]));
      for (const number of texts.keys()) if (!byNumber.has(number)) texts.delete(number);
      [state,error] = ['here',''];
    } catch (fault) {
      if (mine !== round) return;
      // A Circus Core from before the tasks. It becomes newer while the window is open.
      if (fault.status === 404) [tasks,byNumber,state,error] = [[],new Map(),'old',''];
      else [state,error] = [state === 'here' ? 'here' : 'failed',fault.message];
    }
    tell();
  }
  // The copy to Linear is no change of the task.
  const stamp = task => task && task.changed + JSON.stringify(task.linear ?? null);
  const isFresh = number => stamp(texts.get(number)) === stamp(byNumber.get(number));
  // A search reads the texts of all tasks, so only a few come at a time.
  function next() {
    if (running >= READERS || !queue.length) return;
    running++;
    queue.shift()().finally(() => {
      running--;
      next();
    });
  }
  /** Resolves with the whole task. */
  function load(number) {
    if (isFresh(number)) return Promise.resolve(texts.get(number));
    if (!reading.has(number)) reading.set(number,new Promise((resolve, reject) => {
      queue.push(() => request('/tasks/' + encodeURIComponent(number)).then(task => {
        texts.set(number,task);
        resolve(task);
      },reject).finally(() => reading.delete(number)));
      next();
    }));
    return reading.get(number);
  }
  watch(() => {
    // An agent often writes several times in a row.
    clearTimeout(timer);
    timer = setTimeout(read,GATHER_MS);
  });
  read();
  return {
    read,load,isFresh,
    /** 'waiting', 'here', 'old' for a Circus Core without tasks, or 'failed'. */
    state:() => state,
    error:() => error,
    all:() => tasks,
    /** The IDs of the projects that came from Linear. */
    linked:() => linked,
    get:number => byNumber.get(number),
    /** The texts, steps, links and log, or those from before the last change. */
    full:number => texts.get(number),
    isOpen:task => OPEN.includes(task.status),
    ofChat:({agent,session}) => session ? tasks.find(({chat}) => chat?.session === session && chat.agent === agent) : undefined,
    /** The steps of a chat that has no task. */
    async ownSteps({agent,session}) {
      return state === 'here' && session ? (await request('/todo?' + new URLSearchParams({agent,session}))).todo : [];
    },
    /** Returns a function that stops it. */
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
};
