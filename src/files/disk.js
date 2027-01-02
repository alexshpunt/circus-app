// The files of a real chat. They lie on the machine of the chat, and the page gets them in parts from there.
const {formatOf,textKind,encodingOf} = require('files/formats');
// A longer text shows only its start, because the colors of a text take the whole of it at once.
// checks/files-disk.cjs prints how long the window waits for a text of this size.
const TEXT_BYTES = 2_000_000;

// The own decoder of the browser is many times faster. Node, which runs the unit tests, does not have it.
const bytesOf = data => Uint8Array.fromBase64?.(data) ?? Uint8Array.from(atob(data),letter => letter.charCodeAt(0));
// The browser keeps a Blob outside of the page and puts a large one on the disk. So a film of any length can open.
const keep = bytes => new Blob([bytes]);
const stampIn = found => found ? found.size + ' ' + found.modified : 'none';
const byName = (a,b) => a.localeCompare(b);

/** `folder` is the one of the chat, `machine` its machine and `session` its session. A new chat can still change them. */
module.exports = function createDisk({system,folder,machine,session = () => undefined}) {
  const ask = (action,request) => system.file(action,{...request,folder:folder()});

  return {
    place:() => `${machine() ?? ''}\n${folder()}`,
    /** What a file is and where it lies: {path, folder, project, size, modified, line, runs, editors}, or null. */
    find:name => ask('find',{name}),
    /** The names in a folder of the project. */
    async list(path) {
      const found = await ask('look',{path});
      if (found?.kind !== 'folder') return {folders:[],files:[]};
      const names = folders => found.entries.filter(entry => entry.folder === folders).map(({name}) => name).sort(byName);
      return {folders:names(true),files:names(false)};
    },
    /** All files of the project, without those that Git ignores. */
    names:() => ask('names',{}),
    /** The uncommitted changes of the folder or of the worktree that the chat made, see real/changes.mjs. `known` has the stamps of those that the page has. */
    changes:known => ask('changes',{known,session:session()}),
    /** A text that changes with the file. */
    stampOf:path => ask('find',{name:path}).then(stampIn),
    /** The same text for what `find` gave. */
    stampIn,
    /** All bytes of a file, or null when it is not there or has more than `most` bytes. */
    async blob(path,most = Infinity) {
      const parts = [];
      let from = 0,size;
      do {
        const part = await ask('read',{path,from});
        if (!part || part.size > most) return null;
        const bytes = bytesOf(part.data);
        size = part.size;
        if (!bytes.length) break;
        parts.push(keep(bytes));
        from += bytes.length;
      } while (from < size);
      return new Blob(parts,{type:formatOf(path)?.type});
    },
    /**
     * Resolves with {kind, blob, size} or {kind, text, size, cut}, or with null after `stopped` said so.
     * `progress` gets the bytes that are here and the bytes of the file. `format` is {kind, type}.
     */
    async load(path,{format = formatOf(path),progress = () => {},stopped = () => false} = {}) {
      const parts = [];
      let from = 0,size,encoding;
      do {
        const part = await ask('read',{path,from});
        if (stopped()) return null;
        if (!part) throw new Error('This file is no longer there');
        const bytes = bytesOf(part.data);
        size = part.size;
        if (!from && !format) {
          encoding = encodingOf(bytes,bytes.length >= size);
          if (!encoding) return {kind:'unknown',size};
        }
        if (!bytes.length) break;
        parts.push(keep(bytes));
        from += bytes.length;
        progress(from,size);
      } while (from < size && (format || from < TEXT_BYTES));
      const blob = new Blob(parts,{type:format?.type});
      if (format) return {kind:format.kind,blob,size};
      const cut = from < size || from > TEXT_BYTES,start = cut ? blob.slice(0,TEXT_BYTES) : blob;
      try {
        const text = new TextDecoder(encoding,{fatal:true}).decode(await start.arrayBuffer(),{stream:cut});
        // The last line of a part is not whole.
        return {kind:textKind(path),text:cut ? text.slice(0,text.lastIndexOf('\n') + 1) || text : text,size,cut};
      } catch {
        return {kind:'unknown',size};
      }
    }
  };
};
