// The MCP servers for the scripts of the agents, as Circus Core keeps them.
const GATHER_MS = 50;

/**
 * ask({method, path, body}): resolves with {status, body}, and rejects when Circus Core is not there.
 * watch(run): run() after each change of the list, also when Circus Core comes back. Returns a function that stops it.
 * openPage(url): opens the page of a login in the browser of the user.
 */
module.exports = function createMcpClient({ask,watch,openPage}) {
  // logins: the servers whose page this window opens. Another window can show the same login.
  const listeners = new Set(),logins = new Set();
  let servers = [],offers = [],state = 'waiting',error = '',round = 0,timer;
  const tell = () => { for (const listener of [...listeners]) listener(); };
  const find = id => servers.find(server => server.id === id);

  async function request(method, path, body) {
    const answer = await ask({method,path,...body && {body}});
    if (answer.status >= 400) throw Object.assign(new Error(answer.body?.error ?? `Circus Core answered ${answer.status}`),{status:answer.status});
    return answer.body;
  }
  async function read() {
    const mine = ++round;
    try {
      const [all,found] = await Promise.all([request('GET','/mcp'),request('GET','/mcp/found')]);
      if (mine !== round) return;
      [servers,offers,state,error] = [all.servers,found.servers,'here',''];
    } catch (fault) {
      if (mine !== round) return;
      // An old Circus Core has no such list. It becomes newer while the window is open.
      [state,error] = fault.status === 404 ? ['old',''] : [state === 'here' ? 'here' : 'failed',fault.message];
    }
    for (const id of logins) {
      const server = find(id);
      if (server?.state === 'waiting' && !server.url) continue;
      logins.delete(id);
      if (server?.url) openPage(server.url);
    }
    tell();
  }
  /** Resolves when the new state is here. */
  async function post(path, body = {}) {
    try {
      return await request('POST',path,body);
    } finally {
      await read();
    }
  }
  const act = (id, what) => post(`/mcp/${encodeURIComponent(id)}${what}`);
  const change = (id, changes) => post('/mcp/' + encodeURIComponent(id),changes);
  const stop = watch(() => {
    clearTimeout(timer);
    timer = setTimeout(read,GATHER_MS);
  });

  return {
    all:() => servers,find,found:() => offers,state:() => state,error:() => error,
    watch(run) { listeners.add(run); return () => listeners.delete(run); },
    /** Reads the list and asks all servers again whether they work. */
    async look() {
      await read();
      if (state === 'here') await request('POST','/mcp/check',{}).catch(() => {});
    },
    turn:(id, on) => change(id,{on}),
    turnTool:(id, name, on) => change(id,{tool:{name,on}}),
    note:(id, note) => change(id,{note}),
    keep:(id, secrets) => change(id,{secrets}),
    retry:id => act(id,'/retry'),
    async login(id) {
      try {
        await request('POST',`/mcp/${encodeURIComponent(id)}/login`,{});
        // Not before: an answer from the time before the login would end the wait for its page.
        logins.add(id);
      } finally {
        await read();
      }
    },
    cancel:id => act(id,'/cancel'),
    logout:id => act(id,'/logout'),
    remove:id => act(id,'/remove'),
    restore:id => act(id,'/restore'),
    /** server: {name, address, note, secrets}. Resolves with the ID of the new server. */
    add:async server => (await post('/mcp',server)).id,
    /** Resolves with the IDs of the new servers. */
    take:async keys => (await post('/mcp/found',{keys})).ids,
    stop() { clearTimeout(timer); stop(); }
  };
};
