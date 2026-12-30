// The limits of an agent, as it tells them in the pools of `quota/status`. Each field of a pool can be missing.
const NEAR = 80;
const DAY = 86_400_000;
/** How long a limit counts, with the name in the tab Usage and the one in the line below the message field. */
const MONTH = ['Month','month'];
const WINDOWS = {PT5H:['5 hours','5 h'],P7D:['Week','week'],P1M:MONTH,P30D:MONTH};

const time = new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit'});
const dayOf = (at, style) => new Intl.DateTimeFormat('en-GB',style).format(at);
/** "18:40" on the day of `from`, "Monday, 09:00" in the week after it, and else "12 January, 09:00". */
function timeText(at, from, {short} = {}) {
  if (new Date(at).toDateString() === new Date(from).toDateString()) return time.format(at);
  const size = short ? 'short' : 'long',style = at - from < 6 * DAY ? {weekday:size} : {day:'numeric',month:size};
  return dayOf(at,style) + ', ' + time.format(at);
}

function percentOf({usedPercent,used,limit}) {
  return usedPercent ?? (limit > 0 && used !== undefined ? used / limit * 100 : undefined);
}
/**
 * The limits with a used part: [{poolId, meterId, name, short, percent, isNear, isFull, resetsAt}]. resetsAt: in ms.
 * A limit whose reset is over starts again from nothing. What has only a rest, such as credits, has no used part.
 */
function readMeters(pools, now) {
  const names = new Set(),read = [];
  for (const {poolId,label:poolName,meters = []} of pools) for (const {meterId,label,window,status,resetsAt,...meter} of meters) {
    const told = percentOf(meter);
    if (told === undefined) continue;
    const at = Date.parse(resetsAt) || undefined,isOver = at <= now,percent = isOver ? 0 : told;
    // The second limit of a week is for one model, and only the name of its pool tells which one.
    const [name,short] = WINDOWS[window] && !names.has(WINDOWS[window][0]) ? WINDOWS[window] : Array(2).fill(poolName ?? label ?? meterId);
    names.add(name);
    const isFull = !isOver && (percent >= 100 || status === 'exceeded');
    read.push({poolId,meterId,name,short,percent,isFull,isNear:!isFull && percent >= NEAR,resetsAt:isOver ? undefined : at});
  }
  return read;
}
/** When the agent can go on, in ms. With several used up limits it is the last reset. about: the limit that the agent named. */
function resetOf(meters, {poolId,meterId} = {}) {
  const known = meters.filter(({resetsAt}) => resetsAt),full = known.filter(({isFull}) => isFull);
  const isNamed = meter => poolId !== undefined && meter.poolId === poolId && (meterId === undefined || meter.meterId === meterId);
  const named = known.filter(isNamed),fullNamed = named.filter(({isFull}) => isFull);
  // The agent can name a limit before it tells that the limit is used up.
  const own = fullNamed.length ? fullNamed : named.length === 1 ? named : full;
  const resets = own.map(({resetsAt}) => resetsAt);
  return resets.length ? Math.max(...resets) : undefined;
}
module.exports = {readMeters,resetOf,timeText};
