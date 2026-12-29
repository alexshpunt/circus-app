// Connects the tree of this window with the list in Circus Core, which all windows and apps of this computer share.

const shareList = require('list/adopt');

let isSharing = () => false;

function startSharing() {
  // Stored with the tree. An earlier version keeps it, so the window is the same one when this version comes back.
  const own = state.root.shared ??= {window:crypto.randomUUID(),pairs:[]};
  const {connect,isOpen} = shareList({host:shell.agents.on(),storage:localStorage,own,keep:shell.keep,fault:(...words) => console.error(...words),tree:{
    rows:currentRows,parts:currentParts,edited:() => editedParts(own.known),collect:endOperations,
    isListed:id => !!get(id)?.listed,
    list(ids) {
      for (const id of ids) if (get(id)) get(id).listed = true;
    },
    onOperation(take) {[takeOperation,moreChanges] = [take,partChanges]},
    show({changes,parts}) {
      if (changes.length) changeFromOutside(changes);
      takeParts(parts);
    },
    merge:mergeParts
  }});
  isSharing = isOpen;
  // The page of the first chat gets its draft back only after this turn.
  setTimeout(connect);
}
/** Runs before the window is stored. What the user typed last goes into the queue, so the next start does not take it back. */
function keepShared() {
  for (const item of descendants(state.root)) if (item.type === 'topic' && shell.ready(item.id)) editParts(item);
  endOperations();
  if (isSharing()) state.root.shared.known = toldParts();
}
