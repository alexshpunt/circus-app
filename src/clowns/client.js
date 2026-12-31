// Keeps the records of the clowns in Circus Core and their rows in the list equal. A clown is a record with an ordinary chat.
//
// The row tells its name, its session, its model, its project and whether it is in the archive, because only the windows change them. The
// look has two sides: the user changes it in a window, and the clown draws an icon for itself through Circus Core.

const OWN = ['name','agent','session','model','level','archived','project'],LOOK = ['icon','color'];
const PATH = '/clowns';
const isOther = (row, record, key) => (row[key] ?? null) !== (record[key] ?? null);

/**
 * ask({method, path, body}): resolves with {status, body}, and rejects when Circus Core is not there.
 * rows(): the clowns of this window: [{id, name, agent, session, model, level, archived, project, icon, color}], id: that of the record.
 *   project: its row in Circus Core, or undefined above the projects.
 * show(id, {icon, color}): the clown has another look now.
 * isChosen(icon): the user took this icon, so the clown must not change it.
 * deleted: {read(), write(ids)}: the clowns that the user deleted and that Circus Core still has, also for the next window.
 * changed(): the records are others, or Circus Core turned out to have no clowns. fault(text, error) logs.
 */
module.exports = function createClownClient({ask,rows:shownRows,show,isChosen,deleted,changed,fault}) {
  // The last known record of each clown, which is what the row and the record had in common.
  const records = new Map(),telling = new Set(),waiting = new Set(),doomed = new Set(deleted.read());
  // By clown: the icons that it drew here and that it replaced later. The list of another window can still bring one.
  const replaced = new Map();
  // By clown: the values of its row that another window changed in the record. The list brings them into the row later. To tell
  // them would undo that change, and two windows would do so in turn without an end.
  const outdated = new Map();
  let isHere = false;
  // Circus Core stores a name with single spaces.
  const rows = () => shownRows().map(row => ({...row,name:row.name.trim().replace(/\s+/g,' ')}));

  async function request(method, path, body) {
    const answer = await ask({method,path,body});
    if (answer.status >= 400) throw Object.assign(new Error(answer.body?.error ?? `The clowns answered ${answer.status}`),{status:answer.status});
    return answer.body;
  }
  function take(record) {
    const known = records.get(record.id);
    if (known?.version >= record.version) return;
    records.set(record.id,record);
    if (known?.icon && !known.chosen && isOther(known,record,'icon')) replaced.set(record.id,new Set(replaced.get(record.id)).add(known.icon));
    const row = rows().find(({id}) => id === record.id);
    if (row && known) {
      const late = OWN.filter(key => isOther(record,known,key) && !isOther(row,known,key));
      outdated.set(record.id,{...outdated.get(record.id),...Object.fromEntries(late.map(key => [key,row[key]]))});
    }
    // What the user changed here and Circus Core does not know yet stays.
    if (!row || !LOOK.some(key => isOther(row,record,key)) || known && LOOK.some(key => isOther(row,known,key)) && !hasReplacedIcon(row,record)) return;
    showLook(record);
  }
  const showLook = ({id,icon,color}) => show(id,{icon:icon ?? undefined,color:color ?? undefined});
  const hasReplacedIcon = (row, record) => !record.chosen && isOther(row,record,'icon') && isChosen(row.icon ?? '') && !!replaced.get(row.id)?.has(row.icon);
  /** Resolves with the clowns that this window did not know. */
  async function read() {
    let found;
    try {
      found = await request('GET',PATH);
    } catch (error) {
      if (error.status !== 404) throw error;
      // A Circus Core from before the clowns.
      isHere = false;
      changed();
      return [];
    }
    isHere = true;
    const fresh = found.filter(({id}) => !records.has(id) && !doomed.has(id));
    for (const id of records.keys()) if (!found.some(record => record.id === id)) records.delete(id);
    for (const record of found) take(record);
    changed();
    await Promise.all([...doomed].map(remove));
    tell();
    return fresh;
  }
  function isOutdated(row, key) {
    const late = outdated.get(row.id);
    if (!late || !(key in late)) return false;
    if (late[key] === row[key]) return true;
    delete late[key];
    return false;
  }
  function changesOf(row, record) {
    if (hasReplacedIcon(row,record)) {
      showLook(record);
      row = {...row,icon:record.icon,color:record.color};
    }
    // A row does not know its session and its model before its chat starts.
    const own = OWN.filter(key => row[key] !== undefined && key in record && !isOutdated(row,key) && isOther(row,record,key));
    const changes = Object.fromEntries([...own,...LOOK.filter(key => isOther(row,record,key))].map(key => [key,row[key] ?? null]));
    return 'icon' in changes ? {...changes,chosen:!!row.icon && isChosen(row.icon)} : changes;
  }
  /** changesFrom(record): what must be different in it. */
  async function store(id, changesFrom) {
    // The second try has the record that another window or the clown changed meanwhile.
    for (let isAgain = false;;) {
      const record = records.get(id),changes = record && changesFrom(record);
      if (!changes || !Object.keys(changes).length) return;
      try {
        take(await request('PATCH',`${PATH}/${id}`,{version:record.version,changes}));
        return;
      } catch (error) {
        if (error.status !== 409 || isAgain) throw error;
        isAgain = true;
        for (const next of await request('GET',PATH)) if (next.id === id) take(next);
      }
    }
  }
  const tellOne = id => store(id,record => {
    const row = rows().find(row => row.id === id);
    return row && changesOf(row,record);
  });
  /** Tells Circus Core what is different in the rows. Without a connection the next read() does it. */
  function tell() {
    for (const {id} of rows()) tellSoon(id);
  }
  function tellSoon(id) {
    if (telling.has(id)) return void waiting.add(id);
    if (!records.has(id)) return;
    telling.add(id);
    tellOne(id).catch(error => {if (error.status) fault('The clown was not stored:',error)}).finally(() => {
      telling.delete(id);
      // The row changed again meanwhile. Only this one: with all of them, several clowns would start each other without an end.
      if (waiting.delete(id)) tellSoon(id);
    });
  }
  /** The list brought rows of another window. What it brought is late no more, so the user can choose the old value again. */
  function expire() {
    for (const row of rows()) for (const key of OWN) isOutdated(row,key);
  }
  let seeing = Promise.resolve();
  /**
   * The user opens or closes a private project or the personal memory for the clown. project: the ID of its row in Circus
   * Core. Rejects with the reason.
   */
  function see(id, {project,isOpen}) {
    // One after the other, because each change starts from the list of the one before it.
    const change = seeing.then(() => store(id,({closed_projects:closed}) => project === undefined ? {personal_memory:isOpen}
      : closed.includes(project) !== isOpen ? {} : {closed_projects:isOpen ? closed.filter(one => one !== project) : [...closed,project]}));
    seeing = change.catch(() => {});
    return change.finally(changed);
  }
  function doom(id, isDoomed) {
    doomed[isDoomed ? 'add' : 'delete'](id);
    deleted.write([...doomed]);
  }
  /** The user deleted the clown. Its folder stays. One that comes with Circus goes into the archive of Circus Core. */
  async function remove(id) {
    doom(id,true);
    try {
      const record = (await request('GET',PATH)).find(record => record.id === id);
      if (record) await request('DELETE',`${PATH}/${id}?version=${record.version}`);
      records.delete(id);
      if (record?.built_in) for (const kept of await request('GET',PATH)) if (kept.id === id) take(kept);
      doom(id,false);
    } catch (error) {
      if (error.status) fault('The clown was not deleted:',error);
    }
  }
  return {read,tell,expire,see,remove,isHere:() => isHere,
    /** Whether a clown can be in a project. An older Circus Core knows only clowns above them. */
    hasProjects:() => isHere && [...records.values()].every(record => 'project' in record),
    records:() => [...records.values()].filter(({id}) => !doomed.has(id)),
    /** Makes the clown that comes with Circus under this key, or gives the one that is there. Nothing with a Circus Core from before these clowns. */
    async createBuiltIn(key, about) {
      try {
        const record = await request('PUT',`${PATH}/built-in/${key}`,about);
        records.set(record.id,record);
        return record;
      } catch (error) {
        if (error.status !== 404 && error.status !== 405) throw error;
      }
    },
    async create(about) {
      const record = await request('POST',PATH,about);
      records.set(record.id,record);
      return record;
    }};
};
