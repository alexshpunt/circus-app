// What the user began in a chat and did not send belongs to its row in the list, so each window has it. See list/client.js.

// The parts that the list has of each row, by their key: Map(row, Map(key, value)).
const knownParts = new Map(),changedChats = new Set();
const partsOf = id => knownParts.get(id) ?? knownParts.set(id,new Map()).get(id);

// The files of a draft are only in the page where the user added them.
function withoutFiles({content,...node}) {
  const isFile = ({type,attrs}) => type === 'image' && attrs.src.startsWith('attachment:');
  return {...node,...(content && {content:content.filter(each => !isFile(each)).map(withoutFiles)})};
}
/** The draft of a chat as the list has it, or null. */
function sharedDraft(item) {
  const {text,rich,quoted} = shell.draftOf(item) ?? {};
  return text || quoted ? {text,...(rich && {rich}),...(quoted && {quoted:withoutFiles(quoted)})} : null;
}
// Each window chooses for itself how it shows the text, so `rich` alone is no change.
const draftKey = draft => JSON.stringify([draft?.text ?? '',draft?.quoted]);
const isSameDraft = (one, other) => draftKey(one) === draftKey(other);

/** The changes of the parts since the last time. */
function partChanges() {
  const changes = [];
  for (const item of changedChats) {
    if (!shared.has(item.id)) continue;
    const draft = sharedDraft(item),known = partsOf(item.id);
    if (isSameDraft(draft,known.get('draft'))) continue;
    known.set('draft',draft);
    changes.push({op:'part',row:item.id,key:'draft',value:draft});
  }
  changedChats.clear();
  return changes;
}
/** All parts of the chats of this window. */
function currentParts() {
  changedChats.clear();
  const parts = [];
  for (const {id,kind} of shared.all()) {
    const draft = kind === 'chat' && get(id) && sharedDraft(get(id));
    if (!draft) continue;
    partsOf(id).set('draft',draft);
    parts.push({row:id,key:'draft',value:draft});
  }
  return parts;
}
/** Parts that another window changed. */
function takeParts(parts) {
  for (const {row,key,value} of parts) {
    const item = get(row);
    partsOf(row).set(key,value);
    if (item && key === 'draft' && !isSameDraft(sharedDraft(item),value)) shell.takeDraft(item,value);
  }
}
