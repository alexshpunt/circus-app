// When nothing came from a working agent, and what it did last. An agent that hangs looks like one that works, so the chat
// tells since when it is silent. See the states of agents in docs/design-chat.md.
const {SILENCE} = require('agents/state');
const {readRetry} = require('notice/words');

const EXTENSION_TEXT = 'app.circus/customType';
const MINUTE = 60_000;
// A command shows the time without output before it counts as silent.
const COMMAND_PAUSE = MINUTE;
// What the agent, its model and its commands do. All other updates come from the host or from extensions.
const NEWS = new Set(['user_message','user_message_chunk','agent_message','agent_message_chunk','agent_thought','agent_thought_chunk',
  'tool_call_update','tool_call_content_chunk','terminal_update','terminal_output_chunk','compaction_update','compaction_summary_chunk','token_usage']);

// A short `sleep` between two commands is no wait that the user has to see.
const SHORT_PAUSE = 5000;
/** Whether the running call only waits now. */
const isPause = (call, now) => !!call && call.wait >= SHORT_PAUSE && now < call.at + call.wait;

// The chat shows minutes, so the state changes once in a minute.
const wholeMinutes = ms => Math.floor(ms / MINUTE) * 60;

/**
 * session.heard: the time of the last news, on the clock of the journal. It is in the future while the agent makes a pause
 * that it told. isApart(update): the update is about work in the background, which goes on also when the agent hangs.
 */
function createSilence({session,isApart}) {
  return {
    /** The agent has something to do since this time. */
    begin(at) { session.heard = at; },
    take(update, at) {
      const {sessionUpdate:kind,title,_meta} = update,retry = kind === 'notice' && readRetry(title);
      if (retry) session.heard = at + 1000 * retry.pause;
      else if (NEWS.has(kind) && !_meta?.[EXTENSION_TEXT] && !isApart(update)) session.heard = at;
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
}
module.exports = {createSilence,isPause};
