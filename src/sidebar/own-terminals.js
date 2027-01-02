// The terminals that the user started in a chat and that still run. They stand under the chat, after its helpers. Those of the
// agent stand only in its side panel, because they come and go with its work.
const {shellsOf} = require('real/own-terminals');

/** Each one is a row: {id, name, terminal: its ID in Circus Core, machine, parent: the chat}. Like an archive, it is no item of the tree. */
function terminalsOf(chat) {
  // The row of a tab without an agent stands for its terminals already.
  const kept = shell.agents && !chat.view && shell.placeOf(chat).terminals;
  return !kept ? [] : shellsOf(shell.agents,kept).filter(({ended_at}) => !ended_at)
    .map(({id,name,machine}) => ({id:'terminal:'+id,type:'history',terminal:id,name,machine,parent:chat}));
}
const terminalCount = count => count === 1 ? '1 terminal' : count+' terminals';
/** The terminal of a row or an icon by its ID. One that just ended has no row any more. */
const terminalRowOf = id => descendants(state.root).filter(({type}) => type === 'topic').flatMap(terminalsOf).find(row => row.id === id);
const terminalIcon = () => chatIcon({view:{icon:'terminal'}});
const terminalTitle = ({name,machine,parent}) => `Open ${name} of ${parent.name}${machine ? ' on '+machine : ''}`;
function terminalEntry(row) {
  return `<div class="entry"><div class="row history" data-id="${row.id}">
    ${primary(terminalIcon()+text('name',row.name),terminalTitle(row))}${action('end','End '+row.name)}</div></div>`;
}
/** Its icon in the line of a folded chat, see signOf(). Nothing marks it. */
const terminalSign = row => ({item:row,source:row,mark:'',isOpen:false,isAsleep:false});

function showTerminal({terminal,parent}) {
  openFound(parent);
  whenShown(parent,++jump,() => openTerminal(terminal,jump));
}
/** A program in the terminal wants to tell the user something. It can have ended since, so the chat is found by its own name. */
function tellNotice({id,chat:name,title,body}) {
  const chat = away && ownChats().find(chat => shell.placeOf(chat).terminals?.chat === name);
  // No state: Windows draws it, see checks/notifications.cjs.
  if (chat) tellNews({id:chat.id,name:chat.name,text:title ? `${title}: ${body}` : body,open:() => showTerminal({terminal:id,parent:chat})});
}
// As the cross on its name in the side panel, it asks nothing.
function endTerminal({terminal,name,machine,parent}) {
  focusItem(parent);
  shell.agents.on(machine).endShell(terminal).catch(error => chat().demo.toast(`${name} did not end: ${error.message}`));
}

// The chats that have terminals now. Nothing before the host told them.
let withTerminals;
function followTerminals() {
  const now = new Map(descendants(state.root).filter(({type}) => type === 'topic').map(chat => [chat,terminalsOf(chat)]).filter(([,rows]) => rows.length));
  const keyOf = rows => rows?.map(({id}) => id).join();
  const before = withTerminals;
  withTerminals = now;
  if (before?.size === now.size && [...now].every(([chat,rows]) => keyOf(before.get(chat)) === keyOf(rows))) return;
  // A row that the user reads must not grow by itself, as with the first helper.
  if (before) for (const chat of now.keys()) if (!before.has(chat) && !helpersOf(chat).length) chat.expanded = false;
  render();
}
