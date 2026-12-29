// Keeps the parts of the chats of this window and those of the list of all windows the same. See chat-parts.js and list/client.js.
const mergeDrafts = require('list/merge-drafts');
const mergeLists = require('list/merge-lists');

// The parts that the list has of each row: Map(row, Map(key, value)).
const knownParts = new Map(),editedChats = new Set();
// The keys of the parts that a chat of this window had. It takes only these out of the list.
const ownKeys = new Map();
const partsOf = id => knownParts.get(id) ?? knownParts.set(id,new Map()).get(id);

function editParts(item) {
  editedChats.add(item);
  operationLater();
}
/** The changes of the parts since the last time. */
function partChanges() {
  const changes = [];
  for (const item of editedChats) {
    if (!shared.has(item.id)) continue;
    const known = partsOf(item.id),parts = chatParts(item),before = ownKeys.get(item.id) ?? [];
    for (const key of new Set([...parts.keys(),...before])) {
      const value = parts.get(key) ?? null;
      if (isSamePart(key,value,known.get(key))) continue;
      known.set(key,value);
      changes.push({op:'part',row:item.id,key,value});
    }
    ownKeys.set(item.id,[...parts.keys()]);
  }
  editedChats.clear();
  return changes;
}
/** All parts of the chats of this window. */
function currentParts() {
  editedChats.clear();
  const all = [];
  for (const {id,kind} of shared.all()) {
    const item = kind === 'chat' && get(id);
    if (!item) continue;
    const parts = chatParts(item);
    ownKeys.set(id,[...parts.keys()]);
    for (const [key,value] of parts) {
      partsOf(id).set(key,value);
      all.push({row:id,key,value});
    }
  }
  return all;
}
/** Parts that another window changed: [{row, key, value}]. */
function takeParts(news) {
  // A comment and its picture come together, in any order.
  for (const {row,key,value} of news) partsOf(row).set(key,value);
  for (const [row,changed] of Map.groupBy(news,({row}) => row)) {
    const item = get(row);
    if (!item) continue;
    const known = partsOf(row),keys = new Set(changed.map(({key}) => key)),now = chatParts(item);
    for (const [key,value] of known) {
      const isNews = keys.has(key) || key.startsWith('comment/') && keys.has(value?.anchor?.shot?.picture);
      if (isNews && !isSamePart(key,now.get(key),value)) takePart(item,key,value);
    }
    ownKeys.set(row,[...chatParts(item).keys()]);
    // Another window can take out a picture that a new comment of this window has.
    editParts(item);
  }
}
function takePart(item, key, value) {
  if (key === 'draft') shell.takeDraft(item,value);
  else if (key.startsWith('comment/')) {
    const comment = value && commentWith(value,partsOf(item.id));
    if (comment !== undefined) shell.takeComment(item,key.slice('comment/'.length),comment);
  } else if (key.startsWith('extension/')) {
    const place = dataOf(item.id,key);
    noteData(place);
    extensionData.take(place.extension,place.name,value ?? undefined);
  }
}
/** What stays when two windows changed one part. */
function mergeParts({key,...values}) {
  if (key === 'draft') return mergeDrafts(values);
  const isList = value => value === null || value === undefined || Array.isArray(value);
  return key.startsWith('extension/') && isList(values.own) && isList(values.other) ? mergeLists(values) : values.own;
}
extensionData.onSet((extension, name) => {
  const item = get(noteData({extension,name}));
  if (item) editParts(item);
});
