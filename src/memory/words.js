// The words of the memory, for the tab, the answers and the search.
const DAY = 24 * 60 * 60 * 1000;
const KINDS = {fact:'Fact',decision:'Decision',lesson:'Lesson',reading:'Reading',interpretation:'Interpretation',episode:'Episode'};
const WHATS = {added:'Added',corrected:'Corrected',moved:'Moved',deleted:'Deleted',undone:'Taken back'};
// A text links to another record with its number.
const LINK = /\[\[m(\d+)\]\]/g;

const dayOf = time => new Date(time).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});
// A date without a time is a day of the calendar and not a moment.
const dateOf = date => dayOf(date + 'T12:00');
const clockOf = time => new Date(time).toTimeString().slice(0,5);
function nearDayOf(time, now = Date.now()) {
  const midnight = when => new Date(when).setHours(0,0,0,0),days = Math.round((midnight(now) - midnight(time)) / DAY);
  return days === 0 ? 'Today' : days === 1 ? 'Yesterday' : dayOf(time);
}

module.exports = {KINDS,WHATS,LINK,dayOf,dateOf,clockOf,nearDayOf};
