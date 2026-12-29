// Circus Core can give a chat another ID than this window: another window added the same helper first, or the ID of an old
// chat was taken. The window keeps its own IDs, because its open pages have them, and this is the one place that translates.

/** The parts of a change that name a row. The field archivedWith names the project that took the row into the archive. */
const PLACES = ['id','parent','before','row'];

/** pairs: [[the ID in the window, the ID in Core]], those of the last start. newId(): an ID that nobody has. */
module.exports = function createIds({pairs = [],newId}) {
  const toCore = new Map(pairs),toWindow = new Map(pairs.map(([own,core]) => [core,own]));
  function pair(own, core) {
    if (toWindow.get(toCore.get(own)) === own) toWindow.delete(toCore.get(own));
    toCore.set(own,core);
    toWindow.set(core,own);
  }
  function ownOf(core) {
    if (toWindow.has(core)) return toWindow.get(core);
    // This ID is another chat in the window.
    if (toCore.has(core)) pair(newId(),core);
    return toWindow.get(core) ?? core;
  }
  const coreOf = own => toCore.get(own) ?? own;
  const translate = find => change => {
    const places = PLACES.filter(name => typeof change[name] === 'string'),project = change.fields?.archivedWith;
    return {...change,...Object.fromEntries(places.map(name => [name,find(change[name])])),
      ...(project && {fields:{...change.fields,archivedWith:find(project)}})};
  };
  return {
    pair,ownOf,coreOf,
    forWindow:translate(ownOf),
    forCore:translate(coreOf),
    pairs:() => [...toCore]
  };
};
