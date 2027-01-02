// A new chat with something in it keeps its row, also while another chat is on the screen. An empty one goes out of sight, and the next
// new chat takes its place. So a text never seems to be lost, and never comes back in a chat that the user called new.

/** Whether an empty chat would lose something: a text, a file, a comment on a file or a page, or a terminal of the user that runs. */
function isBegun(item) {
  if (!isDraft(item) || item.gone) return false;
  const {text,attached,refs,quoted,waits,fields} = shell.draftOf(item) ?? {};
  return !!(text?.trim() || attached?.length || refs?.length || quoted || waits || fields?.hasFiles)
    || shell.commentsOf(item).length > 0 || terminalsOf(item).length > 0;
}
/** A new chat can take this one. */
const isUnused = item => isDraft(item) && !item.gone && !item.hidden && !isBegun(item);
/** The row is there only while the chat is on the screen. */
const isFleeting = item => isDraft(item) ? !isBegun(item) : isEmptyTab(item);

// The chats that had something in them at the last look.
const begun = new WeakSet();
/** The draft can change also in a chat behind another one, such as when a recording becomes text or another window changes it. */
function followDraft(item) {
  const now = isBegun(item);
  if (now === begun.has(item)) return;
  if (now) begun.add(item);
  else begun.delete(item);
  const row = tree.querySelector(`.row[data-id="${item.id}"]`);
  if (row && (now || item === state.selected || workspace.open(item.id))) patchAction(row,item);
  else render();
}
// Nothing brings a draft back, so the question always comes.
function askToDeleteDraft(item) {
  // No state: a new chat has no side panel. It has a terminal only if the user started one during a launch that failed then.
  const ends = terminalsOf(item).length ? ' Your terminals in it end.' : '';
  ask({item,label:'Delete new chat',yes:'Delete',run:() => removeAtOnce(item),
    text:`Delete <strong>${esc(item.name)}</strong>? You cannot restore what is in it.${ends}`});
}
