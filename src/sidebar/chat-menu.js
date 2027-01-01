// The menu of a chat in the tree. Its rows also work on a chat that is not on the screen, and that chat stays there.
function chatMenu(item) {
  // Nothing was sent from this chat yet, or it is still being made.
  if (item.view) return tabMenu(item);
  if (isLauncher(item) || item.forking) return;
  const busy = !!busyWith(item),starts = item.launching,stops = stopping.has(item);
  const noProcess = !item.awake || item.parked || starts || stops,noAddress = noProcess || !shell.sessionOf(item);
  return [
    {head:item.name,icon:chatIcon(item),note:stateWord(agentState(item),item.agent?.quiet),color:colorValue(item.appearance?.color)},
    {name:'Restart',icon:actionIcon('restart'),off:noProcess,run:() => askToRestart(item)},
    {name:'Fork',icon:actionIcon('branch'),off:busy || starts,run:() => forkChat(item)},
    ...makeClownRow(item),
    {name:'Rename',id:'renameRow',key:require('shortcuts').key('renameRow'),icon:actionIcon('rename'),off:starts,run:() => renameChat(item)},
    {name:'Reset to Default Name',icon:actionIcon('resetName'),off:starts || !shell.isNamed(item),run:() => inChat(item,demo => demo.resetName())},
    {name:'Change Icon',icon:chatIcon(item),off:starts,run:() => changeChatIcon(item)},
    {name:'Change Color',icon:actionIcon('palette'),off:starts,run:() => changeChatColor(item)},
    {name:'Copy Address',icon:actionIcon('address'),off:noAddress,...(!noAddress && {later:() => shell.addressOf(item)}),run:() => copyAddress(item)},
    {name:'Stop',icon:actionIcon('stop'),off:!busy,run:() => inChat(item,demo => demo.stop())},
    {name:'Sleep',icon:actionIcon('sleep'),off:noProcess,run:() => askToSleep(item)},
    ...extensionRows(item),
    ...visibilityRow(item),
    {},
    ...(keepsClosed() && !item.parked ? [{name:'Archive',icon:actionIcon('archive'),off:starts || stops,run:() => closeChat(item)}] : []),
    {name:'Delete',danger:true,icon:actionIcon('trash'),off:starts || stops,run:() => askToDelete(item)}
  ];
}
// Only an opened chat can reach its agent. Its page loads out of sight.
function inChat(item, run) {
  const start = () => run(shell.frame(item.id).contentWindow.demo);
  if (shell.ready(item.id)) start();
  else shell.open(item.id).addEventListener('load',start,{once:true});
}
// Another agent reaches this one with the address, such as t7. The next process of the agent can have another one.
async function copyAddress(item) {
  let news;
  try {
    const address = await shell.addressOf(item);
    // The press was in this page. The page of a chat has no focus and may not write into the clipboard.
    await shell.page.navigator.clipboard.writeText(address);
    news = 'Copied '+address;
  } catch (error) {
    news = 'Could not copy the address: '+(error.name === 'NotAllowedError' ? 'the clipboard is blocked here' : error.message);
  }
  chat().demo.toast(news);
}
function askToRestart(item) {
  const run = () => inChat(item,demo => demo.restart()),busy = busyWith(item);
  if (!busy) return run();
  ask({item,key:'restart',label:'Restart agent',text:`<strong>${esc(item.name)}</strong> ${busy}.`,yes:'Stop and restart',run});
}
// The process of the agent ends, and the chat stays in its place until a message wakes the agent.
async function sleep(item) {
  const stops = stopAgent(item);
  patchAgents();
  if (!await stops) chat().demo.toast(`${item.name} did not stop`);
}
function askToSleep(item) {
  const run = () => sleep(item),busy = busyWith(item);
  if (!busy) return run();
  ask({item,key:'sleep',label:'Put agent to sleep',text:`<strong>${esc(item.name)}</strong> ${busy}.`,yes:'Stop and sleep',run});
}

function renameChat(item) {
  const box = openPiece(item,{
    label:'Rename chat',
    content:`<input type="text" aria-label="Name" value="${esc(item.name)}" autocomplete="off" spellcheck="false">`,
    keep() {
      const name = box.querySelector('input').value.trim();
      if (name && name !== item.name) setChatName(item,name);
      return true;
    }
  });
  box.querySelector('input').select();
}
function setChatName(item, name) {
  operation('Rename');
  if (shell.ready(item.id)) shell.frame(item.id).contentWindow.demo.rename(name);
  else shell.edit(item,chat => require('chat-name').rename(chat,name));
  // The saved data takes the name from before out of the row.
  item.name = name;
  render();
}

// One part of the look of a chat, changed at once. What it returns shows a look, and also the one from before.
function lookChange(item) {
  const look = lookOf(item),before = look.get();
  const show = next => {
    look.set(next);
    render();
    if (shell.ready(item.id)) shell.frame(item.id).contentWindow.demo.showLook();
  };
  return {look,before,show,undo:() => show(before)};
}
function changeChatIcon(item) {
  const {look,before,show,undo} = lookChange(item);
  // The card is narrower than the panel of the chat, and its row stays one line.
  const picker = createIconPicker({quick:look.quick.slice(0,6),library:look.library,draw:look.draw,own:'Agent icon',upload:true,
    choose:icon => show({...look.get(),icon:icon || undefined}),toggled:() => placeAtRow(box,item)});
  picker.show(before.icon);
  const box = openPiece(item,{label:'Change icon',content:picker.element,undo});
  box.querySelector('input:checked').focus();
}
function changeChatColor(item) {
  const {look,before,show,undo} = lookChange(item);
  const choice = projectColorChoice({color:before.color,toggled:() => placeAtRow(box,item),
    choose:color => show({...look.get(),color:color || undefined})});
  const box = openPiece(item,{label:'Change color',content:choice.element,undo});
  box.querySelector('input:checked,.custom-color.chosen').focus();
}

// The menu of the tab of a chat has the rows of its row in the tree and those of the tab. A card of a row opens at the tab.
function tabBarMenu(item, tabRows, tab) {
  const all = rowMenus.topic(item);
  if (!all) return tabRows;
  // A tab without an agent closes from its row and from its tab in the same way, so one Close is enough.
  const own = (item.view ? all.slice(0,-2) : all).map(row => row.run ? {...row,run:() => atTab(tab,row.run)} : row);
  // A chat alone has nothing to close.
  if (!tabRows.some(({name,off}) => name && !off)) return own;
  // What takes the chat away stays last.
  const end = item.view ? own.length : own.findLastIndex(row => !row.name && !row.head);
  // The rows of a menu all have an icon, or none has.
  const drawn = tabRows.map(row => row.name ? {...row,icon:row.name.startsWith('Reopen') ? actionIcon('history') : require('cross').cross} : row);
  return [...own.slice(0,end),{},...drawn,...own.slice(end)];
}

// The fork belongs to the user, so it is no helper, also when its chat is one.
function addFork(item, more) {
  operation('Fork');
  const {path,harness,appearance} = item,parent = projectOf(item);
  const row = chatsOf(parent).find(chat => !ownerOf(chat) && [chat,...descendants(chat)].includes(item));
  const fork = topic('Fork: '+item.name,path,{harness,source:coreIdOf(item.id),...more,...(appearance && {appearance:{...appearance}})});
  fork.parent = parent;
  parent.children.splice(parent.children.indexOf(row) + 1,0,fork);
  return fork;
}
// A copy of the chat of a clown is an ordinary chat. The agent that the user chose for the next message (`next`) is only for the source.
const forkedChat = ({name}, {state:{clown,next,...state},...stored}, history) =>
  ({agent:agentOf(history?.at(-1)),stored:{...stored,state,title:name,named:true},...(history && {history})});
// A fork from an answer opens at once: its session comes with the first message. stored: what its page starts with.
function forkFrom(item, {history,...stored}) {
  // A chat of the samples has no agent that sleeps.
  const fork = addFork(item,{awake:!stored.real});
  Object.assign(fork,forkedChat(fork,stored,history));
  selectTopic(fork);
}
// The row of the fork stands below its chat at once. An agent needs some seconds to copy its session.
async function forkChat(item) {
  const before = state.selected;
  const fork = addFork(item,{forking:true,agent:{state:'working'}});
  render(fork);
  try {
    const {history,...stored} = await shell.fork(item);
    delete fork.forking;
    Object.assign(fork,forkedChat(fork,stored,history));
  } catch (error) {
    fork.parent.children.splice(fork.parent.children.indexOf(fork),1);
    render();
    return chat().demo.toast(`${item.name} did not fork: ${error.message}`);
  }
  // The user can be in another chat by now.
  if (state.selected === before) selectTopic(fork);
  else render();
}
