// The places of the memory that the tab of a chat shows, and their rows in the tree.
const PERSONAL = 'personal';
/** The part that a catalog belongs to. */
const scopeOf = ({project,clown}) => clown ? 'clown ' + clown.id : project ?? PERSONAL;

/**
 * chat(): {projects, isFar, isClown}, see memory/index.js. client(): see memory/client.js. readsPersonal(): this chat can use
 * the personal part. A clown can have a part of its own, and only this clown and the user read it. The `file` of a row is its place: {key, type, scope, catalog, number}.
 */
module.exports = function createPlaces({chat,client,readsPersonal,icon}) {
  // A row that stays the same keeps its object, so it stays open and in focus.
  const known = new Map(),places = new Map();
  let firstCatalog;
  const place = (key, facts) => {
    if (!places.has(key)) places.set(key,{key,...facts});
    return places.get(key);
  };
  const to = {
    recent:() => place('recent',{type:'recent'}),
    scope:scope => place('scope ' + scope,{type:'scope',scope}),
    catalog:catalog => place('catalog ' + catalog.id,{type:'catalog',scope:scopeOf(catalog),catalog:catalog.id}),
    record:number => place('record ' + number,{type:'record',number})
  };
  const personal = () => ({id:PERSONAL,name:'Personal',icon:icon('person')});
  const clowns = () => [...new Map(client().catalogs().filter(({clown}) => clown).map(({clown}) => [clown.id,clown])).values()].map(({id,name,is_deleted:isDeleted}) =>
    ({name:isDeleted ? name + ' (deleted)' : name,icon:chat().clownIcon(id) ?? icon('person'),id:'clown ' + id,isClown:true}));
  /** The projects around the chat, the nearest first, the personal part and those of the clowns: [{id, name, icon, isPrivate, isClown}]. */
  function scopes() {
    const {projects,isFar,isClown,allProjects} = chat();
    if (!isFar && !isClown) return [...projects,personal(),...clowns()];
    // A clown works for all projects. Of another machine the window does not know the projects.
    const ids = [...new Set(client().catalogs().map(({project}) => project).filter(Boolean))];
    return [...ids.map((id, at) => allProjects().find(project => project.id === id) ?? {id,name:isFar ? 'Project ' + (at + 1) + ' of this machine' : 'A deleted project',icon:icon('folder')}),personal(),...clowns()];
  }
  const catalogsOf = scope => client().catalogs().filter(catalog => scopeOf(catalog) === scope).sort((a, b) => a.name.localeCompare(b.name));
  const recordsOf = catalog => client().records().filter(record => record.catalog === catalog).sort((a, b) => a.name.localeCompare(b.name));
  function rowOf(place, row, print) {
    const old = known.get(place.key);
    if (old?.print === print) return old;
    // The new row takes the place of the old one, also as a parent.
    const next = Object.assign(old ?? {open:place.type === 'scope' || place.key === firstCatalog},row,{print,path:place.key,file:place,element:undefined});
    known.set(place.key,next);
    return next;
  }
  const row = (place, facts) => rowOf(place,facts,JSON.stringify([facts.name,facts.within,facts.title,facts.icon,facts.parents.map(({path}) => path)]));
  function rows() {
    const all = [row(to.recent(),{name:'Recent changes',title:'What the agents stored and changed, the newest first',icon:icon('history'),parents:[]})],shown = scopes();
    // The first catalog of the nearest project is open, so that the user sees records at once.
    const [first] = shown.flatMap(({id}) => catalogsOf(id));
    if (first) firstCatalog ??= to.catalog(first).key;
    for (const {id,name,icon:sign,isPrivate} of shown) {
      const note = id === PERSONAL ? readsPersonal() ? '' : 'Not for this chat' : isPrivate ? 'Private' : '';
      const scope = row(to.scope(id),{folder:true,name,title:name,within:note,icon:sign,parents:[]});
      all.push(scope);
      for (const catalog of catalogsOf(id)) {
        const own = recordsOf(catalog.id);
        const folder = row(to.catalog(catalog),{folder:true,name:catalog.name,title:catalog.description,within:String(own.length),parents:[scope]});
        all.push(folder,...own.map(({number,name:record,summary}) => row(to.record(number),{name:record,title:summary,parents:[scope,folder]})));
      }
    }
    return all;
  }
  /** Where a version of a record is, such as "Development / Pricing". */
  function pathOf(catalog) {
    const found = client().catalog(catalog);
    if (!found) return 'a deleted catalog';
    const scope = scopeOf(found),name = [...scopes(),...chat().allProjects()].find(({id}) => id === scope)?.name ?? found.clown?.name ?? 'Another project';
    return name + ' / ' + found.name;
  }
  return {PERSONAL,iconOf:scope => scopes().find(({id}) => id === scope)?.icon ?? icon('folder'),scopeOf,to,scopes,catalogsOf,recordsOf,rows,pathOf,nameOf:scope => scopes().find(({id}) => id === scope)?.name ?? 'Another project'};
};
