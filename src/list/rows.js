// The list of projects and chats as rows, the way Circus Core keeps it. The sidebar changes its tree, and compare() tells
// which operations make these rows equal to it. The rows do not know folds, the selection or anything else of one window.
//
// A row: {id, kind: 'project' or 'chat', parent: the ID of its project or chat, or null, fields, identity}.
// identity: only one row can have it, such as the session of a chat. A field without a value is not there.
// The changes, as in `POST /list/changes` of Circus Core:
//   {op:'add', id, kind, parent, before, fields, identity}   before: the row after it. null puts it at the end.
//   {op:'set', id, fields, identity}   only the fields that change. null removes one.
//   {op:'move', id, parent, before}
//   {op:'remove', id}   with all below it. compare() never makes it: a row that is missing can be a fault.

const same = (one, other) => JSON.stringify(one) === JSON.stringify(other);
const isEmpty = value => value === undefined || value === null || value === false || value === '';
const withValues = fields => Object.fromEntries(Object.entries(fields).filter(([,value]) => !isEmpty(value)));

/** The places in `values` of the longest part that only grows. Those rows stay, and all others move around them. */
function longestRun(values) {
  const ends = [],before = [];
  for (const [at,value] of values.entries()) {
    // The first end that is larger. The ends grow, so half of them drop out with each step.
    let length = 0;
    for (let most = ends.length; length < most;) {
      const middle = length + most >> 1;
      if (values[ends[middle]] > value) most = middle;
      else length = middle + 1;
    }
    before[at] = ends[length-1];
    ends[length] = at;
  }
  const run = new Set();
  for (let at = ends.at(-1); at !== undefined; at = before[at]) run.add(at);
  return run;
}

module.exports = function createRows() {
  const rows = new Map(),children = new Map([[null,[]]]);
  const below = parent => {
    if (!children.has(parent)) children.set(parent,[]);
    return children.get(parent);
  };

  function place(row, parent, before) {
    const around = below(parent),at = around.indexOf(before);
    around.splice(at < 0 ? around.length : at,0,row.id);
    row.parent = parent;
  }
  function takeOut(row) {
    const around = below(row.parent);
    around.splice(around.indexOf(row.id),1);
  }
  const isBelow = (id, top) => id !== null && (id === top || isBelow(rows.get(id)?.parent ?? null,top));

  function set(row, {fields = {},identity}) {
    row.fields = withValues({...row.fields,...structuredClone(fields)});
    if (identity) row.identity = identity;
  }
  const steps = {
    add({id,kind,parent = null,before,fields,identity}) {
      if (rows.has(id)) return;
      const row = {id,kind,parent:null,fields:{}};
      rows.set(id,row);
      set(row,{fields,identity});
      place(row,rows.has(parent) ? parent : null,before);
    },
    set:change => rows.has(change.id) && set(rows.get(change.id),change),
    move({id,parent = null,before}) {
      const row = rows.get(id);
      if (!row || parent !== null && !rows.has(parent) || isBelow(parent,id)) return;
      takeOut(row);
      place(row,parent,before);
    },
    remove({id}) {
      const row = rows.get(id);
      if (!row) return;
      for (const child of [...below(id)]) steps.remove({id:child});
      takeOut(row);
      children.delete(id);
      rows.delete(id);
    }
  };

  function difference(row, wanted) {
    const fields = withValues(wanted.fields),changed = {};
    for (const [name,value] of Object.entries(fields)) if (!same(value,row.fields[name])) changed[name] = structuredClone(value);
    // A field that this version does not know comes from a newer one, so it stays.
    for (const name of Object.keys(wanted.fields)) if (name in row.fields && !(name in fields)) changed[name] = null;
    const identity = wanted.identity && wanted.identity !== row.identity ? wanted.identity : undefined;
    return (identity || Object.keys(changed).length) && {op:'set',id:row.id,fields:changed,...(identity && {identity})};
  }

  /** wanted: the rows of the tree in their order, each parent before what is in it. Answers the changes and takes them over. */
  function compare(wanted) {
    const changes = [],around = new Map();
    const step = change => {
      changes.push(change);
      steps[change.op](change);
    };
    for (const row of wanted) {
      const parent = row.parent ?? null;
      if (!around.has(parent)) around.set(parent,[]);
      around.get(parent).push(row);
    }
    for (const [parent,group] of around) {
      const old = new Map(below(parent).map((id,at) => [id,at])),known = group.filter(({id}) => old.has(id));
      const run = longestRun(known.map(({id}) => old.get(id)));
      const stays = new Set(known.filter((_,at) => run.has(at)).map(({id}) => id));
      // From the last one to the first, so that the row after each one is in its place already.
      let before = null;
      for (const row of [...group].reverse()) {
        const {id,kind,identity} = row;
        if (!rows.has(id)) step({op:'add',id,kind,parent,before,fields:structuredClone(withValues(row.fields)),...(identity && {identity})});
        else if (!stays.has(id)) step({op:'move',id,parent,before});
        before = id;
      }
    }
    for (const row of wanted) {
      const change = difference(rows.get(row.id),row);
      if (change) step(change);
    }
    return changes;
  }

  return {
    compare,
    get:id => rows.get(id) && structuredClone(rows.get(id)),
    has:id => rows.has(id),
    apply(changes) {
      for (const change of changes) steps[change.op]?.(change);
    },
    /** All rows, each parent before what is in it. */
    all(parent = null) {
      return (children.get(parent) ?? []).flatMap(id => [structuredClone(rows.get(id)),...this.all(id)]);
    }
  };
};
