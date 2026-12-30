// Opens a chat at a step that an agent found in the history. The chat can be in the archive or closed, or no row knows it.
/** The chat of a session. name: what the agent knew it as. */
async function chatOfSession({agent,session,name}, machine) {
  const known = withSession({agent,session,machine}) ?? closedChats().find(chat => chat.stored.real.session === session);
  if (known) return known;
  // The host answers with an error when it is older than its closed chats.
  const closed = await shell.agents?.on(machine).closedChats().catch(() => []) ?? [];
  return closedChat(closed.find(chat => chat.session === session) ?? {agent,session,title:name},machine);
}
/** place: {agent, session, id, name}, see history/search-result.js. machine: that of the chat with the link. */
async function openStep(place, machine) {
  const number = ++jump,found = await chatOfSession(place,machine);
  if (number !== jump) return;
  openFound(found);
  whenShown(found,number,() => chat().demo.showFound(place.id));
}
/** Private projects, the top ones only: what is in them is private too. */
const privateProjects = (parent = state.root) => parent.children.filter(({type}) => type !== 'topic')
  .flatMap(project => project.private ? [project.name] : privateProjects(project));
