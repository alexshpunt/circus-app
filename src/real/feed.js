// What the chat shows of several sessions as one conversation. A chat can change its agent. The new one has a session of its own,
// and an agent that comes back goes on in its former one. So a session can have several parts of the chat, here called stays.
const createConversation = require('real/conversation');

/**
 * own: the conversation of the session where the chat goes on. agent(): its agent. session(): its ID.
 * former: the stays before this one, the oldest first: [{harness, session, until}]. until: when the chat left the session.
 * options: what each conversation gets. loadPart({harness, session}, before): resolves with a part of our history.
 * loaded: {conversations, first}, what conversations() gave in the chat with the agent before.
 * Returns the conversation with the turns of all sessions. Without former sessions it is as `own`.
 */
module.exports = function createFeed({own,agent,session,former = [],options,loadPart,loaded}) {
  // The chat holds this list, so it stays the same one.
  const turns = former.length ? [] : own.turns;
  // The conversations of the former sessions that are here, by the session.
  const others = new Map(loaded?.conversations);
  let {first} = loaded ?? own;
  const {toClock = at => at} = options;

  const isOwn = at => at === former.length || former[at].session === session();
  const conversationOf = at => isOwn(at) ? own : others.get(former[at].session);
  // Without a time the whole session belongs to its last stay.
  const isBefore = (turn, {until}) => !!until && (turn.started ?? toClock(turn.at)) <= toClock(Date.parse(until));
  // For the turns of the session of this stay: the stay that each one belongs to.
  function staysOf(at) {
    const isSame = isOwn(at) ? isOwn : other => !isOwn(other) && former[other].session === former[at].session;
    const stays = [...former.keys(),former.length].filter(isSame);
    return turn => stays.find(stay => stay < former.length && isBefore(turn,former[stay])) ?? stays.at(-1);
  }
  // all: turns of its session. isWhole: some are from before the stay, so its start is there.
  function partAt(at, all) {
    const stayOf = staysOf(at);
    return {turns:all.filter(turn => stayOf(turn) === at),isWhole:all.some(turn => stayOf(turn) < at)};
  }

  // The stays that are here without a gap, the oldest first, and the place of the part before them.
  function look() {
    const shown = [];
    for (let at = former.length; at >= 0; at--) {
      const conversation = conversationOf(at);
      if (!conversation) return {shown,next:{at}};
      const {before} = conversation,{turns,isWhole} = partAt(at,conversation.turns);
      shown.unshift({at,conversation,turns});
      if (before && !isWhole) return {shown,next:at === former.length ? before : {at,before}};
    }
    return {shown};
  }
  const partOf = turn => look().shown.find(part => part.turns.includes(turn));
  function sync() {
    if (!former.length) return;
    const all = look().shown.flatMap(part => part.turns),at = all.indexOf(turns[0]);
    // The others keep their numbers when older turns come in front.
    if (at > 0) first -= at;
    if (all.length !== turns.length || all.some((turn, n) => turn !== turns[n])) turns.splice(0,Infinity,...all);
  }

  return Object.create(own,Object.getOwnPropertyDescriptors({
    turns,sync,
    get before() { return look().next; },
    get first() { return former.length ? first : own.first; },
    turnOf:id => own.turnOf(id) ?? [...others.values()].map(conversation => conversation.turnOf(id)).find(turn => turns.includes(turn)),
    /** What is here, for the chat with the next agent. */
    conversations() {
      return {conversations:[...others,[session(),own]],first:former.length ? first : own.first};
    },
    /** The session is a copy of the one with the ID `source`, with all its stays. */
    becomeCopy(source) {
      for (const stay of former) if (stay.session === source) stay.session = session();
    },
    /** Loads the part before all that is here when it is not the end of the own session. Resolves with it. */
    async loadFormer() {
      const {at,before} = look().next,part = await loadPart(former[at],before),{session} = former[at];
      if (before) conversationOf(at).addOlder(part,before);
      else {
        const conversation = createConversation(options);
        conversation.takePage(part);
        others.set(session,conversation);
      }
      sync();
      return part;
    },
    /** A part for who only reads: {turns, before}. load(before): a part of the own session. */
    async read(place, load) {
      const isFormer = typeof place === 'object',at = isFormer ? place.at : former.length;
      const page = await (isFormer ? loadPart(former[at],place.before) : load(place));
      const {turns,isWhole} = partAt(at,own.turnsOf(page));
      const before = !page.before || isWhole ? at > 0 ? {at:at - 1} : undefined : isFormer ? {at,before:page.before} : page.before;
      return {turns,before};
    },
    /** The former sessions with a part that is not here, as the search of the host takes them. */
    unread() {
      const sessions = new Map(former.flatMap(({harness,session}, at) => isOwn(at) ? [] : [[session,harness]]));
      const {shown} = look();
      return [...sessions].flatMap(([session,agent]) => {
        const conversation = shown.find(part => former[part.at]?.session === session)?.conversation,before = conversation?.before;
        return conversation && !before ? [] : [{agent,session,...(before && {before})}];
      });
    },
    /** The former stay of a turn: {harness, session, before, conversation}, or nothing. before: those before it. */
    formerOf(turn) {
      const part = partOf(turn);
      return part && part.at < former.length ? {...former[part.at],before:former.slice(0,part.at),conversation:part.conversation} : undefined;
    },
    /** The agent that goes on with this turn after another one, or nothing. */
    newAgentAt(turn) {
      const {shown,next} = look(),at = shown.findIndex(part => part.turns[0] === turn);
      const nameOf = at => at === former.length ? agent() : former[at].harness;
      // The start of this stay can be in the part that is not here.
      if (at < 0 || !shown[at].at || !at && next && (typeof next === 'string' || next.before)) return;
      const last = shown.slice(0,at).findLast(part => part.turns.length)?.at ?? shown[at].at - 1;
      return nameOf(last) === nameOf(shown[at].at) ? undefined : nameOf(shown[at].at);
    }
  }));
};
