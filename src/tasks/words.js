// The names and the icons of what a task can be, and its times.
exports.STATUSES = {
  working:{name:'In progress',icon:'stepNow'},
  next:{name:'Next',icon:'stepNext'},
  backlog:{name:'Backlog',icon:'stepLater'},
  done:{name:'Done',icon:'done'},
  canceled:{name:'Canceled',icon:'stepOff'}
};
exports.PRIORITIES = {
  urgent:{name:'Urgent',icon:'priority1'},
  high:{name:'High',icon:'priority2'},
  medium:{name:'Medium',icon:'priority3'},
  low:{name:'Low',icon:'priority4'}
};
exports.STEPS = {done:['done','Done'],now:['stepNow','In progress'],next:['stepNext','Not started']};
exports.countOf = steps => `${steps.filter(({state}) => state === 'done').length} of ${steps.length}`;
/** The steps as a plan of the row above the message field, see real/plans.js. */
exports.planOf = steps => ({planId:'circus-to-do',type:'items',name:'To-do',
  entries:steps.map(({text,state}) => ({content:text,status:{done:'completed',now:'in_progress',next:'pending'}[state]}))});
/** The first line of a text without its marks. */
exports.plainOf = text => text.trim().split('\n')[0].replace(/[*`#]|^- /g,'');

const TIME = new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit'}),DAY = new Intl.DateTimeFormat('en',{day:'numeric',month:'short'});
const YEAR = new Intl.DateTimeFormat('en',{day:'numeric',month:'short',year:'numeric'});
exports.dayOf = (time, now = new Date()) => {
  const at = new Date(time);
  return at.toDateString() === now.toDateString() ? 'today' : (at.getFullYear() === now.getFullYear() ? DAY : YEAR).format(at);
};
exports.timeOf = (time, now = new Date()) => {
  const day = exports.dayOf(time,now),clock = TIME.format(new Date(time));
  return day === 'today' ? clock : day + ', ' + clock;
};
/**
 * The outermost project around a chat. All projects in it share their tasks, but a private one shares nothing with those around
 * it. around: see tasks/index.js. Circus Core does the same for `circus tasks`.
 */
exports.wholeOf = around => {
  const end = around.findIndex(({isPrivate}) => isPrivate);
  return around.at(end);
};
