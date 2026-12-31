// Finds the works in the folders of a user. A project is a folder with this field in its package.json:
//   "creativeStudio": {"kind": "anim", "files": "animations"}
// kind: anim, motion, 3d, 2d or sound, which is also the folder of its viewer in viewers/. files: the folder with the scripts of the works.
import {execFile} from 'node:child_process';
import {readFile,readdir,stat} from 'node:fs/promises';
import {constants,homedir,setPriority} from 'node:os';
import {dirname,join,relative,resolve} from 'node:path';

const HOME = homedir();
export const real = path => resolve(path.replace(/^~(?=$|\/)/,HOME));
export const shown = path => path === HOME || path.startsWith(HOME + '/') ? '~' + path.slice(HOME.length) : path;

const baseName = path => path.split('/').at(-1);
const eachScript = scripts => scripts.map(path => ({name:baseName(path),scripts:[path]}));
/** The works in a list of scripts without ".js": {name, scripts}. name: what the viewer calls it. scripts: the main one first. */
const KINDS = {
  anim:eachScript,
  // The SVG viewer uses the path from animations/, not just the file name.
  motion:scripts => scripts.map(path => ({name:path,scripts:[path]})),
  sound:eachScript,
  // figure/head belongs to figure.
  '3d':scripts => scripts.filter(path => !scripts.some(other => path.startsWith(other + '/')))
    .map(path => ({name:path,scripts:[path,...scripts.filter(other => other.startsWith(path + '/'))]})),
  // A picture is a folder with scene.js.
  '2d':scripts => scripts.filter(path => path.endsWith('/scene')).map(path => {
    const folder = dirname(path);
    return {name:folder,scripts:[path,...scripts.filter(other => other !== path && other.startsWith(folder + '/'))]};
  })
};

/** The project that a folder belongs to: {folder, kind, files}, or nothing. */
export async function projectOf(folder) {
  for (let at = real(folder);;at = dirname(at)) {
    const project = await projectAt(at);
    if (project || at === dirname(at)) return project;
  }
}
async function projectAt(folder) {
  const text = await readFile(join(folder,'package.json'),'utf8').catch(() => undefined);
  const project = text && readField(text);
  return project && {folder,...project};
}
function readField(text) {
  let field;
  // A package.json can be half written.
  try { field = JSON.parse(text).creativeStudio; } catch { return; }
  if (Object.hasOwn(KINDS,field?.kind) && typeof field.files === 'string') return {kind:field.kind,files:field.files};
}

// Cargo marks its build output so. Without this rule the search takes several times as long on a machine with Rust.
const BUILD_OUTPUT = ['-name','target','-exec','test','-f','{}/CACHEDIR.TAG',';'];
const isPassedOver = name => name === 'node_modules' || name === 'target' || name.startsWith('.');
/** The folders of all projects in these folders, at any depth, without other file systems, libraries, build output and hidden folders. */
export async function projectsIn(folders) {
  const all = [...new Set(folders.map(real))];
  const isCovered = folder => all.some(outer => folder !== outer && isIn(folder,outer) && !relative(outer,folder).split('/').some(isPassedOver));
  // find takes a third of the time of Node for this.
  const text = await new Promise((done, fail) => {
    const program = execFile('find',[...all.filter(folder => !isCovered(folder)),'-mindepth','1','-xdev','(','-name','node_modules','-o','-name','.*','-o',...BUILD_OUTPUT,')','-prune',
      '-o','-type','f','-name','package.json','-print0'],{maxBuffer:Infinity},(error, text) => {
      // A number is the exit code: find could not read some folder.
      if (error && typeof error.code !== 'number') fail(error);
      else done(text);
    });
    if (program.pid) setPriority(program.pid,constants.priority.PRIORITY_LOW);
  });
  const found = await Promise.all(text.split('\0').filter(Boolean).map(path => projectAt(dirname(path))));
  return found.filter(Boolean).map(({folder}) => folder).sort();
}
const isIn = (folder, outer) => folder.startsWith(outer.replace(/\/*$/,'/'));

async function worksOf({folder,kind,files}) {
  const home = join(folder,files),all = await readdir(home,{recursive:true,withFileTypes:true}).catch(() => []);
  const scripts = all.filter(file => file.isFile() && file.name.endsWith('.js')).map(file => relative(home,join(file.parentPath,file.name)).slice(0,-3)).sort();
  return Promise.all(KINDS[kind](scripts).map(async work => {
    const own = work.scripts.map(script => join(home,script + '.js'));
    // A file can be gone since the list was read.
    const times = await Promise.all(own.map(path => stat(path).then(({mtimeMs}) => mtimeMs,() => 0)));
    // The folder of a picture is the picture itself.
    const parts = dirname(kind === '2d' ? work.name : work.scripts[0]).split('/').filter(part => part !== '.');
    return {tool:kind,name:work.name,path:shown(own[0]),files:own.map(shown),folder:shown(folder),
      folders:parts.map((_, at) => shown(join(home,...parts.slice(0,at + 1)))),changed:Math.max(...times)};
  }));
}

/**
 * What the folders have: {home, places: {folder: its path as below}, projects: {folder: the folder of its project}, files: [{tool, name, path, files, folder,
 * folders, changed}]}. All paths begin with ~ where they can. folders: those that a work lies in, the outer one first.
 * changed: when its last script changed, in ms. inside: what projectsIn() found in the folders.
 */
export async function readWorks(folders, inside) {
  const found = await Promise.all(folders.map(async folder => [folder,await projectOf(folder)]));
  const known = found.filter(([,project]) => project),all = [...known.map(([,project]) => project),...(await Promise.all(inside.map(projectAt))).filter(Boolean)];
  const projects = [...new Map(all.map(project => [project.folder,project])).values()];
  return {home:HOME,places:Object.fromEntries(folders.map(folder => [folder,shown(real(folder))])),
    projects:Object.fromEntries(known.map(([folder,project]) => [folder,shown(project.folder)])),
    files:(await Promise.all(projects.map(worksOf))).flat()};
}
