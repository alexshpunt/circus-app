// The disk of a simulated machine, for the states and the checks. It works in the page and in Node.js.
const PART_BYTES = 1024 * 1024;
const KEPT = '/home/ada/.local/state/circus/attachments/';
// A function makes the bytes only when a state needs them.
const toBytes = content => typeof content === 'function' ? toBytes(content()) : typeof content === 'string' ? new TextEncoder().encode(content) : Uint8Array.from(content);
const fromBase64 = data => Uint8Array.from(atob(data),sign => sign.charCodeAt(0));
function toBase64(bytes) {
  let text = '';
  // More of them at once is too much for one call.
  for (let from = 0; from < bytes.length; from += 0x8000) text += String.fromCharCode(...bytes.subarray(from,from + 0x8000));
  return btoa(text);
}

/** The files of one machine. `files` has the path in `folder` and the bytes or the text of each file. */
function createDisk(folder,files) {
  const disk = new Map(Object.entries(files).map(([path,content]) => [path,{bytes:toBytes(content),modified:1}]));
  const inside = path => path.replace(folder + '/','').replace(/^\.(\/|$)/,'');
  const isFolder = path => !path || path === folder || [...disk.keys()].some(name => name.startsWith(path + '/'));
  const whole = path => path.startsWith('/') ? path : path ? `${folder}/${path}` : folder;

  const actions = {
    look({path}) {
      const own = inside(path),file = disk.get(own);
      if (file) return {kind:'file',path:whole(own),size:file.bytes.length,modified:file.modified};
      if (!isFolder(own)) return null;
      const under = own && own !== folder ? own + '/' : '',entries = new Map();
      for (const name of disk.keys()) if (name.startsWith(under)) {
        const [first,...rest] = name.slice(under.length).split('/');
        if (first) entries.set(first,{name:first,folder:!!rest.length});
      }
      return {kind:'folder',path:whole(own),entries:[...entries.values()]};
    },
    find({name}) {
      const [path,line] = name.split(':'),found = actions.look({path});
      return found && {path:found.path,folder:found.kind === 'folder',line:line && Number(line),project:folder,size:found.size,modified:found.modified};
    },
    names:() => ({names:[...disk.keys()],cut:false}),
    read({path,from}) {
      const file = disk.get(inside(path));
      if (file?.problem) throw new Error(file.problem);
      return file ? {data:toBase64(file.bytes.subarray(from,from + PART_BYTES)),size:file.bytes.length} : null;
    },
    keep({id,name,from,data,isLast}) {
      if (keepProblem) throw new Error(keepProblem);
      const path = `${KEPT}${id}/${name}`,before = from ? disk.get(path).bytes : [];
      disk.set(path,{bytes:Uint8Array.from([...before,...fromBase64(data)]),modified:1});
      return isLast ? {path} : {};
    }
  };
  let keepProblem;
  return {
    /** The agent writes a file. */
    write:(path,content) => disk.set(path,{bytes:toBytes(content),modified:(disk.get(path)?.modified ?? 0) + 1}),
    remove:path => disk.delete(path),
    /** The files that the user sent, as [path, bytes]. */
    kept:() => [...disk].filter(([path]) => path.startsWith(KEPT)).map(([path,{bytes}]) => [path,bytes]),
    /** While this has a text, no file of the user arrives. */
    refuseFiles:problem => {keepProblem = problem},
    /** The host cannot read this file. */
    refuse:(path,problem) => {disk.get(path).problem = problem},
    answer:({action,...request}) => actions[action]?.(request)
  };
}
module.exports = createDisk;
