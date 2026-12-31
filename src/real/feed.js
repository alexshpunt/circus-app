// What the chat shows of several sessions as one conversation. A clown keeps its chat when it gets another agent. The new agent has
// a session of its own, and the sessions of the agents before it stand above it, only to read.
const createConversation = require('real/conversation');

/**
 * own: the conversation of the session where the chat goes on. agent(): its agent.
 * former: the sessions before it, the oldest first: [{harness, session}]. options: what each conversation gets.
 * loadPart({harness, session}, before): resolves with a part of our history.
 * Returns the conversation with the turns of all sessions. Without former sessions it is as `own`.
 */
module.exports = function createFeed({own,agent,former = [],options,loadPart}) {
  // The chat holds this list, so it stays the same one.
  const turns = former.length ? [] : own.turns;
  // The former sessions that are here, the oldest first: {at, conversation}. at: the place in `former`.
  const parts = [];
  // Between them and the own session is a gap as long as that one has an older part.
  const shownParts = () => own.before ? [] : parts;
  const partOf = turn => shownParts().find(({conversation}) => conversation.turns.includes(turn));

  // The place of a part in a former session: {at, before}. An own session has only the text of the host.
  const endOf = at => at < 0 ? undefined : {at};
  function nextPlace() {
    const [first] = parts;
    if (!first) return endOf(former.length - 1);
    const {before} = first.conversation;
    return before ? {at:first.at,before} : endOf(first.at - 1);
  }
  function sync() {
    if (!former.length) return;
    const all = [...shownParts().flatMap(({conversation}) => conversation.turns),...own.turns];
    if (all.length !== turns.length || all.some((turn, n) => turn !== turns[n])) turns.splice(0,Infinity,...all);
  }

  return Object.create(own,Object.getOwnPropertyDescriptors({
    turns,sync,
    get before() { return own.before ?? nextPlace(); },
    get first() { return own.first - shownParts().reduce((count, {conversation}) => count + conversation.turns.length,0); },
    turnOf:id => own.turnOf(id) ?? shownParts().map(({conversation}) => conversation.turnOf(id)).find(Boolean),
    /** Loads the part before all that is here when the own session has no older one. Resolves with it. */
    async loadFormer() {
      const {at,before} = nextPlace(),part = await loadPart(former[at],before);
      if (before) parts[0].conversation.addOlder(part,before);
      else {
        const conversation = createConversation(options);
        conversation.takePage(part);
        parts.unshift({at,conversation});
      }
      sync();
      return part;
    },
    /** A part for who only reads: {turns, before}. load(before): a part of the own session. */
    async read(place, load) {
      const isFormer = typeof place === 'object',page = await (isFormer ? loadPart(former[place.at],place.before) : load(place));
      const before = page.before && (isFormer ? {at:place.at,before:page.before} : page.before);
      return {turns:own.turnsOf(page),before:before || endOf((isFormer ? place.at : former.length) - 1)};
    },
    /** The former sessions with a part that is not here, as the search of the host takes them. */
    unread() {
      return former.flatMap(({harness,session}, at) => {
        const part = shownParts().find(part => part.at === at),before = part?.conversation.before;
        return part && !before ? [] : [{agent:harness,session,...(before && {before})}];
      });
    },
    /** The former session of a turn: {harness, session, before, conversation}, or nothing. before: those before it. */
    formerOf(turn) {
      const part = partOf(turn);
      return part && {...former[part.at],before:former.slice(0,part.at),conversation:part.conversation};
    },
    /** The agent that goes on with this turn after another one, or nothing. */
    newAgentAt(turn) {
      if (turn === own.turns[0]) return former.length && !own.before ? agent() : undefined;
      const part = partOf(turn);
      return part?.at && turn === part.conversation.turns[0] && !part.conversation.before ? former[part.at].harness : undefined;
    }
  }));
};
