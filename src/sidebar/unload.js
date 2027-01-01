// The page of a chat takes memory and time also while nobody looks at it. So it goes when its agent sleeps and the chat was not on
// the screen for a while. Then the chat is like one that sleeps after a start of the window: a press opens it again at the same place.

const UNSEEN_MS = 10 * 60_000,LOOK_MS = 30_000;
// Since when each open chat is not on the screen.
const unseen = new Map();

function unloadSleeping() {
  const now = Date.now();
  for (const {topic:item} of shell.frames()) {
    if (workspace.shown(item.id)) {
      unseen.delete(item);
      continue;
    }
    if (!unseen.has(item)) unseen.set(item,now);
    if (now - unseen.get(item) < UNSEEN_MS || item.awake || opening.has(item.id) || !shell.isReal(item)) continue;
    if (!shell.unload(item)) continue;
    unseen.delete(item);
    windows.delete(item);
  }
  for (const item of unseen.keys()) if (!shell.frame(item.id)) unseen.delete(item);
}
// Another agent or a program can wake the agent of a chat without a page. Its page opens again, so the sidebar shows the work.
function wakeUnloaded({agent,session,machine,message}) {
  if (message?.params?.update?.state !== 'running' && message?.method !== 'session/request_permission') return;
  const key = sessionKey({agent,session,machine});
  const item = topics(state.root).find(item => shell.isUnloaded(item) && sessionKey(shell.sessionOf(item)) === key);
  if (!item || shell.frame(item.id)) return;
  item.awake = true;
  patchAgents();
  openLater([item]);
}
function startUnloading() {
  setInterval(unloadSleeping,LOOK_MS);
  shell.agents?.watchSessions(wakeUnloaded);
}
