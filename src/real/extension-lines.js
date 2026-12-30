// The lines that extensions of the agent keep in its terminal, below and above the field for messages. Each one stays until
// the extension changes or removes it, or until the process of the session is gone. They are no part of the conversation,
// so a change of them draws nothing in the chat.
const KINDS = {'_app.circus/status':'status','_app.circus/widget':'widget'};
// Colors and links of a terminal, and signs that it does not show.
const TERMINAL_CODES = /\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b\[[0-?]*[ -/]*[@-~]|\x1b.|[\0-\x08\x0b-\x1f\x7f]/g;

const isEnd = text => /^(Exited|Lost the connection)/.test(text);
const plain = text => String(text).replace(TERMINAL_CODES,'');

/** Whether an extension wrote the text for another program. */
function isData(text) {
  if (!/^\s*[[{]/.test(text)) return false;
  try { return !!JSON.parse(text); } catch { return false; }
}
function readStatus(text) {
  const line = plain(text).replace(/\s+/g,' ').trim();
  return isData(line) ? '' : line;
}
const readWidget = lines => lines.map(line => plain(line).trimEnd()).join('\n').replace(/^\n+|\n+$/g,'');

/** changed(): something is different for the user. */
module.exports = function createExtensionLines(changed) {
  // What the extensions sent last, and what of it the user can see, by the ID of the line.
  const sent = new Map(),shown = new Map();

  function clear() {
    sent.clear();
    if (!shown.size) return;
    shown.clear();
    changed();
  }
  function put(kind, {key,text,lines}) {
    const id = kind + '/' + key,value = (kind === 'widget' ? lines?.join('\n') : text) ?? '';
    // One extension can send the same value thousands of times in a second.
    if (value === (sent.get(id) ?? '')) return;
    if (value) sent.set(id,value);
    else sent.delete(id);
    const visible = value && (kind === 'widget' ? readWidget(lines) : readStatus(text));
    if (visible === (shown.get(id)?.text ?? '')) return;
    if (visible) shown.set(id,{id,kind,name:String(key),text:visible});
    else shown.delete(id);
    changed();
  }
  return {
    /** Reads a line of the journal. Returns whether it has nothing for the conversation. */
    take({text,message}) {
      if (text && isEnd(text)) clear();
      const kind = KINDS[message?.method];
      if (kind) put(kind,message.params);
      return !!kind;
    },
    clear,
    /** [{id, kind, name, text}], by the name, so that a line that comes and goes keeps its place. */
    list:() => [...shown.values()].sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
  };
};
