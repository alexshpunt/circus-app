// What a task took: its time, its tokens and its cost, as Circus Core counted them while a chat worked on it. A value that no
// agent reported is undefined and never zero.
const {tokenCount,money} = require('usage/amounts');
const MINUTE = 60000,AMOUNTS = ['input','cached','output','cost'];

function durationOf(ms) {
  if (ms < MINUTE) return Math.floor(ms / 1000) + ' s';
  const minutes = Math.round(ms / MINUTE),hours = Math.floor(minutes / 60),days = Math.floor(hours / 24);
  const pair = (whole, unit, rest, small) => whole + ' ' + unit + (rest ? ' ' + rest + ' ' + small : '');
  return minutes < 60 ? minutes + ' min' : days ? pair(days,'d',hours % 24,'h') : pair(hours,'h',minutes % 60,'min');
}
const dollars = amount => money({amount,currency:'USD'});

/** The values by which the tasks compare. of(spent): the number, or undefined. */
const MEASURES = {
  cost:{name:'Cost',of:({sums}) => sums.cost,show:dollars},
  clock:{name:'Clock time',of:({clock_ms:clock}) => clock,show:durationOf},
  worked:{name:'Work time',of:({worked_ms:worked}) => worked,show:durationOf},
  input:{name:'Input',of:({sums}) => sums.input,show:tokenCount},
  cached:{name:'Cached input',of:({sums}) => sums.cached,show:tokenCount},
  output:{name:'Output',of:({sums}) => sums.output,show:tokenCount}
};
/** usage: see Circus Core, GET /tasks/statistics. */
function sumsOf(usage) {
  const known = name => usage.map(one => one[name]).filter(value => value != null);
  return Object.fromEntries(AMOUNTS.map(name => [name,known(name).length ? known(name).reduce((sum, value) => sum + value,0) : undefined]));
}
const withSums = one => ({...one,sums:sumsOf(one.usage)});
/** Several tasks as one. It ends when the last of them does. */
function joined(all) {
  const total = name => all.reduce((sum, one) => sum + one[name],0);
  return withSums({started:all.map(({started}) => started).sort()[0],ended:all.every(({ended}) => ended) ? all.map(({ended}) => ended).sort().at(-1) : null,
    clock_ms:total('clock_ms'),worked_ms:total('worked_ms'),usage:all.flatMap(({usage}) => usage)});
}
/** What the task took with all tasks in it. of: the values by number. Nothing if no chat worked on any of them. */
function spentOf(number, tasks, of) {
  const below = Map.groupBy(tasks.filter(({parent}) => parent),({parent}) => parent.number);
  const familyOf = one => [one,...(below.get(one) ?? []).flatMap(task => familyOf(task.number))];
  const all = familyOf(number).map(one => of.get(one)).filter(Boolean);
  return all.length ? joined(all) : undefined;
}
/** An agent that takes a finished piece of work and ends it at once only records it. */
const isLate = ({ended,clock_ms:clock}) => !!ended && clock < MINUTE;
/** Who pays. Only an API key pays the sum, so in all other cases it must not look like money that is gone. */
function costWords(usage) {
  const {name,note} = payerOf(usage),isShort = usage.some(({cost}) => cost == null) && usage.some(({cost}) => cost != null);
  return {name,note:note + (isShort ? ' Some agents did not report their cost, so it is missing here.' : '')};
}
function payerOf(usage) {
  const payers = new Set(usage.filter(({cost}) => cost != null).map(({on_subscription:covered}) => covered ?? null));
  if (!payers.size) return {name:'Cost',note:'The agents did not report the cost.'};
  if (payers.size > 1) return {name:'At API prices',note:'A subscription can cover a part of this sum.'};
  const [covered] = payers;
  return covered === false ? {name:'Cost',note:'The agents report this sum. The account of the API key pays it.'}
    : {name:'At API prices',note:covered ? 'Your subscription covers this. You do not pay this sum.' : 'The agents do not say if a subscription covers this sum.'};
}
/** The tasks that have the value, in numbers. */
function statisticsOf(all, measure) {
  const values = all.map(({spent}) => MEASURES[measure].of(spent)).filter(value => value !== undefined).sort((a, b) => a - b),middle = values.length >> 1;
  if (!values.length) return;
  const total = values.reduce((sum, value) => sum + value,0);
  return {count:values.length,total,average:total / values.length,median:values.length % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2};
}
/** The value as text. Parts of tokens do not exist. */
const show = (measure, value) => value === undefined ? 'unknown' : MEASURES[measure].show(measure === 'cost' ? value : Math.round(value));
module.exports = {MEASURES,durationOf,sumsOf,withSums,spentOf,isLate,costWords,statisticsOf,show};
