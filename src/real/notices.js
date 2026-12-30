// The notices of an agent in the turns of its chat: errors, warnings and notes. They stand in turn.notices, apart from the
// steps, because a replay does not tell them again. Tries after the same failure are one notice, and so is the same notice
// that comes many times in one turn.
//
// A notice: {at, t, severity, title, text, count, last}. last: the time of the latest one. The one of new tries also has
// retry: {attempt, limit, pause, until, tries, state}. pause: in seconds. until: on the clock of the chat. state: waits, answered, failed or ended.
const {readRetry,isWaiting} = require('notice/words');

const EXTENSION_TEXT = 'app.circus/customType';
const ANSWERS = new Set(['agent_message','agent_message_chunk','agent_thought','agent_thought_chunk','tool_call_update']);
const GIVES_UP = /\bstopped trying again$/;

const isSame = (one, other) => one.severity === other.severity && one.title === other.title && one.text === other.text;

/** stamp(): the time of now as the chat shows it. */
function createNotices({toClock,stamp}) {
  function takeRetry(list, {attempt,limit,pause}, notice) {
    const known = list.findLast(({retry}) => retry),own = known?.retry;
    const goesOn = own && !['failed','ended'].includes(own.state) && (attempt === undefined ? own.state === 'waits' : attempt > own.attempt);
    const number = attempt ?? (goesOn ? own.attempt + 1 : 1);
    const next = {attempt:number,limit,pause,until:toClock(notice.at) + 1000 * pause,state:'waits',
      tries:[...(goesOn ? own.tries : []),{attempt:number,t:notice.t}]};
    if (!goesOn) return list.push({...notice,retry:next});
    known.text = notice.text || known.text;
    known.last = notice.at;
    known.retry = next;
    delete known.durationMs;
  }
  return {
    take(turn, {severity,title = '',description}, at) {
      const list = turn.notices ??= [],text = description ?? '',retry = readRetry(title);
      const notice = {at,t:stamp(),severity,title,text,count:1,last:at};
      if (retry) return takeRetry(list,retry,notice);
      const tried = GIVES_UP.test(title) && list.findLast(({retry}) => retry);
      if (tried && tried.retry.state !== 'ended') {
        tried.retry.state = 'failed';
        tried.text = text || tried.text;
        return;
      }
      const known = list.find(one => !one.retry && isSame(one,notice));
      if (!known) return list.push(notice);
      known.count++;
      known.last = at;
    },
    /** The host does not tell that a try worked: the answer of the model shows it. */
    hear(turn, {sessionUpdate,content,_meta}, at) {
      const waiting = turn?.notices?.findLast(isWaiting);
      if (!waiting || !ANSWERS.has(sessionUpdate) || _meta?.[EXTENSION_TEXT]) return;
      if (sessionUpdate !== 'tool_call_update' && ![content].flat().some(part => part?.text)) return;
      waiting.retry.state = 'answered';
      waiting.durationMs = Math.max(0,at - waiting.at);
    },
    /** The work ended. state: failed or ended. */
    end(turn, state) {
      for (const {retry} of turn.notices?.filter(isWaiting) ?? []) retry.state = state;
    }
  };
}

/** The notices of both lists in their order. A notice that both have is the one of the second list. */
function join(first = [], second = []) {
  const has = own => second.some(one => one.at === own.at && one.title === own.title);
  return [...first.filter(own => !has(own)),...second].sort((a,b) => a.at - b.at);
}

/** The agent told something before the first message, and the turn has nothing else. */
const hasOnlyNotices = turn => !!turn.notices && !turn.user && ['tools','thoughts','responses','messages'].every(kind => !turn[kind]?.length);

/** Gives the notices of turns that the chat drops to the turns that take their place. */
function handOver(dropped, turns) {
  for (const {notices} of dropped) for (const notice of notices ?? []) {
    const turn = turns.findLast(({at}) => at <= notice.at) ?? turns[0];
    turn.notices = join([notice],turn.notices);
  }
}

module.exports = {createNotices,join,handOver,hasOnlyNotices};
