// Connects the tree of this window with the list in Circus Core, which all windows and apps of this computer share.

const shareList = require('list/adopt');
const mergeDrafts = require('list/merge-drafts');

function startSharing() {
  // Stored with the tree. An earlier version keeps it, so the window is the same one when this version comes back.
  const own = state.root.shared ??= {window:crypto.randomUUID(),pairs:[]};
  const {connect} = shareList({host:shell.agents.on(),storage:localStorage,own,keep:shell.keep,fault:(...words) => console.error(...words),tree:{
    rows:currentRows,parts:currentParts,collect:endOperations,
    isListed:id => !!get(id)?.listed,
    list(ids) {
      for (const id of ids) if (get(id)) get(id).listed = true;
    },
    onOperation(take) {takeOperation = take},
    show({changes,parts}) {
      if (changes.length) changeFromOutside(changes);
      takeParts(parts);
    },
    merge:({key,...values}) => key === 'draft' ? mergeDrafts(values) : values.own
  }});
  // The page of the first chat gets its draft back only after this turn.
  setTimeout(connect);
}
