// Keeps the list of one window equal to the list of Circus Core, which all windows and apps share.
//
// What a window shows is the last answer of Core with its own operations on top that Core has not confirmed. After each news
// the client compares this with what the window shows, and tells only the difference. It never compares with the tree of
// the window: a field that the window changed for itself, such as a model that its agent does not have, stays as it is.
const createRows = require('list/rows');
const createIds = require('list/ids');
const {same,textOf,forCore} = require('list/same');

const RETRY_MS = 5000;
const partKey = ({row,key}) => JSON.stringify([row,key]);

/** The rows of Core in the order of the list, each parent before what is in it. */
function inOrder(rows) {
  const known = new Set(rows.map(({id}) => id)),around = new Map();
  for (const row of rows) {
    // The parent can come with the next news.
    const parent = known.has(row.parent) ? row.parent : null;
    if (!around.has(parent)) around.set(parent,[]);
    around.get(parent).push(row);
  }
  for (const group of around.values()) group.sort((a, b) => a.position - b.position || (a.id < b.id ? -1 : 1));
  const below = parent => (around.get(parent) ?? []).flatMap(row => [{...row,parent},...below(row.id)]);
  return below(null);
}

/**
 * ask({method, path, body}): resolves with {status, body}, and rejects when Core is not there. Then the client tries again.
 * copy: see copy.js. pairs: those of the last start, see ids.js. keepPairs(pairs) stores them. newId(): a new ID.
 * collect(): the window calls change() for all that it did not tell yet. It runs right before show().
 * show({changes, parts}): what the window has to change now. changes: as in rows.js. parts: [{row, key, value}].
 * merge({row, key, own, other, base}): both windows changed a part, which was `base` before. Returns the value with both.
 * fault(text, error) logs.
 */
module.exports = function createListClient({ask,copy,pairs,keepPairs,newId,collect,show,merge,fault}) {
  const ids = createIds({pairs,newId}),shown = createRows();
  // The value of each part in the window as JSON, and the number of the value in Core that it began from.
  const shownParts = new Map(),began = new Map();
  // The values that were equal to these, so that a picture is not compared with each key.
  const compared = new Map();
  let running,again = false,retry,isOpen = false;

  async function request(method, path, body) {
    const answer = await ask({method,path,body:forCore(body)}).catch(cause => {throw Object.assign(new Error('Circus Core is not there',{cause}),{isAway:true})});
    if (answer.status >= 400) throw Object.assign(new Error(answer.body?.error ?? `The list answered ${answer.status}`),{status:answer.status});
    return answer.body;
  }
  function pair(own, core) {
    if (ids.coreOf(own) === core) return;
    ids.pair(own,core);
    keepPairs(ids.pairs());
  }

  // What the window must show.
  function wanted() {
    const rows = createRows();
    rows.compare(inOrder(copy.rows()));
    const parts = new Map(copy.parts().map(part => [partKey(part),part]));
    for (const {changes} of copy.queue()) {
      rows.apply(changes);
      for (const part of changes) if (part.op === 'part') parts.set(partKey(part),part);
    }
    const before = ids.pairs().length,all = rows.all().map(ids.forWindow);
    if (ids.pairs().length !== before) keepPairs(ids.pairs());
    return {rows:all,parts:[...parts.values()].filter(({row}) => rows.has(row)).map(({row,key,value}) => ({row:ids.ownOf(row),key,value}))};
  }
  /** What changed since the last time. */
  function difference() {
    const {rows,parts} = wanted(),before = new Map(shown.all().map(row => [row.id,row]));
    const changes = shown.compare(rows.map(row => {
      // A field that is gone in Core has to go here too.
      const gone = Object.keys(before.get(row.id)?.fields ?? {}).filter(name => !(name in row.fields));
      return {...row,fields:{...row.fields,...Object.fromEntries(gone.map(name => [name,null]))}};
    }));
    const stays = new Set(rows.map(({id}) => id));
    for (const id of before.keys()) {
      // It can have left with the row around it.
      if (stays.has(id) || !shown.has(id)) continue;
      changes.push({op:'remove',id});
      shown.apply([{op:'remove',id}]);
    }
    const news = parts.filter(part => {
      const key = partKey(part);
      if (compared.has(key) && compared.get(key) === part.value) return false;
      compared.set(key,part.value);
      const text = textOf(part.value);
      if (text === shownParts.get(key)) return false;
      shownParts.set(key,text);
      return true;
    });
    for (const part of copy.parts()) began.set(partKey(part),part.rev);
    return {changes,parts:news};
  }
  function tell() {
    // A change of the window that comes only after the news would be newer in the list and older in the window.
    collect?.();
    const news = difference();
    if (news.changes.length || news.parts.length) show(news);
  }

  async function read() {
    const about = copy.about();
    const news = await request('GET','/list?after=' + (about?.rev ?? 0));
    // A backup took the place of the list, or it is the list of another Core. The copy brings back what is missing there.
    if (about && (news.list !== about.list || news.generation !== about.generation || news.rev < about.rev)) return restore(about);
    copy.take(news,!about);
    return news;
  }
  async function restore({list,generation}) {
    const {ids:given} = await request('POST','/list/restore',{list,generation,rows:copy.rows(),parts:copy.parts()});
    const news = await request('GET','/list?after=0'),has = new Set([...news.rows.map(({id}) => id),...news.removed]);
    const lost = copy.rows().filter(({id}) => !has.has(given[id] ?? id));
    if (lost.length) throw new Error(`The list did not take back ${lost.length} rows`);
    for (const [old,core] of Object.entries(given)) if (old !== core) pair(ids.ownOf(old),core);
    copy.take(news,true);
    return news;
  }

  // Two windows sent the first message of the same new chat. Each has a session now, and the second one gets a row of its own.
  function splitSecond(operation) {
    const rows = new Map(copy.rows().map(row => [row.id,row]));
    const added = new Map(),along = [];
    let isSplit = false;
    for (const [at,{op,id,identity,was = null}] of operation.changes.entries()) {
      const taken = op === 'set' && identity && rows.get(id)?.identity;
      if (!taken || taken === identity || taken === was) continue;
      const own = ids.ownOf(id),core = newId(),row = shown.all().find(row => row.id === own);
      isSplit = true;
      pair(own,core);
      // What the window did with its chat after that must not change the other one.
      rename(id,core);
      // The new row has no parts yet. What waits goes there by itself, and the rest comes with the row.
      eachQueued(change => change.op === 'part' && change.row === core ? {...change,from:0,was:null} : change);
      const waits = new Set(copy.queue().flatMap(({changes}) => changes).filter(({op,row}) => op === 'part' && row === core).map(({key}) => key));
      const parts = [...shownParts].map(([place,text]) => {
        const [row,key] = JSON.parse(place);
        return {op:'part',row,key,value:JSON.parse(text)};
      }).filter(({row,key,value}) => row === own && value !== null && !waits.has(key));
      // If the chat was deleted here meanwhile, Core has no row with the new ID and skips all of it.
      if (!row) continue;
      added.set(at,{op:'add',id:core,kind:row.kind,parent:rows.get(id).parent,before:id,fields:row.fields,identity});
      along.push(...parts.map(part => ({...part,row:core,from:0,was:null})));
    }
    if (!isSplit) return operation;
    // Each split changes the queue, so only the last state of it has all new IDs.
    const [now] = copy.queue();
    return {...now,changes:[...now.changes.map((change, at) => added.get(at) ?? change),...along]};
  }
  /** A window from before a crash can still show an empty chat that was deleted later, and Core never takes a deleted ID again.
   * What the user begins in this chat is new, so it goes out once more, for a row with another ID. */
  function addAgain(operation, results) {
    const again = new Set();
    for (const [at,{op,id}] of operation.changes.entries()) {
      if (op !== 'add' || results[at]?.skipped !== 'removed') continue;
      const core = newId();
      pair(ids.ownOf(id),core);
      rename(id,core);
      again.add(core);
    }
    if (!again.size) return false;
    eachQueued(change => change.op === 'part' && again.has(change.row) ? {...change,from:0,was:null} : change);
    const [now] = copy.queue();
    copy.replace(operation.id,{...now,id:newId(),changes:now.changes.filter(({id,row}) => again.has(id ?? row))});
    return true;
  }
  /** Core took the operation, and its news are in the copy. */
  function settle(operation, {rev,results}) {
    if (!addAgain(operation,results)) copy.replace(operation.id);
    for (const [at,result] of results.entries()) {
      const change = operation.changes[at];
      // The row was there already, such as the same helper from another window.
      if (result.id && result.id !== change.id) {
        pair(ids.ownOf(change.id),result.id);
        rename(change.id,result.id);
      }
      if (change.op !== 'part') continue;
      if ('conflict' in result) join(change);
      else goOn(change,rev);
    }
  }
  function eachQueued(edit) {
    for (const operation of copy.queue()) {
      const changes = operation.changes.map(edit);
      if (changes.some((change, at) => change !== operation.changes[at])) copy.replace(operation.id,{...operation,changes});
    }
  }
  const rename = (from, to) => eachQueued(change => {
    const names = ['id','parent','before','row'].filter(name => change[name] === from);
    return names.length ? {...change,...Object.fromEntries(names.map(name => [name,to]))} : change;
  });
  const isSamePart = (one, other) => one.op === 'part' && one.row === other.row && one.key === other.key;
  // What the window changes next in this part began from this value. If another window was faster, the number does not fit.
  function goOn(part, rev) {
    const known = copy.part(part.row,part.key);
    const now = known && same(known.value,part.value) ? known.rev : rev;
    began.set(partKey(part),now);
    eachQueued(change => isSamePart(change,part) ? {...change,from:now} : change);
  }
  /** Another window changed the part too, and Core kept that value. */
  function join({row,key,value,was = null,keep_days}) {
    const other = copy.part(row,key),from = other?.rev ?? 0,later = copy.queue().flatMap(({changes}) => changes).findLast(change => isSamePart(change,{row,key}));
    const joined = merge({row:ids.ownOf(row),key,own:(later ?? {value}).value,other:other?.value ?? null,base:was});
    if (later) eachQueued(change => isSamePart(change,{row,key}) ? {...change,value:joined,from,was:other?.value ?? null} : change);
    else queue({name:'Update',changes:[{op:'part',row,key,value:joined,from,was:other?.value ?? null,...(keep_days && {keep_days})}]});
  }

  const post = ({id,window,name,changes}) =>
    request('POST','/list/changes',{id,window,name,changes:changes.map(({was,...change}) => change)});
  async function send() {
    const [first] = copy.queue();
    if (!first) return false;
    const operation = splitSecond(first);
    if (operation !== first) copy.replace(first.id,operation);
    let answer = {results:[]};
    try {
      answer = await post(operation);
    } catch (error) {
      // Core will never take it. The others must not wait for it.
      if (error.status !== 400 && error.status !== 422) throw error;
      fault(`The list did not take “${operation.name}”:`,error);
    }
    await read();
    settle(operation,answer);
    return true;
  }
  async function exchange() {
    do {
      again = false;
      await read();
      try {while (await send());}
      // An operation that does not go out must not hold the news.
      finally {tell()}
    } while (again);
  }
  /** Sends what waits and reads what is new. Without Core it tries again later. */
  function refresh() {
    if (!isOpen) return Promise.resolve();
    again = true;
    clearTimeout(retry);
    running ??= exchange().catch(error => {
      if (!error.isAway) fault('The list is not up to date:',error);
      again = false;
      retry = setTimeout(refresh,RETRY_MS);
    }).finally(() => {
      running = undefined;
      if (again) refresh();
    });
    return running;
  }

  const queue = ({name,changes}) => copy.add({id:newId(),name,changes});
  /** Other windows ended before Core got their changes. If this window changed the same part, both values go into one now:
   * the user sees only the last one of the queue, and would go on from there. */
  function takeOver() {
    const partsIn = operations => new Map(operations.flatMap(({changes}) => changes).filter(({op}) => op === 'part').map(part => [partKey(part),part]));
    let own = partsIn(copy.queue());
    for (const operations of copy.takeOver()) {
      for (const [key,{row,key:name,value,keep_days}] of partsIn(operations)) {
        const mine = own.get(key);
        if (!mine || same(mine.value,value)) continue;
        const {was = null} = operations.flatMap(({changes}) => changes).find(change => isSamePart(change,mine));
        const joined = merge({row:ids.ownOf(row),key:name,own:mine.value,other:value,base:was});
        // It stands behind both, so it gets its number from them. See goOn().
        queue({name:'Update',changes:[{op:'part',row,key:name,value:joined,from:0,was:value,...(keep_days && {keep_days})}]});
      }
      own = partsIn(copy.queue());
    }
  }

  return {
    request,read,pair,refresh,coreOf:ids.coreOf,
    /** From now on the window shows the list of Core. rows, parts: what it showed before. operations: what changed since then.
     * A change of a part there can have `was`: the value that it began from. */
    open({rows,parts,operations = []}) {
      shown.compare(rows);
      for (const part of parts) shownParts.set(partKey(part),textOf(part.value));
      operations.forEach(this.change);
      takeOver();
      isOpen = true;
      tell();
      return refresh();
    },
    /** What the user or an agent changed in the window. It is stored before Core gets it. */
    change({name,changes}) {
      const known = new Map(shown.all().map(row => [row.id,row]));
      shown.apply(changes);
      const own = changes.map(change => {
        if (change.op !== 'part') return ids.forCore(change.identity && change.op === 'set' ? {...change,was:known.get(change.id)?.identity ?? null} : change);
        const key = partKey(change),{was = JSON.parse(shownParts.get(key) ?? null)} = change,part = ids.forCore(change);
        shownParts.set(key,textOf(change.value));
        compared.delete(key);
        return {...part,from:began.get(partKey(part)) ?? 0,was};
      });
      queue({name,changes:own});
      refresh();
    }
  };
};
