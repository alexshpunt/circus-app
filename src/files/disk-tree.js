// The rows of the tree for the files of a real chat. A folder gets its rows when it opens. A search looks at all
// names of the project and shows the best of them.
const MOST_FOUND = 200;

const nameOf = path => path.split('/').at(-1);
const folderOf = path => path.split('/').slice(0,-1).join('/');

/** `fileOf` gives the one object of a file by its path. `change` puts the rows into the tree. */
module.exports = function createDiskTree({disk,fileOf,change}) {
  let top = {path:'',open:true}, problem = '', names, isCut = false, reading = false, last = {};

  const at = (folder,name) => folder.path ? `${folder.path}/${name}` : name;
  const rowsIn = folder => (folder.rows ?? []).flatMap(row => row.folder ? [row,...rowsIn(row)] : [row]);
  const publish = () => change(rowsIn(top));

  /** Reads a folder again. Rows that are still there stay as they are, so open folders stay open. */
  async function read(folder) {
    const mine = top;
    const {folders,files} = await disk.list(folder.path);
    if (mine !== top) return;
    const parents = folder === top ? [] : [...folder.parents,folder];
    const old = new Map((folder.rows ?? []).map(row => [row.name + !!row.folder,row]));
    const next = [
      ...folders.map(name => old.get(name + true) ?? {folder:true,name,path:at(folder,name),parents}),
      ...files.map(name => old.get(name + false) ?? {name,path:at(folder,name),file:fileOf(at(folder,name)),parents})
    ];
    const same = folder.rows?.length === next.length && next.every((row,index) => row === folder.rows[index]);
    folder.rows = next;
    if (!same) publish();
  }
  async function attempt(work) {
    try {
      await work();
      if (problem) {
        problem = '';
        publish();
      }
    } catch (error) {
      problem = error.message;
      publish();
    }
  }
  async function readNames() {
    const mine = top;
    let found;
    reading = true;
    await attempt(async () => {found = await disk.names()});
    reading = false;
    // The names of another folder are of no use. The next search asks again.
    if (mine !== top) return;
    names = found?.names ?? [];
    isCut = !!found?.cut;
  }

  // First the names that start with the text, then those that have it, then the folders that have it.
  function best(text) {
    const groups = [[],[],[]];
    for (const path of names) {
      const low = path.toLowerCase(),name = low.slice(low.lastIndexOf('/') + 1);
      if (!low.includes(text)) continue;
      groups[name.startsWith(text) ? 0 : name.includes(text) ? 1 : 2].push(path);
    }
    return groups.flat();
  }
  function noteOf(all,shown) {
    if (!all && problem) return problem;
    const parts = [];
    if (!all) parts.push('No files match');
    if (all > shown) parts.push(`${shown} of ${all} files. Type more to find the others`);
    // The machine stops at a number of names, so a file can be missing here.
    if (isCut) parts.push(`The search knows only the first ${names.length} files of this folder`);
    return parts.join('. ');
  }
  return {
    note:() => problem || (top.rows ? 'No files here' : 'Loading…'),
    open:row => attempt(() => read(row)),
    /** Opens the folders down to a file. */
    reach:file => attempt(async () => {
      const mine = top;
      let folder = top;
      if (!folder.rows) await read(folder);
      for (const name of folderOf(file.path).split('/').filter(Boolean)) {
        folder = folder.rows?.find(row => row.folder && row.name === name);
        if (!folder || mine !== top) return;
        folder.open = true;
        if (!folder.rows) await read(folder);
      }
      publish();
    }),
    /** {rows, note}. `again` runs when the names are here. */
    search(text,again) {
      if (!names) {
        if (!reading) readNames().then(again);
        return {rows:last.rows ?? [],note:'Loading…'};
      }
      if (last.text === text && last.names === names) return last;
      const all = best(text),rows = all.slice(0,MOST_FOUND).map(path =>
        ({name:nameOf(path),path,within:folderOf(path),file:fileOf(path),parents:[]}));
      return last = {text,names,rows,note:noteOf(all.length,rows.length)};
    },
    /** The disk can have changed. Reads what the tree shows. */
    renew:() => attempt(async () => {
      const mine = top;
      await read(top);
      for (const row of rowsIn(top)) if (row.folder && row.open && row.parents.every(({open}) => open) && mine === top) await read(row);
    }),
    /** A new search asks for the names again. */
    forgetNames() {names = undefined},
    /** The chat has another folder. */
    reset() {
      top = {path:'',open:true};
      names = undefined;
      last = {};
      problem = '';
      publish();
    }
  };
};
