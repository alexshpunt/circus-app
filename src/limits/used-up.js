// The work ended or waits because a limit of the agent is used up. The chat and its row tell until when.
const {timeText} = require('limits/meters');

/** The code of ACP for a used up limit. */
const QUOTA_EXCEEDED = -32003;

/** What the turn keeps about the limit that ended it. Nothing for another error. */
function limitOf(error, since) {
  return error?.code === QUOTA_EXCEEDED ? {...error.data,since} : undefined;
}
/** See the quiet of agents/state. */
const quietUntil = (at, since, more) => ({kind:'limit',until:timeText(at,since,{short:true}),...more});
/**
 * The quiet of a turn that a limit ended, until its reset. Without a time it stays a failure with the words of the agent.
 * resetOf(about): asks what the agent told about its limits.
 */
function waitFor(turn, now, resetOf) {
  const {limit} = turn;
  if (!limit) return;
  limit.at ??= Date.parse(limit.resetsAt) || resetOf(limit);
  if (!limit.at) return;
  for (const key of ['fault','failure','reason']) delete turn[key];
  turn.notice = `Limit until ${timeText(limit.at,limit.since,{short:true})}.`;
  if (now < limit.at) return quietUntil(limit.at,limit.since);
}
module.exports = {limitOf,quietUntil,waitFor};
