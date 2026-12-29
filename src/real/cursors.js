// The places of a session that its agent marked with cursors of ACP v2, each before or after a message. A place tells
// what the agent can do there: go on in a new chat (`fork`) or take the session back (`rewind`).
module.exports = function createCursors() {
  // {id, capabilities} by the side of a message, such as `after <ID>`.
  const known = new Map();
  const sideOf = cursorId => [...known].find(([,{id}]) => id === cursorId)?.[0];

  return {
    /** Takes a `cursor_update`. Later updates of a cursor can leave out its place, and what they leave out stays. */
    take({cursorId,anchor,capabilities}) {
      const side = anchor?.messageId ? `${anchor.position} ${anchor.messageId}` : sideOf(cursorId);
      if (!side) return;
      const before = known.get(side);
      if (capabilities === undefined && before?.id === cursorId) return;
      known.set(side,{id:cursorId,capabilities:capabilities ?? {}});
    },
    /** The ID of the cursor on this side of a message where the agent can do this. */
    find(side, ability) {
      const cursor = known.get(side);
      return cursor?.capabilities[ability] ? cursor.id : undefined;
    },
    /** Where a cursor is: {position, messageId}. */
    placeOf(cursorId) {
      const [position,messageId] = sideOf(cursorId)?.split(' ') ?? [];
      return position && {position,messageId};
    },
    /** The agent forgot this message. */
    forget(messageId) {
      for (const position of ['before','after']) known.delete(`${position} ${messageId}`);
    },
    /** Those of an older part or of the reader before. What this one heard itself is newer. */
    keep(others) {
      for (const [side,cursor] of others.entries()) if (!known.has(side)) known.set(side,cursor);
    },
    entries:() => known.entries()
  };
};
