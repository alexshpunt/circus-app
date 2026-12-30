// The helpers that agents closed and the chats that the user deleted. No row of the sidebar shows them, but the host keeps
// their messages, so the search finds them. One gets a place in the tree when the user opens it, and a row when the user
// restores it or writes in it.

// The chats by the name of the machine. A machine without an entry has to be asked.
const closedOn = new Map();
/** closed: the host still calls the chat closed. That ends some time after the user took the chat back. */
const isClosedChat = chat => !!chat.closed && chat.parked;

/** Whether the user deleted the chat. An older host does not tell the owner of a helper, and also no name. */
const isDeletedByUser = chat => !!chat.closed && !chat.owner && !chat.isNameless;

/** The closed chats of all machines that told theirs. */
const closedChats = () => [...closedOn.values()].flat().filter(isClosedChat);
/** A helper closed or runs again. */
const forgetClosed = machine => closedOn.set(machine,Object.assign(closedOn.get(machine) ?? [],{isOld:true}));
/** Asks this computer and the machines of the chats. told: called when a machine named other chats than before. */
function askForClosed(chats, told) {
  if (!shell.agents) return;
  for (const machine of new Set([undefined,...chats.map(shell.sessionOf).filter(Boolean).map(({machine}) => machine)])) {
    const before = closedOn.get(machine) ?? [];
    if (closedOn.has(machine) && !before.isOld) continue;
    const own = [...before];
    closedOn.set(machine,own);
    const link = shell.agents.on(machine);
    link.opened.then(() => link.closedChats()).then(all => {
      if (closedOn.get(machine) !== own) return;
      const known = new Map(own.filter(isClosedChat).map(chat => [chat.stored.real.session,chat]));
      closedOn.set(machine,all.map(chat => known.get(chat.session) ?? closedChat(chat,machine)));
      if (all.length !== known.size || all.some(({session}) => !known.has(session))) told();
    // The results already tell that the machine did not answer.
    },() => forgetClosed(machine));
  }
}
function closedChat({agent,session,title:told,folder,owner,time}, machine) {
  const title = chatNameOf(told);
  const stored = {title,real:{session},state:{...(machine && {machine}),harness:agent,folder:folder ?? '~'}};
  return topic(title ?? 'Closed chat',stored.state.folder,{harness:agent,stored,owner:owner && {...owner,machine},isNameless:!title,parked:true,awake:false,closed:true,closedAt:time});
}
/** The project of a closed chat: that of its owner, or else of a chat with the same folder, or the one of this folder. */
function placeOfClosed(chat) {
  if (get(chat.id)) return chat.parent;
  const {machine,folder = chat.path} = shell.sessionOf(chat) ?? {};
  const isOwner = ({stored}) => stored.real.session === chat.owner.session;
  const owner = chat.owner && (withSession(chat.owner) ?? (closedOn.get(machine) ?? []).find(isOwner));
  if (owner) return get(owner.id) ? projectOf(owner) : placeOfClosed(owner);
  const same = folder && chatIn(folder,machine);
  if (same) return projectOf(same);
  return folder && descendants(state.root).find(place => place.type === 'group' && place.path === folder && shell.agents?.machineOf(machineOf(place)) === machine) || state.root;
}
/** Only the start of its agent takes a chat out of the closed ones of the host. */
function takeBack(chat) {
  chat.awake = true;
  // The chats of the samples have no host.
  if (!shell.agents) return chat.closed = false;
  const {machine,session} = shell.sessionOf(chat);
  // The list of the host ends after a year. A chat that is not in it is already one of all windows.
  chat.closed = shell.agents.on(machine).closed().some(other => other.session === session);
  windows.get(chat)?.demo.wake();
}
/** From now on the chat is one of all windows. */
function shareAgain(chat) {
  operation('Restore');
  chat.closed = false;
}
