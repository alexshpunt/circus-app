// When nothing came from a working agent, and what it did last. An agent that hangs looks like one that works, so the chat
// tells since when it is silent. See the states of agents in docs/design.md.
const {SILENCE} = require('agents/state');

const EXTENSION_TEXT = 'app.circus/customType';
const MINUTE = 60_000;
// A command shows the time without output before it counts as silent.
const COMMAND_PAUSE = MINUTE;
// What the agent, its model and its commands do. All other updates come from the host or from extensions.
const NEWS = new Set(['user_message','user_message_chunk','agent_message','agent_message_chunk','agent_thought','agent_thought_chunk',
  'tool_call_update','tool_call_content_chunk','terminal_update','terminal_output_chunk','compaction_update','compaction_summary_chunk','token_usage']);
// The host tells the pause before the next try only in these words.
const RETRY = /^Trying again(?: in (\d+) s)?\b/;

// The chat shows minutes, so the state changes once in a minute.
const wholeMinutes = ms => Math.floor(ms / MINUTE) * 60;

/**
 * session.heard: the time of the last news, on the clock of the journal. It is in the future while the agent makes a pause
 * that it told. session.retries: the agent said that it tries again, and nothing came since. isApart(update): the update is about work in the background, which goes on also when the agent hangs.
 */
module.exports = function createSilence({session,isApart}) {
  return {
    /** The agent has something to do since this time. */
    begin(at) {
      session.heard = at;
      session.retries = false;
    },
    take(update, at) {
      const {sessionUpdate:kind,title,_meta} = update,retry = kind === 'notice' && RETRY.exec(title);
      const isNews = NEWS.has(kind) && !_meta?.[EXTENSION_TEXT] && !isApart(update);
      if (retry) session.heard = at + 1000 * (retry[1] ?? 0);
      else if (isNews) session.heard = at;
      if (retry || isNews) session.retries = !!retry;
    },
    /**
     * The quiet of a turn, see agents/state. Nothing while there is news. findRunning(): the call that runs now, as
     * {what, at, wait}. wait: for how long it only waits, in ms.
     */
    quietAt(now, findRunning) {
      if (!(now - session.heard >= COMMAND_PAUSE)) return;
      const call = findRunning(),silent = now - Math.max(session.heard,call ? call.at + call.wait : 0);
      if (silent < (call ? COMMAND_PAUSE : 1000 * SILENCE)) return;
      return {kind:call ? 'command' : 'model',...(call && {what:call.what}),ran:wholeMinutes(now - (call?.at ?? session.heard)),silent:wholeMinutes(silent)};
    }
  };
};
