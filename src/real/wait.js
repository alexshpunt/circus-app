// What an agent waits for after it stopped, in words: what it told with `circus work wait`, or what it started in its last
// turn and what still runs. An older program can be a server, which never ends. Helpers are chats, so the sidebar knows them.
const LONGEST = 80;
const cut = text => text.length > LONGEST ? text.slice(0,LONGEST).trimEnd() + '…' : text;
const firstLine = text => text.trim().split('\n')[0];

/** entries: what `circus work` stored, as {time, data}. The core adds "rested" when the agent stops after it told a wait. */
function toldWait(entries, since) {
  const own = entries.filter(({data}) => data.event !== 'talk'),at = own.findLastIndex(({data}) => data.event === 'wait');
  const after = own.slice(at + 1);
  if (at < 0 || own[at].time < since || after.length > 1 || after.some(({data}) => data.event !== 'rested')) return;
  return 'Waits: ' + cut(firstLine(own[at].data.reason));
}
/** programs: what the agent runs in the background, see real/background. */
module.exports = function waitOf({turn,entries,programs}) {
  if (!turn) return;
  const told = toldWait(entries,turn.at ?? 0);
  if (told) return told;
  const running = programs.filter(({isRunning,began}) => isRunning && began >= turn.started);
  if (running.length > 1) return `Waits for ${running.length} programs`;
  const [only] = running;
  return only && 'Waits for ' + cut(only.name || firstLine(only.command) || 'a program');
};
