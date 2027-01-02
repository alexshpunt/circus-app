// The changes of a real chat. Git tells them on the machine of the chat (real/changes.mjs), and the view follows them while the
// user sees it.
const {readPatch} = require('real/patch');

const LOOK_MS = 2000;
// In a large repository Git thinks long. It gets this many times as long a pause.
const REST = 10;
// A longer diff waits for a press, because its lines would hold up the page: that of one file, and that of all files together.
const MOST_ROWS = 3000,MOST_LETTERS = 300_000,MOST_ROWS_TOGETHER = 10_000;

const linesIn = text => text ? text.split('\n').length - 1 : 0;
const rowsIn = ({patch,after}) => linesIn(patch) + linesIn(after);

/** The change as the diff takes it: {path, before, after, parts}, see steps/diff.js. */
function toEdit({stamp,patch,created,...file}) {
  if (patch) {
    // A file that became a link has two patches.
    const read = readPatch(patch),parts = read.flatMap(({parts}) => parts);
    if (parts.length) return {...file,before:created ? '' : read[0].before,after:read.at(-1).after,parts};
  }
  // Without a text the view says why.
  if (patch !== undefined || file.after === '' || file.after !== undefined && file.after === file.before) return {...file,...(created && {before:''}),after:undefined,isSame:true};
  return {...file,...(created && {before:''})};
}

/**
 * show(edits, problem, worktree): the new changes. problem is a reason why there are none. worktree: the folder that they are in, if
 * it is not the one of the chat. mayShow(): the user does nothing now that new
 * lines would disturb. needs(path): the file has comments, so its lines must be there.
 */
module.exports = function createSource({disk,isShown,show,mayShow,needs}) {
  // By path: {file, edit, held}. The machine sends a file again only after a change.
  let files = new Map(),place,looking,nextLook = 0,told,worktree;
  const revealed = new Set();

  function draw(list) {
    let rows = 0;
    const next = new Map();
    for (const file of list) {
      const old = files.get(file.path),own = rowsIn(file),letters = (file.patch ?? file.after ?? '').length;
      const isFree = revealed.has(file.path) || needs(file.path);
      const held = !isFree && (own > MOST_ROWS || letters > MOST_LETTERS || rows + own > MOST_ROWS_TOGETHER);
      if (!held) rows += own;
      if (old?.file === file && old.held === held) {
        next.set(file.path,old);
        continue;
      }
      const {patch,before,after,...facts} = file;
      // Without its text nothing counts the lines or colors them.
      const edit = held ? toEdit({...facts,held,added:file.added ?? linesIn(after)}) : toEdit(file);
      next.set(file.path,{file,edit,held});
    }
    files = next;
    return [...files.values()].map(({edit}) => edit);
  }
  async function read() {
    const here = disk.place(),isNew = here !== place;
    let found,problem;
    try {
      found = await disk.changes(isNew ? [] : [...files.values()].map(({file}) => file.stamp));
    } catch (error) {
      // The view keeps what it has. The next look tries again.
      if (!isNew && told === '') return;
      problem = error.message;
    }
    if (here !== disk.place() || !isNew && !mayShow()) return;
    if (isNew) {
      files = new Map();
      revealed.clear();
    }
    place = problem ? undefined : here;
    if (!problem && !found.isRepository) problem = 'This folder is not in a Git repository, so its changes are not known.';
    const list = (found?.files ?? []).map(file => {
      const old = files.get(file.path)?.file;
      return old?.stamp === file.stamp ? old : file;
    });
    const isSame = !isNew && found?.worktree === worktree && problem === undefined && told === '' && list.length === files.size && list.every(file => files.get(file.path)?.file === file);
    if (isSame || problem && problem === told) return;
    told = problem ?? '';
    worktree = found?.worktree;
    show(draw(list),problem,worktree);
  }
  function look() {
    if (!isShown() || document.hidden) return Promise.resolve();
    const start = performance.now();
    return looking ??= read().finally(() => {
      looking = undefined;
      nextLook = performance.now() + (performance.now() - start) * REST;
    });
  }
  setInterval(() => {if (performance.now() >= nextLook) look()},LOOK_MS);

  return {
    look,
    /** The user wants the lines of a long diff. */
    reveal(path) {
      revealed.add(path);
      show(draw([...files.values()].map(({file}) => file)),undefined,worktree);
    }
  };
};
module.exports.toEdit = toEdit;
