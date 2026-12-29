// Stands in for the list of Circus Core: the requests of /list, with the same answers as list/edit.rs and list/merge.rs there.
import { randomUUID } from 'node:crypto';

// WebView2 gives each answer with its keys in the order of the alphabet.
const carried = value => Array.isArray(value) ? value.map(carried) : value && typeof value === 'object'
  ? Object.fromEntries(Object.keys(value).sort().map(key => [key,carried(value[key])])) : value;
export function createListCore() {
  const core = createCore(),{ask} = core;
  return Object.assign(core,{ask:async request => carried(await ask.call(core,request))});
}
function createCore() {
  const about = {list:randomUUID(),generation:randomUUID(),rev:1000},applied = new Map(),imports = new Map();
  let rows = new Map(),parts = new Map(),removed = new Map(),imported = new Map(),before;
  const ownerOf = identity => identity && [...rows.values()].find(row => row.identity === identity)?.id;
  const around = parent => [...rows.values()].filter(row => row.parent === parent).sort((a, b) => a.position - b.position || (a.id < b.id ? -1 : 1));
  const isBelow = (id, top) => !!id && (id === top || isBelow(rows.get(id)?.parent,top));
  const partKey = (row, key) => JSON.stringify([row,key]);

  function place(id, parent, next) {
    const others = around(parent).filter(row => row.id !== id),at = others.findIndex(row => row.id === next);
    if (at < 0) return (others.at(-1)?.position ?? 0) + 1;
    return ((others[at-1]?.position ?? others[at].position - 2) + others[at].position) / 2;
  }
  const steps = {
    add({id,kind,parent = null,before,fields = {},identity = null}) {
      if (removed.has(id)) return {skipped:'removed'};
      const owner = ownerOf(identity);
      if (owner || rows.has(id)) return {id:owner || id};
      const own = rows.has(parent) ? parent : null;
      rows.set(id,{id,kind,parent:own,position:place(id,own,before),fields,identity,rev:about.rev});
      return {id};
    },
    set({id,fields,identity}) {
      const row = rows.get(id),owner = ownerOf(identity);
      if (!row) return {skipped:'no_row'};
      if (owner && owner !== id) return {skipped:'identity',id:owner};
      const all = Object.entries({...row.fields,...fields}).filter(([,value]) => value !== null);
      rows.set(id,{...row,fields:Object.fromEntries(all),identity:identity ?? row.identity,rev:about.rev});
      return {};
    },
    move({id,parent = null,before}) {
      if (!rows.has(id)) return {skipped:'no_row'};
      if (parent && !rows.has(parent)) return {skipped:'no_parent'};
      if (isBelow(parent,id)) return {skipped:'cycle'};
      rows.set(id,{...rows.get(id),parent,position:place(id,parent,before),rev:about.rev});
      return {};
    },
    remove({id}) {
      if (!rows.has(id)) return {skipped:'no_row'};
      const gone = [...rows.keys()].filter(row => isBelow(row,id));
      for (const row of gone) {
        rows.delete(row);
        removed.set(row,about.rev);
        for (const [key,part] of parts) if (part.row === row) parts.delete(key);
      }
      return {removed:gone};
    },
    part({row,key,value,from,keep_days}) {
      if (!rows.has(row)) return {skipped:'no_row'};
      const known = parts.get(partKey(row,key));
      if (JSON.stringify(known?.value ?? null) === JSON.stringify(value)) return {};
      if (from !== undefined && from !== (known?.rev ?? 0)) return {conflict:known?.rev ?? 0};
      parts.set(partKey(row,key),{row,key,value,rev:about.rev,expires:keep_days ? 'later' : null});
      return {};
    }
  };
  function importRows({id:own,rows:old,parts:oldParts}) {
    before = {rows:new Map(rows),parts:new Map(parts),imported:new Map(imported),id:own,rev:about.rev};
    const ids = {},fresh = new Set(),conflicts = [];
    for (const {id,parent,...row} of old) {
      const known = imported.get(partKey(own,id));
      if (known) {
        ids[id] = known;
        continue;
      }
      const owner = ownerOf(row.identity);
      ids[id] = owner ?? (rows.has(id) || removed.has(id) ? randomUUID() : id);
      if (!owner) steps.add({...row,id:ids[id],parent:ids[parent] ?? null});
      imported.set(partKey(own,id),ids[id]);
      fresh.add(id);
    }
    for (const part of oldParts) if (fresh.has(part.row) && 'conflict' in steps.part({...part,row:ids[part.row],from:0})) conflicts.push({row:ids[part.row],key:part.key});
    imports.set(own,about.rev);
    return {ids,conflicts};
  }
  function restore({list,rows:own,parts:ownParts}) {
    if (!rows.size && !removed.size) about.list = list;
    const isSame = about.list === list,ids = {};
    for (const row of own) {
      const known = rows.get(row.id),owner = ownerOf(row.identity);
      if (removed.has(row.id)) continue;
      if (owner && owner !== row.id) ids[row.id] = owner;
      else if (!known || isSame && (known.old ?? known.rev) < row.rev) rows.set(row.id,{...row,rev:about.rev,old:row.rev});
    }
    for (const part of ownParts) {
      const row = ids[part.row] ?? part.row,known = parts.get(partKey(row,part.key));
      if (rows.has(row) && (!known || isSame && (known.old ?? known.rev) < part.rev)) parts.set(partKey(row,part.key),{...part,row,rev:about.rev,old:part.rev});
    }
    return {ids};
  }
  const after = (all, rev) => [...all.values()].filter(value => value.rev > rev).map(({old,...value}) => value);

  return {
    about,
    /** Everything as after a loss of the file: an empty list, or the state that keep() returned. */
    lose(kept) {
      [rows,parts,removed,imported] = [kept?.rows ?? new Map(),kept?.parts ?? new Map(),kept?.removed ?? new Map(),new Map()];
      Object.assign(about,kept ? {generation:randomUUID(),rev:kept.rev + 1_000_000} : {list:randomUUID(),generation:randomUUID(),rev:about.rev + 1000});
      applied.clear();
    },
    keep:() => ({rows:new Map(rows),parts:new Map(parts),removed:new Map(removed),rev:about.rev}),
    /** {status, body}, as from the host. */
    async ask({method,path,body:request}) {
      const {pathname,searchParams} = new URL(path,'http://core'),answer = body => ({status:200,body:structuredClone(body)});
      const body = structuredClone(request);
      if (method === 'GET') {
        const rev = Number(searchParams.get('after') ?? 0);
        return answer({...about,rows:after(rows,rev),parts:after(parts,rev),removed:[...removed].filter(([,at]) => at > rev).map(([id]) => id),imports:[...imports.keys()]});
      }
      if (method === 'DELETE') {
        if (before?.id !== decodeURIComponent(pathname.split('/').at(-1)) || before.rev !== about.rev) return {status:409,body:{error:'The list changed after the import'}};
        about.rev++;
        for (const id of rows.keys()) if (!before.rows.has(id)) removed.set(id,about.rev);
        ({rows,parts,imported} = before);
        imports.delete(before.id);
        return answer({...about});
      }
      if (applied.has(body.id) && pathname === '/list/changes') return answer({...about,results:applied.get(body.id)});
      about.rev++;
      if (pathname === '/list/imports') return answer({...about,...importRows(body)});
      if (pathname === '/list/restore') return answer({...about,...restore(body)});
      const results = body.changes.map(({op,...change}) => steps[op](change));
      applied.set(body.id,results);
      return answer({...about,results});
    }
  };
}
