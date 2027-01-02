// The uncommitted changes of a folder. Git tells them on the machine of the folder, and everything here only reads:
// Git may not even write new times of files into its index, which `git diff` does by itself.
import { createHash } from 'node:crypto';
import { plain, shown, withHome } from './names.mjs';

const NO_GIT = 'Circus shows changes with Git, and the computer of this folder has no Git. Install it from git-scm.com, and the changes appear here.';
const GIT = ['git','--no-optional-locks','-c','core.quotePath=false','-c','core.fsmonitor=false','-c','diff.autoRefreshIndex=false'];
const DIFF = ['diff','--relative','--find-renames','--no-ext-diff','--no-textconv','--no-color','--submodule=short','--src-prefix=a/','--dst-prefix=b/','--raw','--no-abbrev','--numstat','--patch','-z'];
/** Around a change the page can unfold the whole file. A longer one has only the lines next to its changes. */
const WHOLE_LINES = 2000,ALL = 1_000_000,NEAR = 3;
/** In the home of the user, in the form of a Git configuration: the worktree that a chat made for its work. */
const WORKTREES = '.circus/worktrees';
/** Nobody reads a longer diff, and the page would wait for it. */
const MOST_LINES = 20_000,MOST_BYTES = 1024 * 1024;
/** A folder with more new files has something that Git should ignore. */
const MOST_NEW = 500;
/** As Git does it: a text has no zero byte at its start. */
const BINARY_START = 8000;
/** The part of a renamed file that has to be the same, also as in Git. */
const SIMILAR = .5,MOST_PAIRS = 2500;

const stampOf = (...facts) => createHash('sha1').update(JSON.stringify(facts)).digest('base64');
const countLines = text => text.split('\n').length;
const isLong = text => text.length > MOST_BYTES || countLines(text) > MOST_LINES;

const ESCAPES = {'\x07':'a','\b':'b','\t':'t','\n':'n','\v':'v','\f':'f','\r':'r','"':'"','\\':'\\'};
/** A name as Git writes it into a patch. */
const quoted = name => {
  const safe = name.replace(/[\x00-\x1f\x7f"\\]/g,sign => '\\' + (ESCAPES[sign] ?? sign.charCodeAt(0).toString(8).padStart(3,'0')));
  return safe === name ? name : `"${safe}"`;
};
const headOf = path => `diff --git ${quoted('a/' + path)} ${quoted('b/' + path)}\n`;

/** Reads what DIFF prints: the facts of all files, their numbers, and then the patch. isCut: the end is missing. */
export function readDiff(output,isCut) {
  const files = [],counts = new Map();
  let at = 0;
  const next = () => {
    const end = output.indexOf('\0',at),part = output.slice(at,end < 0 ? output.length : end);
    at = end < 0 ? output.length : end + 1;
    return part;
  };
  while (at < output.length) {
    const part = next();
    if (!part) break;
    if (part[0] === ':') {
      const [oldMode,mode,oldId,,status] = part.slice(1).split(' '),path = next();
      const isRename = status[0] === 'R';
      files.push({status:status[0],oldMode,mode,oldId,path:isRename ? next() : path,...(isRename && {from:path})});
      continue;
    }
    const [added,removed,path] = part.split('\t');
    // A renamed file has both names after its numbers.
    if (!path) next();
    counts.set(path || next(),{added,removed});
  }
  const patches = output.slice(at).split(/^(?=diff --git )/m).filter(text => text.startsWith('diff --git '));
  // Git names a file with a conflict twice, and only the second time with its changes.
  const known = files.filter(({status}) => status !== 'U');
  // Git also names a file that only has a new time, but it has no patch for it.
  const isTouched = ({status,oldMode,mode,path}) => status === 'M' && oldMode === mode && (patches.length ? !patches[0].startsWith(headOf(path)) : !isCut);
  return known.flatMap(file => {
    if (isTouched(file)) return [];
    const {status,oldMode,mode,oldId,path,from} = file;
    // A file that became a link is one that went and one that came.
    const patch = patches.splice(0,status === 'T' ? 2 : 1).join('');
    const {added = '0',removed = '0'} = counts.get(path) ?? {};
    return {path,from,oldId,patch,...(status === 'D' && {deleted:true}),...(status === 'A' && {created:true}),
      ...(added === '-' ? {binary:true} : {added:Number(added),removed:Number(removed)}),
      ...(status === 'M' && oldMode !== mode && {mode:true})};
  });
}

const idOf = (bytes,like) => createHash(like.length > 40 ? 'sha256' : 'sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
/** The old text of a deleted file. Its patch has all of it. */
const oldText = patch => patch.split('\n').slice(patch.slice(0,patch.indexOf('\n@@ ') + 1).split('\n').length)
  .filter(line => line[0] === '-').map(line => line.slice(1) + '\n').join('');

/** How much of the longer text is also in the other one, from 0 to 1. */
function likeness(a,b) {
  const left = new Map();
  for (const line of a.split('\n')) left.set(line,(left.get(line) ?? 0) + 1);
  let same = 0;
  for (const line of b.split('\n')) {
    const count = left.get(line);
    if (!count) continue;
    left.set(line,count - 1);
    same += line.length + 1;
  }
  return same / Math.max(a.length,b.length,1);
}
/** Git knows a renamed file only after "git add". The user often has not done this yet. */
export function findRenames(deleted, created) {
  const pairs = new Map(),taken = new Set();
  const pair = (file,old) => {
    pairs.set(file,old);
    taken.add(old);
  };
  for (const file of created) {
    const old = file.bytes?.length && deleted.find(entry => !taken.has(entry) && idOf(file.bytes,entry.oldId) === entry.oldId);
    if (old) pair(file,old);
  }
  const texts = deleted.filter(entry => !taken.has(entry) && !entry.binary && entry.patch).map(entry => [entry,oldText(entry.patch)]);
  const rest = created.filter(file => !pairs.has(file) && file.after);
  if (texts.length * rest.length > MOST_PAIRS) return pairs;
  for (const file of rest) {
    const [best,share] = texts.filter(([entry]) => !taken.has(entry)).map(([entry,text]) => [entry,likeness(text,file.after)])
      .reduce((a,b) => b[1] > a[1] ? b : a,[null,0]);
    if (best && share >= SIMILAR) pair(file,best);
  }
  return pairs;
}

/**
 * run(folder, argv): runs a program there and resolves with {code, stdout, stderr, cut}. look({path, folder}), read({path, folder,
 * from}): see files.mjs. home(): the home of the user there.
 */
export function createChanges({run,look,read,home}) {
  async function git(folder,...words) {
    try {
      return await run(folder,[...GIT,...words]);
    } catch (error) {
      // The system says the same about a folder that is gone.
      const isThere = await run(home(),['git','--version']).catch(() => null);
      throw isThere ? error : new Error(NO_GIT);
    }
  }
  async function told(folder,...words) {
    const {code,stdout,stderr,cut} = await git(folder,...words);
    if (code) throw new Error(stderr.trim().split('\n')[0] || `Git ended with ${code}`);
    // A part of the last file would look like all of it.
    return {cut,text:cut ? stdout.slice(0,Math.max(stdout.lastIndexOf('\ndiff --git ') + 1,stdout.lastIndexOf('\0') + 1)) : stdout};
  }
  /** The last commit, or an empty one before the first. Nothing outside of a repository. */
  async function baseOf(folder) {
    const {code,stdout,stderr} = await git(folder,'rev-parse','--verify','--quiet','HEAD');
    if (!code) return stdout.trim();
    if (/not a git repository/i.test(stderr)) return null;
    if (stderr.trim()) throw new Error(stderr.trim().split('\n')[0]);
    return (await told(folder,'hash-object','-t','tree','--stdin')).text.trim();
  }
  /** The worktree of a chat and its last commit: {folder, base}. Nothing if the chat has none or if it is gone. */
  async function worktreeOf(session) {
    try {
      const {code,stdout} = await git(home(),'config','--file',WORKTREES,'--get',`chat.${session}.folder`);
      const folder = code === 0 && shown(stdout.trim()),base = folder && await baseOf(folder);
      return base ? {folder,base} : undefined;
    } catch {
      // The folder of the chat tells what is wrong.
    }
  }
  async function readKnown(folder,base) {
    const diff = async around => {
      const {text,cut} = await told(folder,...DIFF,'-U' + around,base,'--');
      return readDiff(text,cut);
    };
    const files = await diff(ALL);
    // Of a very long output only the start comes, so the last files can miss their patch.
    const isWhole = file => file.patch && countLines(file.patch) <= WHOLE_LINES;
    if (files.every(isWhole)) return files;
    const near = new Map((await diff(NEAR)).map(file => [file.path,file]));
    return files.map(file => isWhole(file) || !near.has(file.path) ? file : near.get(file.path));
  }
  function send({oldId,created,patch,...file}) {
    const large = !file.binary && (!patch || isLong(patch));
    const facts = {...file,...(created && {created}),...(large ? {large} : !file.binary && {patch})};
    return {...facts,stamp:stampOf(facts,file.binary && patch)};
  }

  async function readNew(folder,path,known,needsText) {
    const facts = await look({path,folder});
    // It can be gone since Git told it.
    if (facts?.kind !== 'file') return null;
    const {size,modified} = facts,stamp = stampOf(path,size,modified),file = {path,created:true,stamp};
    if (size > MOST_BYTES) return {...file,size,large:true};
    if (known.has(stamp) && !needsText) return {path,stamp};
    const part = await read({path,folder,from:0});
    if (!part) return null;
    const bytes = Buffer.from(part.data,'base64');
    if (bytes.subarray(0,BINARY_START).includes(0)) return {...file,size,bytes,binary:true};
    const after = bytes.toString();
    return isLong(after) ? {...file,size,bytes,large:true,added:countLines(after) - after.endsWith('\n')} : {...file,bytes,before:'',after};
  }
  function rename({bytes,created,before,...file}, old) {
    const facts = {...file,from:old.path,...(!file.binary && !file.large && {before:oldText(old.patch)})};
    return {...facts,stamp:stampOf(file.stamp,old.path,old.oldId)};
  }

  /**
   * known: the stamps of the files that the page has. Of these it gets only the path and the stamp. Resolves with {files}, or with
   * {isRepository: false}. session: that of the chat. If it works in a worktree of its own, the changes are those, and the answer names
   * it as {worktree}.
   */
  return async function changes({folder:named,session,known:stamps = []}) {
    const own = session && await worktreeOf(session),folder = own?.folder ?? shown(withHome(named,home())),known = new Set(stamps);
    const base = own?.base ?? await baseOf(folder);
    if (!base) return {isRepository:false};
    const [tracked,listed] = await Promise.all([readKnown(folder,base),told(folder,'ls-files','--others','--exclude-standard','-z')]);
    // A folder with a repository of its own ends with a slash. Its files belong to that one.
    const names = listed.text.split('\0').filter(name => name && !name.endsWith('/'));
    const deleted = tracked.filter(file => file.deleted);
    const fresh = (await Promise.all(names.slice(0,MOST_NEW).map(path => readNew(folder,path,known,deleted.length > 0)))).filter(Boolean);
    const pairs = findRenames(deleted,fresh),moved = new Set(pairs.values());
    const files = [
      ...tracked.filter(file => !moved.has(file)).map(send),
      ...fresh.map(file => {
        if (pairs.has(file)) return rename(file,pairs.get(file));
        const {bytes,...facts} = file;
        return facts;
      }),
      ...names.slice(MOST_NEW).map(path => ({path,created:true,unread:MOST_NEW,stamp:stampOf(path,'unread')}))
    ];
    return {isRepository:true,...(own && {worktree:plain(folder)}),files:files.map(file => known.has(file.stamp) ? {path:file.path,stamp:file.stamp} : file)};
  };
}
