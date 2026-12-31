// What the user or an agent does in the sidebar is one named operation on the list, see list/rows.js. The functions of the
// sidebar change the tree in place. The operation comes from a comparison of the tree before and after them.

const shared = require('list/rows')();
const LATER_MS = 1000;
let pending = null,later = 0;
// takeOperation: the shared list. watchOperation: whoever follows all changes of the tree, also those from outside.
// moreChanges(): what changed in the chats besides their rows, see shared-parts.js.
// watchRows(): the clowns look at their rows again.
let takeOperation,watchOperation,moreChanges,watchRows;

/** All changes of the list in this turn are one operation. The first name in the turn counts, because one action can be a
 * part of another one. Without a name the list changes by itself, such as with a new title from an agent. */
function operation(name) {
  // What an agent changed before is no part of what the user does now.
  if (name && !pending) endLater();
  if (!pending) {
    pending = {removed:[]};
    queueMicrotask(endOperation);
  }
  pending.name ??= name;
}
/** For what comes with each key and each line of an answer: the whole list is compared once a second at most. */
function operationLater() {
  later ||= setTimeout(endLater,LATER_MS);
}
function endLater() {
  if (!later) return;
  clearTimeout(later);
  later = 0;
  collect('Update');
}
// These rows went for good. The comparison never says so by itself.
function removed(...items) {
  operation();
  pending.removed.push(...items.map(({id}) => id));
}
// The list as it is at the start of the window, so that only what comes after it is a change.
const startOperations = () => guarded(() => {shared.compare(sharedRows())});
function endOperation() {
  // It ended early, before a change from outside.
  if (!pending) return;
  const {name,removed} = pending;
  pending = null;
  collect(name,removed);
}
// The tree is right also when the comparison fails, so the window goes on.
function guarded(step) {
  try {step()}
  catch (error) {console.error('The changes of the list were not collected:',error)}
}
const collect = (name = 'Update',removed = []) => guarded(() => {
  const changes = shared.compare(sharedRows());
  // A helper that stays has moved out by now.
  const gone = removed.filter(shared.has).map(id => ({op:'remove',id}));
  shared.apply(gone);
  changes.push(...gone);
  if (takeOperation) changes.push(...moreChanges());
  if (!changes.length) return;
  takeOperation?.({name,changes});
  watchOperation?.({name,changes});
  watchRows?.();
  for (const frame of shell.frames()) if (frame.topic && shell.ready(frame.topic.id)) for (const part of ['tasks','memory']) frame.contentWindow.demo[part]?.moved();
});
/** All that changed until now becomes an operation at once. */
function endOperations() {
  endOperation();
  endLater();
}
/** A copy of the rows as they are now. No change is still on its way. */
function currentRows() {
  endOperations();
  return structuredClone(sharedRows());
}

// An empty new chat, a fork that has no session yet and a chat that the host still calls closed stay in this window. A launch
// that failed keeps its row, and so does a new chat that had a draft.
const isShared = item => !item.gone && (item.type === 'group' || !item.forking && !item.closed && (item.harness || shared.has(item.id) || shell.agents && sharedDraft(item)));
function sharedRows(place = state.root) {
  const parent = place === state.root ? null : place.id;
  return place.children.filter(isShared).flatMap(item => [{id:item.id,parent,...(item.type === 'group' ? projectRow(item) : chatRow(item))},...sharedRows(item)]);
}
const projectRow = ({name,path,appearance,parked,closedWith,hidden,private:isPrivate,personalMemory,lastLaunch}) =>
  ({kind:'project',fields:{name,folder:path,appearance,archived:parked,archivedWith:closedWith,hidden,private:isPrivate,personal_memory:personalMemory,lastLaunch}});
function chatRow(item) {
  const {name,harness,appearance,parked,closedWith,hidden,awake,read,clown,source,recall} = item,session = shell.sessionOf(item);
  return {kind:'chat',identity:session && JSON.stringify([session.machine ?? '',session.agent,session.session]),
    fields:{name,harness,appearance,archived:parked,archivedWith:closedWith,hidden,asleep:awake === false,read,clown,source,recall,...(harness && placeOf(item))}};
}
// Until its first message a chat follows the last launch of its window. After it, the page can clear a model or a level that its
// agent does not offer here. Another window can have it, so the list keeps it for this session.
function placeOf(item) {
  const place = shell.placeOf(item),known = shared.get(item.id)?.fields;
  if (!known || known.harness !== item.harness || known.session !== place.session) return place;
  return {...place,model:place.model ?? known.model,level:place.level ?? known.level};
}
