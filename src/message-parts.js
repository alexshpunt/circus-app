// What goes with the next message besides the text of the user, such as comments. The message does not know what the parts are.
/**
 * canSend(): the chat can take a message now. message(): the text of the user. submit(alt, {value, marks}): sends it all.
 * changed(): a part came, went or changed.
 */
module.exports = function createMessageParts({canSend,message,submit,changed}) {
  const parts = new Set();
  const each = name => (...values) => {for (const part of parts) part[name]?.(...values)};

  return {
    /**
     * part:
     *   has()             whether it has something for the next message
     *   take()            gives it away: {text, marks}. `marks` come back in returned() if the message was not delivered.
     *   rides             true: it goes only with a message that has something else, and does not make one
     *   hold(go, alt)     runs before the message goes, and calls go() when it can go. It can show progress or wait for the user.
     *   sent()            the message with take() went
     *   leaving(value)    any message goes, also one without this part
     *   returned(queue)   messages that were not delivered: [{marks}]
     *   drawn(row)        the chat drew this turn
     *   draftChanged()    the text of the user or the state of the chat changed
     *   shown()           the message with the marks is in the chat
     *   failNext()        the next message of this part does not go. Only the prototype calls it.
     *   snapshot(turns, queue)  what the chat saves for the next start
     * Only has() and take() are required. Returns {update(), remove()}. update() tells that has() changed.
     */
    add(part) {
      parts.add(part);
      changed();
      return {
        update:changed,
        remove() {
          if (parts.delete(part)) changed();
        }
      };
    },
    /** hasText: the user wrote something. */
    has:hasText => [...parts].some(part => (hasText || !part.rides) && part.has()),
    /** alt: the other way to send, see submit(). */
    send(alt) {
      const going = [...parts].filter(part => part.has());
      function next(index) {
        const part = going[index];
        if (part?.hold) return part.hold(() => next(index + 1),alt);
        if (part) return next(index + 1);
        if (!canSend()) return;
        // A part can have gone while another one waited.
        const taken = going.filter(part => parts.has(part)),given = taken.map(part => part.take()).filter(Boolean);
        const marks = given.flatMap(({marks = []}) => marks);
        const value = [message().trim(),...given.map(({text}) => text)].filter(Boolean).join('\n\n');
        // A part can fail. An empty message would stop the agent.
        if (!value) return;
        submit(alt,{value,...(marks.length && {marks})});
        for (const part of taken) part.sent?.();
      }
      next(0);
    },
    leaving:each('leaving'),returned:each('returned'),drawn:each('drawn'),draftChanged:each('draftChanged'),shown:each('shown'),failNext:each('failNext'),
    /** Returns nothing if no part saves anything, so that the chat keeps what it saved before. */
    snapshot(...values) {
      const saving = [...parts].filter(part => part.snapshot);
      return saving.length ? saving.flatMap(part => part.snapshot(...values)) : undefined;
    }
  };
};
