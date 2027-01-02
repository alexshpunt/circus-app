// Where the search over all chats looks. The names are here. The agent host of each machine finds the words in the
// messages and steps, and the agents tell the names of the sessions that Circus does not have.
const {wordsOf,fits,plain,quoteOf,marked} = require('find-text');
const {ageOf,listSessions} = require('real/session-list');
const {readQuote,ADDRESS} = require('real/agent-message');
const SHOWN_HITS = 2,FIRST_HITS = 10,ALL_HITS = 500,TYPING = 200,LISTS_AT_ONCE = 2,LIST_AGE = 10*60_000;
const machineName = machine => machine ?? 'This computer';
const inPlace = ({agent,session}) => agent+'\n'+session;

// The machine by its name: {state: "asking", "ready" or "failed", error, found}. found: the answer by the chat.
const hosts = new Map();
let askNumber = 0,askTimer;

// The messages of a chat of the samples are in the page.
function sampleHits(chat, words, where) {
  const hits = [];
  const add = (id, from, text) => {
    text = plain(text);
    if (text && fits(text,words)) hits.unshift({id,from,quote:quoteOf(text,words)});
  };
  for (const [id,turn] of (shell.historyOf(chat) ?? []).entries()) {
    if (where.messages) add(id,'user',turn.user);
    if (where.steps) for (const {name,command,path,query,args,result} of turn.tools ?? []) {
      add(id,'step',[name,command ?? path ?? query ?? args,result].filter(part => typeof part === 'string').join(' '));
    }
    if (where.messages) for (const {text} of turn.responses ?? []) add(id,'agent',text);
  }
  return {hits,count:hits.length};
}
/** Returns {hits, count, isOld} of a chat. isOld: an answer to the words before, which stays until the next one, as far as it fits. */
function hitsOf(chat, words, where) {
  if (!where.messages && !where.steps) return {hits:[],count:0};
  const places = sessionsOf(chat);
  if (!places.length) return sampleHits(chat,words,where);
  const host = hosts.get(places[0].machine),answers = places.map(place => host?.found.get(inPlace(place))).filter(Boolean);
  const all = answers.flatMap(({hits}) => hits);
  if (!answers.length || host.state === 'ready') return {hits:all,count:answers.reduce((sum, {count}) => sum + count,0)};
  const hits = all.filter(({quote}) => fits(quote,words));
  return {hits,count:hits.length,isOld:true};
}
async function askHost(machine, places, words, {messages,steps}, limit, field) {
  const link = shell.agents.on(machine);
  await link.opened;
  const sessions = places.map(({agent,session}) => ({agent,session}));
  return link.search({field,words,messages,steps,limit,sessions});
}
/** Asks the host of each machine by itself, so one that is slow holds up nobody else. */
function askHosts(chats, words, where, drawn) {
  const own = ++askNumber;
  clearTimeout(askTimer);
  if (!words.length || !where.messages && !where.steps || !shell.agents) return hosts.clear();
  const machines = Map.groupBy(chats.flatMap(sessionsOf),({machine}) => machine);
  for (const machine of hosts.keys()) if (!machines.has(machine)) hosts.delete(machine);
  for (const machine of machines.keys()) hosts.set(machine,{found:new Map(),...hosts.get(machine),state:'asking'});
  askTimer = setTimeout(() => {
    for (const [machine,places] of machines) askHost(machine,places,words,where,FIRST_HITS,'chats')
      .then(found => ({state:'ready',found:new Map(found.map(chat => [inPlace(chat),chat]))}),error => ({state:'failed',found:new Map(),error:error.message}))
      .then(host => {
        if (own !== askNumber) return;
        hosts.set(machine,host);
        drawn();
      });
  },TYPING);
}
/** Resolves when all hits of the chat are there. */
async function askForAll(chat, words, where) {
  const places = sessionsOf(chat),[place] = places,host = hosts.get(place?.machine);
  if (!place || !host) return;
  const all = await askHost(place.machine,places,words,where,ALL_HITS,'more '+place.session);
  if (hosts.get(place.machine) === host) for (const found of all) host.found.set(inPlace(found),found);
}

/** The chat whose agent is in the terminal, or else the one where the user started it: {chat, terminal: its ID there}. */
async function ownerOfTerminal(link, address, machine) {
  const own = await link.chatIn(address).catch(() => {});
  if (own) return {chat:withSession({...own,machine})};
  const id = await link.shellAt(address),started = id && link.shells()?.find(one => one.id === id);
  return {terminal:id,chat:started && ownChats().find(chat => shell.placeOf(chat).terminals?.chat === started.chat)};
}
// The chat with the address in the search, such as t7 or vps/t7: {chat, address, terminal}. An address without a machine
// can be there on several ones.
let addressed = [],addressTimer;
/** Asks the hosts who has the address. A part of an address finds nothing: it would fit too many. */
function askForAddress(chats, words, drawn) {
  clearTimeout(addressTimer);
  addressed = [];
  if (!shell.agents || words.length !== 1 || !ADDRESS.test(words[0])) return;
  const own = addressed,[terminal,wanted] = words[0].split('/').reverse();
  const machines = new Set(chats.map(shell.sessionOf).filter(Boolean).map(({machine}) => machine));
  addressTimer = setTimeout(() => {
    for (const machine of machines) if (!wanted || machine?.toLowerCase() === wanted) {
      const link = shell.agents.on(machine);
      link.opened.then(() => ownerOfTerminal(link,terminal,machine)).then(({chat,terminal:id}) => {
        if (own !== addressed || !chat) return;
        own.push({chat,terminal:id,address:machine ? machine+'/'+terminal : terminal});
        drawn();
      // No chat has it there. The results already tell which machine did not answer.
      },() => {});
    }
  },TYPING);
}

// The sessions of the agents by the name of the machine and the agent: {name, state, at, sessions, error}.
const lists = new Map();
const placesOfChats = () => {
  const folders = new Map();
  for (const chat of [...topics(state.root),...topics(state.root,true)]) {
    const {machine,folder} = shell.sessionOf(chat) ?? {};
    if (folder) folders.set(machine,(folders.get(machine) ?? new Set()).add(folder));
  }
  return folders;
};
/** Asks the agents for their sessions in the folders of the chats. The answer serves the next searches too. */
async function askForSessions(drawn, again = false) {
  if (!shell.agents) return;
  for (const [machine,folders] of placesOfChats()) {
    const link = shell.agents.on(machine);
    link.opened.then(() => {
      for (const {id,name} of link.agents()) {
        const key = (machine ?? '')+'\n'+id,known = lists.get(key);
        if (known && known.state !== 'failed' && Date.now()-known.at < LIST_AGE || known?.state === 'failed' && !again) continue;
        const list = {machine,agent:id,name,state:'asking',at:Date.now(),sessions:known?.sessions ?? []};
        lists.set(key,list);
        readSessions(link,list,[...folders]).finally(drawn);
      }
      drawn();
    // The results already tell that the machine did not answer.
    },() => {});
  }
  async function readSessions(link, list, folders) {
    const found = [];
    let answers = 0;
    async function work() {
      for (let folder; (folder = folders.shift());) {
        try {
          found.push(...(await listSessions(link,list.agent,folder)).map(session => ({...session,folder,agent:list.agent,machine:list.machine})));
          answers++;
          list.sessions = found;
          drawn();
        } catch (error) {
          // A folder can be gone. An agent that answers for no folder failed.
          list.error = error.message;
        }
      }
    }
    await Promise.all(Array.from({length:LISTS_AT_ONCE},work));
    list.state = answers ? 'ready' : 'failed';
  }
}
/** The sessions with these words in the name or the folder, without those of the chats. The newest is the first. */
function storedWith(words) {
  const chats = descendants(state.root).filter(({type}) => type === 'topic');
  // The name of a closed chat finds the chat itself.
  if (wanted.archive) chats.push(...closedChats().filter(({isNameless}) => !isNameless));
  const known = new Set(chats.flatMap(sessionsOf).map(({session}) => session));
  return [...lists.values()].flatMap(({sessions}) => sessions)
    .filter(({sessionId,title,folder}) => !known.has(sessionId) && fits((title || 'Untitled session')+' '+folder,words))
    .sort((a,b) => (Date.parse(b.updatedAt) || 0)-(Date.parse(a.updatedAt) || 0));
}
