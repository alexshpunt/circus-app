// After a start or a reload of the window every chat with a real agent opens again, not only those on the screen.
// An opened chat reads its session and connects to its agent, or sends the message that waits for a login. Chats that sleep and the archive stay asleep.

// Each session can start an agent and tell a long conversation, so only a few open at the same time.
const TOGETHER = 3;
let unopened = [];
const opening = new Set();

// The pages load one after another, so that the window answers meanwhile. The page that loaded calls the next one.
function openNext() {
  if (opening.size >= TOGETHER) return;
  // The user can archive a chat that waits, or open it first.
  const item = unopened.shift();
  if (!item) return;
  if (item.parked || !item.awake || shell.frame(item.id)) return openNext();
  opening.add(item.id);
  shell.open(item.id);
}
// The session of a chat opened or failed to open.
function sessionOpened(item) {
  const {id} = item;
  chatOpened(item);
  patchRest(item);
  if (opening.delete(id)) openNext();
}
// A chat that left the window never tells that it opened.
function forgetOpening({id}) {
  if (opening.delete(id)) openNext();
}
function openLater(chats) {
  unopened.push(...chats);
  openNext();
}
function reconnectAll() {
  unopened = topics(state.root).filter(item => item.awake && (shell.isReal(item) || shell.waits(item)) && !shell.frame(item.id));
  // Otherwise the chat on the screen still loads and goes first.
  if (shell.ready(state.selected.id)) openNext();
}
