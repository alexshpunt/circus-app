// Changes of the list that another window made. They change only what this window shows: no agent stops and no terminal ends here,
// because the window of the user did that already.
const PLACE = ['folder','machine','model','level','session','fork','former','choice','named','terminals'];
const treeFields = {
  project:{name:'name',folder:'path',appearance:'appearance',archived:'parked',archivedWith:'closedWith',closed:'closed',hidden:'hidden',private:'private',lastLaunch:'lastLaunch'},
  chat:{name:'name',harness:'harness',appearance:'appearance',archived:'parked',archivedWith:'closedWith',hidden:'hidden',clown:'clown',source:'source',recall:'recall',view:'view'}
};
// What the code of the sidebar expects where a row has no value.
const withoutValue = {name:'',path:'',harness:null,parked:false};

/** changes: as in list/rows.js. */
function changeFromOutside(changes) {
  endOperations();
  // The drag looks for its place beside rows that can move or leave now.
  finishDrag(false);
  const removing = changes.filter(({op}) => op === 'remove').flatMap(({id}) => rowsFrom(id));
  if (removing.length) letGo(removing);
  const away = new Set(removing),fresh = [];
  for (const change of changes) {
    // The fields of a row belong together, so its new state comes from the whole row.
    shared.apply([change]);
    const item = get(change.id);
    if (change.op === 'add') fresh.push(...addRow(change));
    else if (!item) continue;
    else if (change.op === 'move') moveRow(item,change);
    else if (change.op === 'set') setRow(item,change.fields ?? {});
    // An empty chat that takes a row can be another object after that.
    if (change.fields?.archived && get(change.id)) away.add(get(change.id));
  }
  leaveRows([...away]);
  for (const {op,id} of changes) if (op === 'remove' && get(id)) removeRow(get(id));
  // What the tree cannot show is no change of this window.
  startOperations();
  watchOperation?.({name:'Outside',changes});
  clowns?.expire();
  render();
  patchAgents();
  openLater(fresh);
}
const rowsFrom = id => {
  const item = get(id);
  return item ? [item,...descendants(item)] : [];
};
// A question or an Undo about a row that is gone has no meaning any more.
function letGo(items) {
  if (items.includes(confirming?.item)) closeConfirm();
  const {item,before,chats = []} = state.undo ?? {};
  if ([item,before,...chats].some(each => items.includes(each))) forgetMove();
}
function put(item, {parent,before}) {
  const place = parent ? get(parent) : state.root,at = place.children.findIndex(({id}) => id === before);
  // The helpers of a chat stay folded, as when an agent starts one here.
  if (place.type === 'topic' && !place.children.length) place.expanded = false;
  item.parent = place;
  place.children.splice(at < 0 ? place.children.length : at,0,item);
}
// Returns the chats whose agents this window has to follow now.
function addRow(change) {
  const {id,kind,parent} = change,known = get(id);
  if (known) return takeRow(known,change);
  // A newer version has other kinds of rows. They stay in the list, and this window shows neither them nor what is in them.
  if (!treeFields[kind] || parent && !get(parent)) return [];
  const item = kind === 'project' ? node('group','',[],{id,path:''}) : topic('','',{id});
  item.listed = true;
  put(item,change);
  const {fields} = shared.get(id);
  if (kind === 'chat') {
    item.path = fields.folder ?? '';
    if (fields.harness) item.stored = storedChat(fields);
  }
  setRow(item,fields);
  return kind === 'chat' && !item.parked && item.awake && shell.isReal(item) ? [item] : [];
}
// The app stores a window only now and then. After a crash or a power cut the first message of a chat can be in the list, and
// the chat is still empty in the older window. It has the same ID, so it becomes this row.
function takeRow(item, change) {
  if (item.type !== 'topic' || !isDraft(item) || item.gone || item.closed || item.forking) return [];
  item.listed = true;
  moveRow(item,change);
  setRow(item,shared.get(item.id).fields);
  return [];
}
function moveRow(item, change) {
  // It goes into a row that this window does not show.
  if (change.parent && !get(change.parent)) return;
  item.parent.children.splice(item.parent.children.indexOf(item),1);
  put(item,change);
}
function setRow(item, fields) {
  const isChat = item.type === 'topic',names = treeFields[isChat ? 'chat' : 'project'];
  const whole = shared.get(item.id).fields,before = isChat && {...shell.placeOf(item),harness:item.harness};
  for (const [field,name] of Object.entries(names)) {
    if (!(field in fields)) continue;
    const told = fields[field] ?? withoutValue[name],value = isChat && field === 'name' ? chatNameOf(told) : told;
    if (value === undefined) delete item[name];
    else item[name] = value;
  }
  if (!isChat) return;
  if (item.parked) item.unread = false;
  if ('asleep' in fields) item.awake = !fields.asleep;
  if (fields.read) readUntil(item,fields.read);
  if (!whole.harness || !PLACE.concat('name').some(name => name in fields)) return;
  const isOther = before.session !== whole.session || !whole.session && !isSameValue(before.fork,whole.fork)
    || isClown(item) && before.harness && before.harness !== whole.harness;
  if (isOther) return openAgain(item,storedChat(whole));
  setPlace(item,whole,fields);
}
/** What the page of a chat starts with. */
const storedChat = ({name,harness,folder,machine,model,level,session,fork,former,choice,named,terminals,clown}) => ({
  title:chatNameOf(name),named,terminals,
  state:{harness,folder:folder ?? '~',model,level,...(machine && {machine}),...(clown && {clown})},
  // former: the sessions of the agents that it had before, see real/feed.js.
  ...((session || fork || former?.length) && {real:{session,fork,former,choice}})
});
// An open page hears the folder, the model and the title of its agent from the session itself.
function setPlace(item, whole, fields) {
  const {name,named,terminals} = whole,isOpen = shell.ready(item.id);
  shell.edit(item,chat => {
    if ('terminals' in fields) chat.terminals = terminals;
    if (isOpen) return;
    const {title,state,real,named} = storedChat(whole);
    Object.assign(chat,{title,named,state:{...chat.state,...state}});
    if (real) chat.real = {...chat.real,...real};
  });
  if (!isOpen || !('name' in fields || 'named' in fields)) return;
  const {demo} = shell.frame(item.id).contentWindow;
  if (named) demo.rename(name);
  else if (shell.isNamed(item)) demo.resetName();
}
// Another window sent the first message again, or the first one at all.
function openAgain(item, stored) {
  const isSeen = workspace.shown(item.id);
  // They belong to the chat and not to its session. The first chat gets another ID below, so its page is found only now.
  const draft = shell.draftOf(item),annotations = shell.commentsOf(item);
  const next = item.main ? takeFromMain(item) : item;
  shell.replace(next,{...stored,annotations},draft);
  if (state.selected === next) return selectTopic(next,true,next.parked);
  if (isSeen) shell.open(next.id);
  else if (next.awake && !next.parked) openLater([next]);
}
// The page of the first chat holds the sidebar, so it cannot open again. An ordinary chat takes its row.
function takeFromMain(main) {
  const {main:_,...row} = main,item = {...row};
  for (const child of item.children) child.parent = item;
  main.parent.children.splice(main.parent.children.indexOf(main),1,item);
  if (state.selected === main) state.selected = item;
  main.id = newId();
  delete main.listed;
  keepMain(Object.assign(main,{gone:true}));
  return item;
}
// These rows are in the archive or deleted now. Who reads one of them goes on with the next tab, or with a chat near it.
function leaveRows(items) {
  const isLeft = chat => chat?.type === 'topic' && !chat.parked && !chat.gone && !items.includes(chat),{selected} = state;
  const near = items.includes(selected) && (ancestors(selected).findLast(isLeft) ?? neighbor(selected,items));
  const next = items.map(({id}) => workspace.drop(id)).findLast(id => id && isLeft(get(id)));
  if (items.includes(selected)) selectTopic(next ? get(next) : isLeft(near) ? near : launcher(state.root),true);
}
function removeRow(item) {
  const chats = rowsFrom(item.id).filter(({type}) => type === 'topic'),main = chats.find(chat => chat.main);
  for (const chat of chats) {
    // The empty first chat of this window can stand in a project that is gone.
    if (chat === main && !chat.harness) continue;
    windows.delete(chat);
    shell.drop(chat);
    forgetOpening(chat);
  }
  item.parent.children.splice(item.parent.children.indexOf(item),1);
  if (main) keepMain(main);
}
