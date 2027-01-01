// The conversation that the chat shows. When its agent tells the conversation again, a second reader takes
// the replay. The chat changes only when the replay is complete, in one step, and keeps the turns that it
// already shows.
const createReader = require('real/reader');
const {join,handOver,hasOnlyNotices} = require('real/notices');
const {withoutAddress,comparable} = require('speech/voice-text');

// What the chat reads from the reader that it shows.
const SHOWN = ['queue','paused','returned','lined','options','commands','audio','title','usage','spent','compaction','request','suggestions','closing','exited','rests','lost','heard','whole','before','first','cursors','plans'];
// The state of the last turn. It ends with the connection.
const RUN_STATE = ['working','streaming','thinking','waits','fault','failure','reason','limit','login','quiet','pauses','starting'];
// How a turn began.
const FIXED = ['user','t','at','started','receipt'];
const KINDS = ['tools','thoughts','responses','messages'];

const asksForReplay = ({direction,message}) => direction === 'to_agent' && !!message?.params?.replayFrom;
const isAnswer = ({message}) => !!message && !message.method;
const endsReplay = ({message,text}) => /^(Exited|Lost the connection)/.test(text) || message?.method === 'session/close';

/** options: what each reader gets, see real/reader. */
module.exports = function createConversation(options) {
  // The chat holds this list, so it stays the same one.
  const turns = [],redrawn = [];
  let current = createReader(options),next;
  // Messages from before a replay that wait for the agent. The page before this one sent them, so no reader has them.
  let held = [];
  // The chat shows the conversation of another session, and the next replay tells its copy.
  let isCopy = false;
  // The open terminals whose output the agent sends: {id, screen, line}.
  const screens = new Set();
  current.adopt(turns,new Map());

  function drop() {
    next = undefined;
  }
  // The replay that the chat waits for is complete. Without a known turn there is a gap in between.
  function arrive() {
    const known = new Map(current.items());
    if (isCopy || !known.size || !next.before || [...next.items()].some(([id]) => known.has(id))) show();
  }

  // The turns that both readers have: the turn that the chat shows for a turn of the replay.
  function findKnown() {
    const known = new Map(current.items()),pairs = new Map(),taken = new Set();
    for (const [id,{turn}] of next.items()) {
      const shown = known.get(id)?.turn;
      if (!shown || pairs.has(turn) || taken.has(shown)) continue;
      pairs.set(turn,shown);
      taken.add(shown);
    }
    return pairs;
  }
  // A copy can have other IDs, but it ends at the same place.
  function pairEnds() {
    const waiting = new Set(current.unanswered().map(({turn}) => turn)),shown = turns.filter(turn => !waiting.has(turn));
    const count = Math.min(shown.length,next.turns.length);
    return new Map(Array.from({length:count},(_,at) => [next.turns.at(at - count),shown.at(at - count)]));
  }
  const countItems = turn => KINDS.reduce((count,kind) => count + turn[kind].length,0);
  // The replay can begin in the middle of a turn. The chat keeps what it has from before that place.
  function joinStart(shown, turn, ids) {
    const at = Math.min(...KINDS.flatMap(kind => turn[kind].map(item => item.at)));
    for (const kind of KINDS) {
      const isBefore = item => item.at < at && !ids.has(item);
      turn[kind] = [...shown[kind].filter(isBefore),...turn[kind]];
    }
  }
  function update(shown, turn) {
    // The agent does not tell again that the model failed, that a limit ended the work or that a login is missing. It stays so until the work goes on.
    const {fault,failure,reason,limit,login,notice} = shown,notices = join(shown.notices,turn.notices);
    const isFailed = (fault === 'model' || !!limit || !!login) && !turn.working && !turn.waits && !turn.fault;
    const isOver = isFailed && (turn !== next.turns.at(-1) || countItems(turn) > countItems(shown));
    for (const key of RUN_STATE) delete shown[key];
    if (turn.working || turn.waits) delete shown.notice;
    for (const [key,value] of Object.entries(turn)) {
      if (value !== undefined && value !== '' && !(shown[key] && FIXED.includes(key))) shown[key] = value;
    }
    if (notices.length) shown.notices = notices;
    if (isOver) shown.notice ??= reason ?? (failure ? failure + '.' : notice);
    else if (isFailed) Object.assign(shown,fault && {fault,failure,reason},limit && {limit},login && {login});
  }

  // Puts the replay in the place of what the chat shows.
  function show() {
    if (!next) return;
    const told = next.turns,known = new Map(current.items()),pairs = isCopy ? pairEnds() : findKnown();
    const start = told.findIndex(turn => pairs.has(turn));
    let first = turns.length && current.first + turns.length - told.length,older = [],{before} = next;
    if (start >= 0) {
      const at = turns.indexOf(pairs.get(told[start]));
      // The older part of a copy loads from the copy.
      older = isCopy ? [] : turns.slice(0,Math.max(0,at - start));
      first = current.first + at - start - older.length;
      if (older.length) before = current.before;
    }
    const ids = new Set();
    for (const [id,{item}] of next.items()) {
      if (item) ids.add(item);
      const own = known.get(id)?.item;
      if (own) ids.add(own);
    }
    for (const [turn,shown] of pairs) {
      const isCut = !turn.user;
      // The chat has the end of the turn, and the replay has all of it.
      if (!isCut && withoutAddress(turn.user) !== withoutAddress(shown.user)) {
        pairs.delete(turn);
        continue;
      }
      if (isCut && !isCopy && turn === told[0]) {
        const count = countItems(turn);
        joinStart(shown,turn,ids);
        if (countItems(turn) > count || shown.user) before = current.before;
      }
      update(shown,turn);
      redrawn.push(shown);
    }
    const replayed = told.map(turn => pairs.get(turn) ?? turn);
    const noticed = turns.filter(turn => turn.notices && !older.includes(turn) && !replayed.includes(turn));
    if (replayed.length) handOver(noticed,replayed);
    else replayed.push(...noticed.filter(hasOnlyNotices));
    const waiting = current.unanswered(),taken = findNew(known);
    // The agent does not tell its suggestions again. They stay only when nothing came after them.
    if (pairs.get(told.at(-1)) === turns.at(-1)) next.suggestions ??= current.suggestions;
    turns.splice(0,Infinity,...older,...replayed);
    next.adopt(turns,pairs);
    next.keep([...known].filter(([,{turn}]) => turns.includes(turn)));
    Object.assign(next,{first,before,title:next.title || current.title,folder:next.folder ?? current.folder,usage:next.usage ?? current.usage,spent:next.spent ?? current.spent});
    // The page can have heard more than the agent tells again, such as the output of a command.
    next.heard = Math.max(next.heard ?? 0,current.heard ?? 0) || undefined;
    if (!next.options.length) next.options = current.options;
    if (!next.commands.length) next.commands = current.commands;
    next.audio ??= current.audio;
    if (!isCopy) {
      next.cursors.keep(current.cursors);
      next.plans.keep(current.plans);
    }
    isCopy = false;
    next.returned.push(...current.returned);
    next.lined.push(...current.lined);
    next.paused ||= current.paused;
    if (current.closing) next.close();
    current = next;
    drop();
    for (const own of screens) own.line = current.attachTo(own.id,own.screen);
    for (const entry of waiting) carry(entry,taken);
    // The journal tells which ones the agent took, so the text does not have to.
    for (const entry of held) carry(entry,[]);
    held = [];
  }
  function dropAnswered(line) {
    if (isAnswer(line)) held = held.filter(({id}) => id !== line.message.id);
  }
  // The messages of the user that the chat did not know before the replay.
  function findNew(known) {
    const fresh = [];
    for (const [id,{turn,item}] of next.items()) if (!item && !known.has(id)) fresh.push(comparable(turn.user));
    return fresh;
  }
  // A message that the agent has not shown yet goes on to wait after the replay.
  function carry(entry, taken) {
    const {id,value,mode,at,local,talk} = entry;
    if (entry.isKept) return current.keepWaiting(entry);
    if (current.promptOf(id)) return;
    const place = local ? -1 : taken.indexOf(comparable(value));
    if (place >= 0) return taken.splice(place,1);
    const isBusy = current.isBusy();
    // A resting agent that was gone meanwhile does not have it any more. Otherwise the message is on its way: the agent
    // can tell the conversation before it begins with the message.
    if (entry.isDoubtful && !isBusy) return current.returned.push(entry);
    current.prompt(id,value,{mode,at,local,talk,turn:isBusy ? undefined : entry.turn});
  }

  const conversation = {
    turns,redrawn,
    /** The place before the replay when it does not meet what the chat shows. */
    get gap() { return next && !next.replays ? next.before : undefined; },
    isReplaying:() => !!next,
    /** Returns each answer once that the agent must get without the user: {id, result}. */
    takeOwed:() => [next,current].flatMap(reader => reader?.owed.splice(0) ?? []),
    /** The turn of a message or a step. Nothing when its part is not loaded. */
    turnOf:id => current.items().find(([known]) => known === id)?.[1].turn,
    /** Where the agent works, as it told last. */
    get folder() { return next?.folder ?? current.folder; },
    /** Ends the wait for older parts, also when they did not meet what the chat shows. */
    show,
    take(line) {
      dropAnswered(line);
      if (endsReplay(line)) current.returned.push(...held.splice(0));
      if (asksForReplay(line)) {
        next = createReader(options);
        current.whole = current.lost = false;
      } else if (next && endsReplay(line)) drop();
      const isWaiting = next?.replays;
      (next ?? current).take(line);
      if (!isWaiting || next.replays) return;
      if (next.whole) arrive();
      else drop();
    },
    /** The lines of the journal from before the chat opened. */
    takePast(lines) {
      let past = createReader(options);
      for (const line of lines) {
        dropAnswered(line);
        if (endsReplay(line)) held = [];
        if (asksForReplay(line)) {
          held.push(...past.unanswered());
          past = createReader(options);
        }
        past.take(line);
      }
      next = past;
      if (past.replays) return;
      if (past.whole) return arrive();
      drop();
      // The host has these also when no agent runs.
      for (const entry of past.queue.filter(({isKept}) => isKept)) current.keepWaiting(entry);
      current.paused = past.paused;
      held.push(...past.unanswered().filter(({isKept}) => !isKept));
      current.exited = past.exited;
      current.rests = past.rests;
      current.heard = past.heard ?? current.heard;
      current.folder = past.folder;
      current.owed.push(...past.owed);
      if (past.options.length) current.options = past.options;
      if (past.commands.length) current.commands = past.commands;
      current.audio = past.audio ?? current.audio;
      current.suggestions = past.suggestions;
      past.plans.keep(current.plans);
      current.plans = past.plans;
    },
    /** The end of the conversation from our own history. */
    takePage(page) {
      next = createReader(options);
      next.addOlder(page);
      show();
    },
    /** The session is a copy of the one that the chat shows. Its replay takes the place of all that is here. */
    becomeCopy() { isCopy = true; },
    /** The next lines are of a new session that has nothing yet. The messages that waited in the old one go back to the user. */
    beginAgain() {
      const {options:choices,commands,audio,title,folder,returned,queue} = current;
      turns.splice(0);
      next = undefined;
      held = [];
      isCopy = false;
      current = createReader(options);
      Object.assign(current,{options:choices,commands,audio,title,folder});
      current.returned.push(...returned,...queue.filter(({local}) => !local));
      current.adopt(turns,new Map());
    },
    /** The turns of a part of our history that the chat does not show. */
    turnsOf(page) {
      const apart = createReader(options);
      apart.addOlder(page);
      return apart.turns;
    },
    /** A part of our history before this place. */
    addOlder(page, before) {
      if (conversation.gap === before) {
        next.addOlder(page);
        arrive();
      } else if (current.before === before) current.addOlder(page);
    },
    /** Shows a terminal, also after a replay. Undefined for a terminal that the agent host has. screen: see screens.js. */
    attachTo(id, screen) {
      const own = {id,screen,line:current.attachTo(id,screen)};
      if (!own.line) return;
      screens.add(own);
      return {...own.line,close() {
        screens.delete(own);
        own.line?.close();
      }};
    },
    prompt:(id, text, choice) => current.prompt(id,text,{...choice,local:true}),
    /** The agent host does not have the message. */
    isLocal:id => !!current.promptOf(id)?.local,
    /** The turn that a message of the user started. Nothing while the message waits. */
    startedBy:id => current.promptOf(id)?.turn,
    entryOf:id => current.promptOf(id),
    isQueued:id => current.queue.some(entry => entry.id === id),
    /** The messages that the agent host does not have yet. */
    unsent:() => current.unanswered().filter(({local}) => local),
    /** The messages that no agent has go back to the user. */
    giveBackLocal() {
      for (const {id} of conversation.unsent()) current.giveBack(id);
    }
  };
  for (const name of ['terminals','outputOf','isBusy','markQuiet','showRequest','askFor','readWritten','commandsNow','reject','needLogin','takeWaiting','giveBack','withdraw','change','interrupt','close','exit','doubt']) {
    conversation[name] = (...given) => current[name](...given);
  }
  for (const name of SHOWN) {
    Object.defineProperty(conversation,name,{enumerable:true,get:() => current[name],set:value => {current[name] = value;}});
  }
  return conversation;
};
