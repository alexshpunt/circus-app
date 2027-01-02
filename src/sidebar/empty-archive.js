// The trash of an archive deletes all chats in it at once. A project in it closes, see closed-projects.js. The archives of open
// projects inside the same place stay.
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
    for (const item of left) item.type === 'group' ? markClosed(item) : removeChat(item);
  });
}
function askToEmpty(parent) {
  const items = archived(parent),chats = items.flatMap(chatsWith),projects = items.filter(isArchivedProject).length;
  const closing = projects && `${chats.length ? 'close' : 'Close'} <strong>${projects === 1 ? '1 project' : projects+' projects'}</strong>`;
  const what = [(chats.length || !projects) && `Delete <strong>${chatCount(chats.length)}</strong>`,closing].filter(Boolean).join(' and ');
  const kept = [chats.length && 'the chats in Settings → History',projects && 'the projects in Settings → Projects'].filter(Boolean).join(' and ');
  ask({item:archiveRow(parent),key:'emptyArchive',label:'Empty archive',yes:chats.length || !projects ? 'Delete' : 'Close',run:() => emptyArchive(parent,items),
    text:`${what}?${kept && ` You find ${kept}.`}`});
}
