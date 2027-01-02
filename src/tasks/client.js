// The tasks of one machine, as Circus Core keeps them. All chats of the window on this machine read the same client. The
// agents change the tasks with `circus tasks` and `circus todo`. The window shows them, and takes a task for a chat that it starts.
const OPEN = ['working','next','backlog'],GATHER_MS = 100,READERS = 6,TRIES = 8,TRY_MS = 400;

/**
 * ask({method, path, body}): resolves with {status, body}, and rejects when Circus Core is not there.
 * addressOf(session): the terminal of its agent.
 * watch(run): run() after each change of the tasks, also when Circus Core comes back. Returns a function that stops it.
 */
module.exports = function createTaskClient({ask,watch,addressOf}) {
  const listeners = new Set(),texts = new Map(),reading = new Map(),queue = [];
  let tasks = [],milestones,byNumber = new Map(),state = 'waiting',error = '',running = 0,round = 0,timer;
  // spent: {state, error, of: the values by the number of their task}. state is one of those of the tasks. spentRound: when they were read.
  let spent = {state:'waiting',error:'',of:new Map()},spentRound = -1;
  const tell = () => {for (const listener of [...listeners]) listener()};

  async function request(path, body) {
    const answer = await ask({method:body ? 'POST' : 'GET',path,body});
    if (answer.status >= 400) throw Object.assign(new Error(answer.body?.error ?? `The tasks answered ${answer.status}`),{status:answer.status});
    return answer.body;
  }
  async function read() {
    const mine = ++round;
    try {
      const {tasks:found,milestones:levels} = await request('/tasks');
      if (mine !== round) return;
      tasks = found;
      milestones = levels;
      byNumber = new Map(tasks.map(task => [task.number,task]));
      for (const number of texts.keys()) if (!byNumber.has(number)) texts.delete(number);
      [state,error] = ['here',''];
    } catch (fault) {
      if (mine !== round) return;
      // A Circus Core from before the tasks. It becomes newer while the window is open.
      if (fault.status === 404) [tasks,milestones,byNumber,state,error] = [[],undefined,new Map(),'old',''];
      else [state,error] = [state === 'here' ? 'here' : 'failed',fault.message];
    }
    tell();
  }
  /** What the tasks took, once after each change. Only the open tab needs it. */
  async function readStatistics() {
    if (state !== 'here' || spentRound === round) return;
    const mine = spentRound = round;
    try {
      const {tasks:found} = await request('/tasks/statistics');
      if (mine === spentRound) spent = {state:'here',error:'',of:new Map(found.map(one => [one.number,one]))};
    } catch (fault) {
      if (mine !== spentRound) return;
      // A Circus Core from before the values looks for a task with this name.
      if ([400,404].includes(fault.status)) spent = {state:'old',error:'',of:new Map()};
      else spent = {...spent,state:spent.state === 'here' ? 'here' : 'failed',error:fault.message};
    }
    tell();
  }
  /** The chat with this session works on the task from now on. Fails when another one has it. */
  async function take(number, session) {
    const terminal = await addressOf(session);
    for (let left = TRIES;;) {
      try {
        return await request('/tasks/take',{terminal,number});
      } catch (error) {
        // Circus Core learns the project of a new chat a moment later. Until then it hides the tasks of a private one.
        if (error.status !== 404 || !--left) throw error;
        await new Promise(resolve => setTimeout(resolve,TRY_MS));
      }
    }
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
  const stop = watch(() => {
    // An agent often writes several times in a row.
    clearTimeout(timer);
    timer = setTimeout(read,GATHER_MS);
  });
  read();
  return {
    read,load,take,isFresh,readStatistics,
    statistics:() => spent,
    stop() {
      stop?.();
      clearTimeout(timer);
    },
    /** 'waiting', 'here', 'old' for a Circus Core without tasks, or 'failed'. */
    state:() => state,
    error:() => error,
    all:() => tasks,
    /** In the order of the user. */
    milestones:() => milestones ?? [],
    /** An older Circus Core has only the name of a milestone in a task. */
    hasMilestones:() => !!milestones,
    get:number => byNumber.get(number),
    /** The texts, steps, links and log, or those from before the last change. */
    full:number => texts.get(number),
    isOpen:task => OPEN.includes(task.status),
    ofChat:({agent,session}) => session ? tasks?.find(({chat}) => chat?.session === session && chat.agent === agent) : undefined,
    /** The steps of a chat that has no task. */
    async ownSteps({agent,session}) {
      return state === 'here' && session ? (await request('/todo?' + new URLSearchParams({agent,session}))).todo ?? [] : [];
    },
    /** Returns a function that stops it. */
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
};
