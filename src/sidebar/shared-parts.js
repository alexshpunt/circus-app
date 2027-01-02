// Keeps the parts of the chats of this window and those of the list of all windows the same. See chat-parts.js and list/client.js.
const mergeDrafts = require('list/merge-drafts');
const mergeLists = require('list/merge-lists');

// The parts that the list has of each row: Map(row, Map(key, value)).
const knownParts = new Map(),editedChats = new Set();
// The keys of the parts that a chat of this window had. It takes only these out of the list.
const ownKeys = new Map();
// The data of extensions that this window changed. Another window of the app writes to the same storage, and tells its own changes.
const editedData = new Set();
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
      if (key.startsWith('extension/') && !editedData.delete(item.id + key) || isSamePart(key,value,known.get(key))) continue;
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
/** What the next start needs to find changes of an earlier version, which does not know the list: {ID of a chat: {draft, comments}}. */
function toldParts() {
  const all = {};
  for (const {id,kind} of shared.all()) {
    const item = kind === 'chat' && get(id),draft = item && sharedDraft(item),comments = item ? shell.commentsOf(item).map(({id}) => id) : [];
    if (draft || comments.length) all[id] = {draft:draft && {text:draft.text,quoted:draft.quoted},comments};
  }
  return all;
}
/** The drafts and comments that such a version added. It cannot tell an empty draft from one with files, which no start keeps. */
function editedParts(told) {
  const changes = [];
  if (told) for (const {id,kind} of shared.all()) {
    const item = kind === 'chat' && get(id),{draft,comments = []} = told[id] ?? {};
    if (item) for (const [key,value] of chatParts(item)) {
      const isDraft = key === 'draft' && value.text && value.text !== draft?.text;
      if (isDraft) changes.push({op:'part',row:id,key,value,was:draft ?? null});
      if (key.startsWith('comment/') && !comments.includes(key.slice('comment/'.length))) changes.push({op:'part',row:id,key,value,was:null});
    }
  }
  return changes;
}
/** Parts that another window changed: [{row, key, value}]. */
function takeParts(news) {
  const before = new Map();
  // A comment and its picture come together, in any order.
  for (const {row,key,value} of news) {
    before.set(row + key,partsOf(row).get(key));
    partsOf(row).set(key,value);
    // Another window of this app can have made this data after the start of this one.
    if (key.startsWith('extension/')) noteData(dataOf(row,key));
  }
  for (const [row,changed] of Map.groupBy(news,({row}) => row)) {
    const item = get(row);
    if (!item) continue;
    const known = partsOf(row),keys = new Set(changed.map(({key}) => key)),now = chatParts(item);
    for (const [key,value] of known) {
      const isNews = keys.has(key) || key.startsWith('comment/') && keys.has(value?.anchor?.shot?.picture);
      // Another window of this app already wrote the data of an extension into the storage, but the extension here has the old one.
      const shows = key.startsWith('extension/') ? before.get(row + key) : now.get(key);
      if (isNews && !isSamePart(key,shows,value)) takePart(item,key,value,isSamePart(key,shows,now.get(key)));
    }
    ownKeys.set(row,[...chatParts(item).keys()]);
    followDraft(item);
    // Another window can take out a picture that a new comment of this window has.
    editParts(item);
  }
}
/** isAsBefore: nobody changed the stored data of the extension since this window told it. */
function takePart(item, key, value, isAsBefore) {
  if (key === 'draft') shell.takeDraft(item,value);
  else if (key.startsWith('comment/')) {
    const comment = value && commentWith(value,partsOf(item.id));
    if (comment !== undefined) shell.takeComment(item,key.slice('comment/'.length),comment);
  } else if (key.startsWith('extension/')) {
    const place = dataOf(item.id,key);
    noteData(place);
    // Otherwise another window of this app has a newer change on its way, and the news after it have both.
    if (isAsBefore) extensionData.take(place.extension,place.name,value ?? undefined);
    else extensionData.tell(place.extension,place.name);
  }
}
/** What stays when two windows changed one part. */
function mergeParts({key,...values}) {
  if (key === 'draft') return mergeDrafts(values);
  const isList = value => value === null || value === undefined || Array.isArray(value);
  return key.startsWith('extension/') && isList(values.own) && isList(values.other) ? mergeLists(values) : values.own;
}
extensionData.onSet((extension, name) => {
  const {row,key} = dataPlace({extension,name}) ?? {};
  if (!row) return;
  noteData({extension,name});
  editedData.add(row + key);
  editParts(get(row));
});
