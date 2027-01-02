// Settings → History: the chats that the user deleted and those that agents closed. The host of the machine calls all of
// them closed. It keeps their messages until the user deletes the history too.
const {sizeText} = require('files/formats');

// The bytes of each closed chat, by machine. The host counts them for some seconds.
const sizesOn = new Map();
const historyKey = ({agent,session}) => JSON.stringify([agent,session]);
async function tellHost(machine, method, path, body) {
  const {status,body:answer} = await shell.agents.on(machine).list({method,path,body});
  if (status === 200) return answer;
  throw Object.assign(new Error(answer.error),{status});
}
const isOldHost = ({status}) => status === 404 || status === 405;

/** The user deletes these chats, and their agents have stopped. The hosts keep the histories. */
async function keepDeleted(chats) {
  // A chat with its first name has no message.
  const used = chats.filter(chat => !chat.view && !isLauncher(chat) && (shell.isNamed(chat) || chat.name !== 'New chat'));
  if (!shell.agents) {
    // The chats of the samples have no host, so the page keeps them.
    const now = used.filter(chat => !chat.main).map(chat => Object.assign(chat,{closed:true,parked:true,closedAt:new Date().toISOString()}));
    return closedOn.set(undefined,[...now,...closedOn.get(undefined) ?? []]);
  }
  // No state: nothing of it shows. Circus Core gets the list.
  const real = used.flatMap(chat => sessionsOf(chat).map(place => ({title:chat.name,...place})));
  await Promise.all([...Map.groupBy(real,({machine}) => machine)].map(async ([machine,own]) => {
    try {
      await tellHost(machine,'POST','/chats/closed',own.map(({agent,session,title,folder}) => ({agent,session,title,folder})));
      forgetClosed(machine);
      sizesOn.delete(machine);
    } catch (error) {
      if (!isOldHost(error)) chat().demo.toast(`Settings → History does not show ${own.map(({title}) => title).join(', ')}: ${error.message}`);
    }
  }));
}

// Agents close more helpers while the window is open, so a chat without a size needs a new count.
function askForSizes(machine, told) {
  const known = sizesOn.get(machine);
  if (!shell.agents || known?.isAsked || closedOn.get(machine).every(chat => known?.has(historyKey(shell.sessionOf(chat))))) return;
  const sizes = Object.assign(new Map(known),{isAsked:true});
  sizesOn.set(machine,sizes);
  tellHost(machine,'GET','/chats/closed/sizes').then(all => {
    for (const one of all) sizes.set(historyKey(one),one.bytes);
    sizes.isAsked = false;
    told();
  // The list also works without the sizes, and the next look at the page asks again.
  },() => {sizes.isAsked = false});
}
const machineOfClosed = chat => shell.sessionOf(chat)?.machine;
const sizeOfClosed = chat => sizesOn.get(machineOfClosed(chat))?.get(historyKey(shell.sessionOf(chat) ?? {}));
// A helper can close before its first message, and it has no name then.
const hasHistory = chat => !chat.isNameless || sizeOfClosed(chat) > 0;
const keptChat = id => closedChats().find(chat => chat.id === id);
/** Takes the chats of these sessions out of the window. */
function forgetHistories(machine, sessions) {
  const gone = new Set(sessions.map(historyKey)),isGone = chat => gone.has(historyKey(shell.sessionOf(chat) ?? {}));
  const shown = closedChats().filter(chat => get(chat.id) && machineOfClosed(chat) === machine && isGone(chat));
  if (shown.length) takeAway(shown);
  closedOn.set(machine,(closedOn.get(machine) ?? []).filter(chat => !isGone(chat)));
  forgetClosed(machine);
}

const keptHistory = {
  /** The page opens: the hosts tell their chats and the sizes. told: called with each news. */
  ask(told) {
    const count = () => {
      for (const machine of closedOn.keys()) askForSizes(machine,told);
    };
    askForClosed(ownChats(),() => {
      told();
      count();
    });
    count();
  },
  /** The newest first: [{id, name, harness, project, at, isDeleted, size}]. isDeleted: by the user, not by an agent. */
  chats:() => closedChats().filter(hasHistory).sort((a,b) => (b.closedAt ?? '').localeCompare(a.closedAt ?? '')).map(chat => {
    const place = placeOfClosed(chat),bytes = sizeOfClosed(chat);
    return {id:chat.id,name:chat.name,harness:chat.harness,project:place === state.root ? '' : place.name,at:chat.closedAt,isDeleted:isDeletedByUser(chat),size:bytes && sizeText(bytes)};
  }),
  open(id) {
    const chat = keptChat(id);
    if (chat) openFound(chat);
  },
  /** Answers the name of the project, or '' for the top level. */
  restore(id) {
    const chat = keptChat(id);
    if (!chat) return;
    if (!get(id)) attachUnder(placeOfClosed(chat),chat);
    restoreChat(id);
    // Only its page starts the agent, and then the host does not call the chat closed any more.
    if (!shell.frame(id)) openLater([chat]);
    const place = projectOf(chat);
    return place === state.root ? '' : place.name;
  },
  /** Whether pieces of a deleted history can still be in the file of a machine. */
  async isClearing() {
    if (!shell.agents) return false;
    // An older host does not tell it.
    const states = [...closedOn.keys()].map(machine => tellHost(machine,'GET','/chats/deleted').catch(() => ({clearing:false})));
    return (await Promise.all(states)).some(({clearing}) => clearing);
  },
  /** The chats that need the messages of this one: [{agent, session, closed, name}]. */
  async forks(id) {
    const chat = keptChat(id);
    if (!shell.agents || !chat) return [];
    const {machine,agent,session} = shell.sessionOf(chat);
    const forks = await tellHost(machine,'GET','/chats/forks?'+new URLSearchParams({agent,session})).catch(error => {
      throw isOldHost(error) ? new Error('This needs a newer Circus Core.') : error;
    });
    return forks.map(fork => ({...fork,name:withSession({...fork,machine})?.name ?? chatNameOf(fork.title) ?? 'Untitled chat'}));
  },
  /** forks: those that the user saw. Answers false when there are other ones now, and then nothing is gone. */
  async erase(id, forks) {
    const chat = keptChat(id);
    if (!chat) return true;
    if (!shell.agents) {
      if (get(id)) takeAway([chat]);
      closedOn.set(undefined,closedOn.get(undefined).filter(other => other !== chat));
      return true;
    }
    const {machine,agent,session} = shell.sessionOf(chat);
    for (const fork of forks.filter(({closed}) => !closed)) {
      const open = withSession({...fork,machine});
      if (open) await deleteChat(open);
      // No row of this window has it.
      else await tellHost(machine,'POST','/chats/closed',[{agent:fork.agent,session:fork.session,title:fork.name}]);
    }
    try {
      await tellHost(machine,'POST','/chats/deleted',{agent,session,forks:forks.map(({session}) => session)});
    } catch (error) {
      if (error.status === 409) return false;
      throw error;
    }
    forgetHistories(machine,[{agent,session},...forks]);
    return true;
  }
};
