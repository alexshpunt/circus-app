// The way of one window from its own list into the list of Circus Core. Its rows go there once, and only after Core has all of
// them the window shows the shared list. Until then, and with a Core that has no list, the window goes on alone as before.
const createRows = require('list/rows');
const createCopy = require('list/copy');
const createListClient = require('list/client');

const RETRY_MS = 5000;
const same = (one, other) => JSON.stringify(one) === JSON.stringify(other);

/** What Core has in another way than the window sent it. sent, parts: as in the import. rows: those of Core. find(id): the ID there. */
function faultsOf({sent,parts,rows,copy,find}) {
  const known = new Map(rows.map(row => [row.id,row])),faults = [];
  const inside = new Set(sent.map(({id}) => id)),last = new Map();
  for (const {id,kind,parent,fields,identity} of sent) {
    const row = known.get(find(id));
    if (!row) {
      faults.push(`${id} is missing`);
      continue;
    }
    if (row.kind !== kind || (row.identity ?? undefined) !== identity || !same(row.fields,fields)) faults.push(`${id} is different`);
    const place = inside.has(parent) ? find(parent) : null;
    if (row.parent !== place || row.position <= last.get(place)) faults.push(`${id} is in another place`);
    last.set(place,row.position);
  }
  for (const {row,key,value} of parts) if (!same(copy.part(find(row),key)?.value,value)) faults.push(`${key} of ${row} is different`);
  return faults;
}

/**
 * host: {list(request), watchList(watcher)}, see real/link.js. storage: that of the browser.
 * own: {window, pairs}: the ID of the stored window, which never changes, and its pairs of IDs. The window stores it with its list, and
 * keep() stores both at once.
 * tree: {rows(), parts(), isListed(id), list(ids), onOperation(take), collect(), show(news), merge(part)}. isListed: the row was in
 * the shared list before, so if it is not there now, it was deleted. list(ids) marks such rows. The others: see client.js.
 */
module.exports = function shareList({host,storage,own,keep,tree,fault}) {
  const copy = createCopy({storage,window:own.window,fault});
  const client = createListClient({
    ask:host.list,copy,pairs:own.pairs,newId:() => crypto.randomUUID(),collect:tree.collect,show:tree.show,merge:tree.merge,fault,
    keepPairs(pairs) {own.pairs = pairs}
  });
  let isOpen = false,running,retry;

  /** Sends rows that Core never had. Returns the operations that are still missing there, or nothing if the import went wrong. */
  async function bring(sent, parts) {
    // A second try after the end of the window must have the same ID.
    keep();
    const before = new Set(copy.rows().map(({id}) => id));
    const {ids,conflicts} = await client.request('POST','/list/imports',{id:own.window,rows:sent,parts});
    for (const [old,core] of Object.entries(ids)) if (old !== core) client.pair(old,core);
    keep();
    await client.read();
    const find = id => ids[id],isNew = id => !before.has(find(id));
    const isJoined = ({row,key}) => conflicts.some(one => one.row === find(row) && one.key === key);
    const faults = faultsOf({sent:sent.filter(({id}) => isNew(id)),parts:parts.filter(part => isNew(part.row) && !isJoined(part)),rows:copy.rows(),copy,find});
    if (faults.length) {
      fault('Circus Core did not take the list as it is, so this window keeps its own:',new Error(faults.join(', ')));
      await client.request('DELETE','/list/imports/' + own.window);
      return;
    }
    const inside = new Set(sent.map(({id}) => id)),changes = [];
    for (const {id,parent,fields:{archivedWith}} of sent.filter(({id}) => isNew(id))) {
      // The project around it was in the shared list before, and an import knows only its own rows.
      if (parent && !inside.has(parent)) changes.push({op:'move',id,parent,before:null});
      if (archivedWith) changes.push({op:'set',id,fields:{archivedWith}});
    }
    // The chat has a draft in another window too. The client joins them.
    changes.push(...parts.filter(isJoined).map(part => ({op:'part',...part})));
    return changes.length ? [{name:'Import',changes}] : [];
  }
  async function enter() {
    const rows = createRows(),operations = [];
    rows.compare(tree.rows());
    const all = rows.all(),parts = tree.parts(),news = new Set(all.filter(({id}) => !tree.isListed(id)).map(({id}) => id));
    // What the user does meanwhile comes after the import.
    tree.onOperation(operation => operations.push(operation));
    try {
      let missing = [];
      if (news.size || !copy.about()) {
        await client.read();
        if (news.size) missing = await bring(all.filter(({id}) => news.has(id)),parts.filter(({row}) => news.has(row)));
        if (!missing) return tree.onOperation(undefined);
      }
      tree.list(all.map(({id}) => id));
      isOpen = true;
      const change = operation => {
        tree.list(operation.changes.filter(({op}) => op === 'add').map(({id}) => id));
        client.change(operation);
      };
      tree.onOperation(change);
      tree.list(operations.flatMap(({changes}) => changes).filter(({op}) => op === 'add').map(({id}) => id));
      const done = client.open({rows:all,parts,operations:[...missing,...operations]});
      keep();
      client.sendForOthers().catch(() => {});
      return done;
    } catch (error) {
      if (!isOpen) tree.onOperation(undefined);
      throw error;
    }
  }
  /** Runs at the start, and each time when the list can have changed or Core can be another one. */
  function connect() {
    if (isOpen) return client.refresh();
    clearTimeout(retry);
    running ??= enter().catch(error => {
      // A Core from before the list. The host tells when the next one is there.
      if (error.status === 404) return;
      if (error.status) fault('The list was not shared:',error);
      retry = setTimeout(connect,RETRY_MS);
    }).finally(() => {running = undefined});
    return running;
  }
  host.watchList(connect);
  return {connect};
};
