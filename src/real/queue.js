// What the user does with the messages that wait for the agent: send one now, edit it, take it out and bring it back.
// The agent host keeps them, see real/waiting.js.
const SEND_NOW = '_app.circus/outbox/send_now';
const HOLD = '_app.circus/outbox/hold';
const RELEASE = '_app.circus/outbox/release';
const UNDO_MS = 6000;

/**
 * conversation: see real/conversation.js. facts(): what the agent can do. ask(method, params): a request to the host.
 * cancel(id): withdraws the prompt with this ID. toContent(text): the text as content. send(text, choice): see real/chat.js.
 * changed(): draws the chat. failed(message): tells the user. afterMs(run, ms): a timer.
 */
module.exports = function createQueue({conversation,facts,ask,cancel,toContent,send,changed,failed,afterMs = setTimeout}) {
  // The messages that the user took out a moment ago: {entry, next, isBack, end, promise}.
  let removed = [];

  const isAtHost = entry => !!facts()?.keeps && !entry.local && (entry.isKept || !!facts().givesBack);
  function endUndo(own) {
    removed = removed.filter(other => other !== own);
    changed();
  }
  async function askFor(entry, method, params) {
    try {
      await ask(method,{requestId:entry.id,...params});
    } catch (error) {
      // The agent took the message meanwhile.
      if (!conversation.isQueued(entry.id)) return false;
      throw error;
    }
    return true;
  }
  return {
    /** What the user can do with this message. The host cannot reach one that Codex or Claude Code has already. */
    can:entry => ({now:isAtHost(entry) && !entry.command,edit:isAtHost(entry),remove:isAtHost(entry) || !!entry.local}),
    /** The last of them goes first, so the agent gets all of them in their order. */
    async sendNow(entries) {
      for (const entry of entries) entry.isGoing = true;
      changed();
      try {
        for (const entry of entries.toReversed()) await askFor(entry,SEND_NOW);
      } catch (error) {
        for (const entry of entries) entry.isGoing = false;
        failed(error.message);
        changed();
      }
    },
    /** Nobody gets this message until release(). Fails when the agent has it already. */
    async hold(entry) {
      if (!await askFor(entry,HOLD)) throw new Error('The agent has this message already');
    },
    /** text: the new one, or nothing when it stays as it is. */
    async release(entry, text) {
      const prompt = text === undefined ? undefined : await toContent(text);
      if (!await askFor(entry,RELEASE,prompt && {prompt})) throw new Error('The agent has this message already');
      if (prompt) conversation.change(entry,text);
      changed();
    },
    remove(entries) {
      const {queue} = conversation,next = queue[queue.indexOf(entries.at(-1)) + 1]?.id;
      for (const {id} of entries) {
        const entry = conversation.withdraw(id);
        if (!entry) continue;
        cancel(id);
        const own = {entry,next,...Promise.withResolvers()};
        own.end = bringBack => {
          own.isBack = bringBack;
          endUndo(own);
          own.resolve(bringBack ? send(entry.value,{later:entry.mode === 'follow-up',before:next}) : undefined);
        };
        removed.push(own);
        afterMs(() => removed.includes(own) && own.end(false),UNDO_MS);
      }
      changed();
    },
    /** What the user can still bring back, each with the ID of the message behind it. */
    removed:() => removed.map(({entry,next}) => ({entry,next})),
    undo() {
      for (const own of removed) own.end(true);
    },
    /**
     * For who sent the message. Undefined if nobody took it out. Otherwise it resolves when the user cannot bring it back
     * any more with {isGone: true}, or when the agent got it after all.
     */
    outcomeOf(id) {
      const own = removed.find(({entry}) => entry.id === id);
      return own?.promise.then(sent => own.isBack ? sent : {isGone:true});
    },
    /** The agent was faster than the user. */
    arrived(id) {
      const own = removed.find(({entry}) => entry.id === id);
      if (own) endUndo(own);
    }
  };
};
