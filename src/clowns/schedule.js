// When a routine starts, in words.
// when: {kind:'once', date:'2027-01-05', time:'09:00'}, {kind:'every', count:2, unit:'hours'} or
// {kind:'days', days:[1,2,3,4,5], time:'08:00'}, where 0 is Sunday.
const DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const DAY_MS = 86_400_000;
const isWorkweek = days => days.length === 5 && !days.includes(0) && !days.includes(6);
const dayStart = ms => new Date(ms).setHours(0,0,0,0);
const timeOf = ms => new Date(ms).toTimeString().slice(0,5);
const shortDay = ms => new Date(ms).getDate() + ' ' + new Date(ms).toLocaleString('en',{month:'short'});

function words({kind,date,time,count,unit,days}) {
  if (kind === 'once') return 'Once on ' + shortDay(Date.parse(date + 'T' + time)) + ' at ' + time;
  if (kind === 'every') return count === 1 ? 'Every ' + unit.slice(0,-1) : 'Every ' + count + ' ' + unit;
  const some = days.map(day => days.length === 1 ? DAYS[day] + 's' : DAYS[day].slice(0,3)).join(', ');
  return (days.length === 7 ? 'Every day' : isWorkweek(days) ? 'Weekdays' : some) + ' at ' + time;
}
/** The day as the user says it: today, tomorrow, yesterday, a day of the week or a date. */
function sayDay(ms, now) {
  // A day with a change of the clock has 23 or 25 hours.
  const far = Math.round((dayStart(ms) - dayStart(now)) / DAY_MS);
  return {'-1':'yesterday',0:'today',1:'tomorrow'}[far] ?? (far > 1 && far < 7 ? DAYS[new Date(ms).getDay()] : shortDay(ms));
}
const say = (ms, now) => sayDay(ms,now) + ' at ' + timeOf(ms);
/** How long until then, such as "in 2 h 5 min". */
function away(ms) {
  const minutes = Math.max(1,Math.round(ms / 60_000)),rest = minutes % 60,days = Math.round(minutes / 1440);
  if (minutes < 60) return 'in ' + minutes + ' min';
  if (minutes < 1440) return 'in ' + Math.floor(minutes / 60) + ' h' + (rest ? ' ' + rest + ' min' : '');
  return 'in ' + days + (days === 1 ? ' day' : ' days');
}
module.exports = {words,say,sayDay,timeOf,dayStart,away,DAY_MS};
