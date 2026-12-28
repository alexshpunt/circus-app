// The trash of an archive deletes all that is in it at once. The archives of open projects inside the same place stay.
const chatsWith = item => item.type === 'group' ? chatsIn(item) : [item,...topics(item,true)];

function emptyArchive(parent, items) {
  const stops = item => [item,...descendants(item)].map(chat => stopping.get(chat)).filter(Boolean);
  // A chat that was closed a moment ago goes when its agent has stopped. If the agent does not stop, the chat comes back.
  for (const item of items.filter(item => stops(item).length)) Promise.all(stops(item)).then(() => clear(parent,[item]));
  clear(parent,items.filter(item => !stops(item).length));
}
function clear(parent, items) {
  // The user can take a chat back in the meantime.
  const held = archived(parent),left = items.filter(item => held.includes(item));
  if (!left.length) return;
  withoutRow(archiveRow(parent),() => {
    forgetMove();
    for (const item of left) item.type === 'group' ? removeProject(item) : removeChat(item);
  });
}
function askToEmpty(parent) {
  const items = archived(parent),chats = items.flatMap(chatsWith),projects = items.filter(isClosed).length;
  const what = [projects && (projects === 1 ? '1 project' : projects+' projects'),(chats.length || !projects) && chatCount(chats.length)].filter(Boolean).join(' and ');
  const files = projects ? ' Files on the disk stay.' : '';
  ask({item:archiveRow(parent),key:'emptyArchive',label:'Empty archive',yes:'Delete',run:() => emptyArchive(parent,items),
    text:chats.some(shell.isReal)
      ? `Delete <strong>${what}</strong> from Circus?${files} The agents keep their own copies of the sessions.`
      : `Delete <strong>${what}</strong> for good?${files}`});
}
