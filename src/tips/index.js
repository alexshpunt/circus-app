// Decides when a tip comes. It counts how often the user takes the long way and the short one, for all windows together.
// The counts stay on this computer.
const {tips,find,canShow} = require('tips/catalogue');

const STORED = 'circus.tips';
const DAY = 24 * 60 * 60 * 1000;
// Who used the short way in this time knows it.
const KNOWN = 14 * DAY;
const MOST = 3;

/** storage: in place of localStorage, for a test. Another window can write there at any time, so each call reads it again. */
module.exports = function createTips({now = Date.now,storage} = {}) {
  const listeners = new Set();
  // A page without an address has no storage and throws.
  const kept = () => storage ?? localStorage;
  function read() {
    let saved;
    try {saved = JSON.parse(kept().getItem(STORED))} catch {}
    return {isOn:saved?.isOn !== false,last:Number(saved?.last) || 0,of:saved?.of ?? {}};
  }
  const factsOf = (state, id) => ({slow:0,shown:0,used:0,isOff:false,...state.of[id]});
  const isKnown = ({used}) => now() - used < KNOWN;
  function save(state) {
    try {kept().setItem(STORED,JSON.stringify(state))} catch {}
    for (const run of listeners) run();
  }
  function change(id, values) {
    const state = read();
    save({...state,of:{...state.of,[id]:{...factsOf(state,id),...values}}});
  }
  return {
    isOn:() => read().isOn,
    setOn:isOn => save({...read(),isOn}),
    list() {
      const state = read();
      return tips.filter(canShow).map(tip => {
        const {isOff,used,shown} = factsOf(state,tip.id);
        return {...tip,isOff,note:isOff ? 'Off' : isKnown({used}) ? 'You use it' : shown ? `Shown ${shown} of ${MOST} times` : 'Not shown yet'};
      });
    },
    /** The user took the long way, or the moment of the tip came. Returns true if the tip has to show now. */
    slow(id) {
      const state = read(),tip = find(id),own = factsOf(state,id);
      if (!state.isOn || !canShow(tip) || own.isOff || isKnown(own) || own.shown >= MOST) return false;
      const slow = own.slow + 1,isDue = slow >= tip.after && now() - state.last >= DAY;
      save({...state,last:isDue ? now() : state.last,of:{...state.of,[id]:{...own,slow:isDue ? 0 : slow,shown:own.shown + isDue}}});
      return isDue;
    },
    /** The user took the short way. The count starts again when he forgets it. */
    used:id => change(id,{used:now(),slow:0}),
    setOff:(id, isOff) => change(id,isOff ? {isOff} : {isOff,shown:0}),
    startOver:() => save({isOn:true}),
    /** Calls run after each change in this window. Another window changes the storage, see tips/watch.js. */
    watch(run) {
      listeners.add(run);
      return () => listeners.delete(run);
    },
    /** For the event `storage` of the page. */
    changedElsewhere({key}) {
      if (key === STORED || key === null) for (const run of listeners) run();
    }
  };
};
