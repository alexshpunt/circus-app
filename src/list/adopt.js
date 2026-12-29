// The way of one window from its own list into the list of Circus Core. Its rows go there once, and only after Core has all of
// them the window shows the shared list. Until then, and with a Core that has no list, the window goes on alone as before.
const createRows = require('list/rows');
const createCopy = require('list/copy');
const createListClient = require('list/client');

const RETRY_MS = 5000;
const same = (one, other) => JSON.stringify(one) === JSON.stringify(other);

/** What Core has in another way than the window sent it. sent, parts: as in the import. gone: the IDs in Core that were deleted there. inside: the IDs of all rows that the window sent. rows: those of Core. find(id): the ID there. */
function faultsOf({sent,gone,inside,parts,rows,copy,find}) {
  const known = new Map(rows.map(row => [row.id,row])),faults = [];
  const last = new Map();
  for (const {id,kind,parent,fields,identity} of sent) {
    const row = known.get(find(id));
    if (!row) {
      faults.push(`${id} is missing`);
      continue;
    }
    if (row.kind !== kind || (row.identity ?? undefined) !== identity || !same(row.fields,fields)) faults.push(`${id} is different`);
    const place = inside.has(parent) && !gone.has(find(parent)) ? find(parent) : null;
    if (row.parent !== place || row.position <= last.get(place)) faults.push(`${id} is in another place`);
    last.set(place,row.position);
  }
  for (const {row,key,value} of parts) if (!same(copy.part(find(row),key)?.value,value)) faults.push(`${key} of ${row} is different`);
  return faults;
}

/**
 * host: {list(request), watchList(watcher)}, see real/link.js. storage: that of the browser.
 * own: {window, pairs, brings}: the ID of the stored window, which never changes, its pairs of IDs, and the IDs of the rows whose
 * import is not finished. The window stores it with its list, and
 * keep() stores both at once.
 * tree: {rows(), parts(), edited(), isListed(id), list(ids), onOperation(take), collect(), show(news), merge(part)}. edited(): changes of
 * parts that this window did not tell before it ended, with the value before as `was`. isListed: the row was in
 * the shared list before, so if it is not there now, it was deleted. list(ids) marks such rows. The others: see client.js.
 */
module.exports = function shareList({host,storage,own,keep,tree,fault}) {
  const copy = createCopy({storage,window:own.window,fault});
  const client = createListClient({
    ask:host.list,copy,pairs:own.pairs,newId:() => crypto.randomUUID(),collect:tree.collect,show:tree.show,merge:tree.merge,fault,
    keepPairs(pairs) {own.pairs = pairs}
  });
  // begun: what the window had at its first try. operations: what changed since then. Both stay until the list is open.
  let isOpen = false,isRefused = false,running,retry,begun;

  /** Sends rows that Core never had. Returns the operations that are still missing there, or nothing if the import went wrong. */
  async function bring(sent, parts) {
    const before = new Set(copy.rows().map(({id}) => id)),inside = new Set(sent.map(({id}) => id));
    // A second try finds them in Core, like the chats that another window brought.
    const taken = new Set(copy.rows().map(({identity}) => identity).filter(Boolean));
    own.brings = [...new Set([...(own.brings ?? []),...sent.filter(({identity}) => !taken.has(identity)).map(({id}) => id)])];
    // A second try after the end of the window must have the same ID.
    keep();
    const {ids,conflicts} = await client.request('POST','/list/imports',{id:own.window,rows:sent,parts});
    for (const [old,core] of Object.entries(ids)) if (old !== core) client.pair(old,core);
    keep();
    await client.read();
    const find = id => ids[id],isNew = id => !before.has(find(id));
    // Core has another value, from another window or from a try before this one.
    const isJoined = ({row,key,value}) => conflicts.some(one => one.row === find(row) && one.key === key)
      || !isNew(row) && !same(copy.part(find(row),key)?.value,value);
    const rows = new Map(copy.rows().map(row => [row.id,row]));
    // An earlier try brought a row, and another window deleted it since then.
    const isMissing = ({id}) => !rows.has(find(id)),gone = new Set(sent.some(isMissing) ? (await client.request('GET','/list?after=0')).removed : []);
    const isToCheck = id => isNew(id) && !gone.has(find(id));
    const faults = faultsOf({inside,gone,sent:sent.filter(({id}) => isToCheck(id)),parts:parts.filter(part => isToCheck(part.row) && !isJoined(part)),rows:copy.rows(),copy,find});
    if (faults.length) {
      fault('Circus Core did not take the list as it is, so this window keeps its own:',new Error(faults.join(', ')));
      isRefused = true;
      await client.request('DELETE','/list/imports/' + own.window);
      return;
    }
    const changes = [];
    for (const {id,parent,fields:{archivedWith}} of sent.filter(({id}) => own.brings.includes(id))) {
      const row = rows.get(find(id));
      // The project around it was in the shared list before, and an import knows only its own rows.
      if (row && parent && !inside.has(parent) && !row.parent) changes.push({op:'move',id,parent,before:null});
      if (archivedWith && row?.fields.archivedWith === archivedWith) changes.push({op:'set',id,fields:{archivedWith}});
    }
    // The chat has a draft in another window too. The client joins them.
    changes.push(...parts.filter(part => rows.has(find(part.row)) && isJoined(part)).map(part => ({op:'part',...part,was:null})));
    return changes.length ? [{name:'Import',changes}] : [];
  }
  function begin() {
    const rows = createRows(),operations = [];
    rows.compare(tree.rows());
    const all = rows.all(),parts = tree.parts(),isListed = new Set(all.map(({id}) => id).filter(tree.isListed));
    const edited = tree.edited().filter(({row}) => isListed.has(row));
    // What the user does meanwhile comes after the import.
    tree.onOperation(operation => operations.push(operation));
    return {all,parts,news:new Set(all.map(({id}) => id).filter(id => !isListed.has(id))),operations,edited};
  }
  function leave() {
    begun = undefined;
    tree.onOperation(undefined);
  }
  async function enter() {
    begun ??= begin();
    const {all,parts,news,operations,edited} = begun;
    try {
      let missing = [];
      if (news.size || !copy.about()) {
        // Also at a second try, because other windows can have changed what the first one brought.
        const isWhole = !copy.about(),removed = new Set((await client.read()).removed),known = new Set(copy.rows().map(({id}) => id));
        // Without a copy the window cannot tell a deleted row from a list that Core lost.
        if (isWhole) for (const {id} of all) if (![known,removed].some(ids => ids.has(client.coreOf(id)))) news.add(id);
        if (news.size) missing = await bring(all.filter(({id}) => news.has(id)),parts.filter(({row}) => news.has(row)));
        if (!missing) return leave();
      }
      tree.list(all.map(({id}) => id));
      isOpen = true;
      const change = operation => {
        tree.list(operation.changes.filter(({op}) => op === 'add').map(({id}) => id));
        client.change(operation);
      };
      tree.onOperation(change);
      tree.list(operations.flatMap(({changes}) => changes).filter(({op}) => op === 'add').map(({id}) => id));
      const done = client.open({rows:all,parts,operations:[...missing,...(edited.length ? [{name:'Update',changes:edited}] : []),...operations]});
      begun = undefined;
      delete own.brings;
      keep();
      return done;
    } catch (error) {
      if (!isOpen && (isRefused || error.status === 404)) leave();
      throw error;
    }
  }
  /** Runs at the start, and each time when the list can have changed or Core can be another one. */
  function connect() {
    if (isOpen) return client.refresh();
    // The next start tries it again. Core makes a backup before each import, and too many would push the good ones out.
    if (isRefused) return Promise.resolve();
    clearTimeout(retry);
    running ??= enter().catch(error => {
      // A Core from before the list. The host tells when the next one is there.
      if (error.status === 404) return;
      if (!error.isAway) fault('The list was not shared:',error);
      if (isRefused) return;
      retry = setTimeout(connect,RETRY_MS);
    }).finally(() => {running = undefined});
    return running;
  }
  host.watchList(connect);
  return {connect,isOpen:() => isOpen};
};
