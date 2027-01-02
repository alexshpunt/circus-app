// The files that the output of a terminal names. A word is a link only when its file is there. So the disk is asked for the word
// under the pointer, and the answer counts for a moment, because a program makes and removes files.
const KEPT_MS = 3000,MOST_KNOWN = 200;
const BREAK = /[\s"'`,;()[\]{}<>|\u2500-\u259f]/;
// A name without a folder needs an extension. Else each word would be a question to the disk.
const LIKE_PATH = /^(?=.*[\p{L}\p{N}])(?:.*[\\/].*|.*\.[a-z]\w{0,9}(?::\d+)*)$/iu,WEB = /^[a-z][a-z\d+.-]+:\/\//i;
// What stands before the path, such as --config=, and what a compiler or grep writes behind it.
const BEFORE = /^(?:[*:=]+|-{0,2}[\w-]+=)/,TEXT_BEHIND = /^(.*?\.\w+(?::\d+){0,2}):(?![\\/\d]).*$/,END = /[.:!?*=]+$/;
// The two sides of a diff of Git.
const SIDE = /^[ab]\/(?=.)/;
const FULL = /^(?:[\\/~]|[a-z]:[\\/])/i;

/** The path around this place of a line: {names, from, to}, or nothing. names: what it can mean, the most exact first. */
function pathIn(text, at) {
  if (at >= text.length || BREAK.test(text[at])) return;
  let from = at,to = at;
  while (from > 0 && !BREAK.test(text[from - 1])) from--;
  while (to < text.length && !BREAK.test(text[to])) to++;
  const word = text.slice(from,to),[before = ''] = BEFORE.exec(word) ?? [];
  const name = word.slice(before.length).replace(TEXT_BEHIND,'$1').replace(END,'');
  from += before.length;
  to = from + name.length;
  if (at < from || at >= to || WEB.test(word) || !LIKE_PATH.test(name)) return;
  return {names:SIDE.test(name) ? [name,name.slice(2)] : [name],from,to};
}

/** The path in the address of a file that a program put behind its words, such as `ls --hyperlink`. */
function pathOf(uri) {
  const {pathname,hash} = new URL(uri),[,line] = /^#L?(\d+)/.exec(hash) ?? [];
  let path = pathname;
  // Bytes of another encoding name no file here.
  try {path = decodeURIComponent(pathname)} catch {}
  return path.replace(/^\/(?=[a-z]:)/i,'') + (line ? ':' + line : '');
}

/**
 * files: see circus.links. terminal(): as in chat.terminals. changed(): a word became a link, or is none any more.
 * Returns look(names): {file, done}. file: what is known now, or nothing. done resolves with the answer of the disk.
 */
function createLook({files,terminal,changed}) {
  const known = new Map();
  return names => {
    const {folder,isElsewhere} = terminal();
    if (!files || isElsewhere) return {};
    // Without a folder of its own the name begins in that of the chat.
    // No state: the folder draws nothing, see checks/terminal-links.test.mjs.
    const paths = names.map(name => !folder || FULL.test(name) ? name : folder.replace(/[\\/]$/,'') + '/' + name),key = paths.join('\n');
    const last = known.get(key),now = performance.now();
    if (last && now - last.at < KEPT_MS) return last;
    if (known.size > MOST_KNOWN) known.clear();
    const next = {at:now,file:last?.file};
    // A machine that does not answer has no links.
    next.done = files.find(paths).catch(() => {}).then(file => {
      const isOther = !file !== !next.file;
      next.file = file;
      if (isOther) changed();
      return file;
    });
    known.set(key,next);
    return next;
  };
}
module.exports = {pathIn,pathOf,createLook};
