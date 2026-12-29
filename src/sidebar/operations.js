// What the user or an agent does in the sidebar is one named operation on the list, see list/rows.js. The functions of the
// sidebar change the tree in place. The operation comes from a comparison of the tree before and after them.

const shared = require('list/rows')();
let pending = null,takeOperation;

/** All changes of the list in this turn are one operation. The first name in the turn counts, because one action can be a
 * part of another one. Without a name the list changes by itself, such as with a new title from an agent. */
function operation(name) {
  if (!pending) {
    pending = {removed:[]};
    queueMicrotask(endOperation);
  }
  pending.name ??= name;
}
// These rows went for good. The comparison never says so by itself.
function removed(...items) {
  operation();
  pending.removed.push(...items.map(({id}) => id));
}
// The list as it is at the start of the window, so that only what comes after it is a change.
const startOperations = () => {shared.compare(sharedRows())};
function endOperation() {
  const {name = 'Update',removed} = pending;
  pending = null;
  const changes = shared.compare(sharedRows());
  // A helper that stays has moved out by now.
  const gone = removed.filter(shared.has).map(id => ({op:'remove',id}));
  shared.apply(gone);
  changes.push(...gone);
  if (changes.length) takeOperation?.({name,changes});
}

// An empty new chat and a fork that has no session yet stay in this window. A launch that failed keeps its row.
const isShared = item => !item.gone && (item.type === 'group' || !item.forking && (item.harness || shared.has(item.id)));
function sharedRows(place = state.root) {
  const parent = place === state.root ? null : place.id;
  return place.children.filter(isShared).flatMap(item => [{id:item.id,parent,...(item.type === 'group' ? projectRow(item) : chatRow(item))},...sharedRows(item)]);
}
const projectRow = ({name,path,appearance,parked,closedWith,hidden,lastLaunch}) =>
  ({kind:'project',fields:{name,folder:path,appearance,archived:parked,archivedWith:closedWith,hidden,lastLaunch}});
function chatRow(item) {
  const {name,harness,appearance,parked,closedWith,hidden,awake,unread,done} = item,session = shell.sessionOf(item);
  return {kind:'chat',identity:session && JSON.stringify([session.machine ?? '',session.agent,session.session]),
    fields:{name,harness,appearance,archived:parked,archivedWith:closedWith,hidden,asleep:awake === false,unread,done,...shell.placeOf(item)}};
}
