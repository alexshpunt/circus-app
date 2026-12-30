// Finds the extensions of Circus among the packages of Pi and reads their files for the page.
import { readFileSync, realpathSync } from 'node:fs';
import { readdir, readFile, realpath, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { isAbsolute, join, posix, sep } from 'node:path';
import names from '../links/names.js';
import { fileURLToPath } from 'node:url';

const PI = join(homedir(),'.pi/agent'),BUILT_IN = fileURLToPath(new URL('../built-in/',import.meta.url));
const NAME = /^[a-z0-9][a-z0-9-]*$/;
/** The script and the ones that it imports. */
const READABLE = /\.m?js$/;

const isList = value => Array.isArray(value) && value.every(item => typeof item === 'string');

/** Returns the folder of a package from the settings of Pi. */
function folderOf(source, pi) {
  if (source.startsWith('npm:')) return join(pi,'npm/node_modules',source.slice(4).replace(/(?<=.)@.*$/,''));
  const repository = source.match(/^(?:git:|https:\/\/)(?:https:\/\/)?([^@]+?)(?:\.git)?(?:@.*)?$/);
  if (repository) return join(pi,'git',repository[1]);
  const path = names.withHome(source,homedir());
  return isAbsolute(path) ? path : join(pi,path);
}
function readManifest(folder) {
  try {
    const {circus} = JSON.parse(readFileSync(join(folder,'package.json'),'utf8'));
    return NAME.test(circus?.name) ? circus : undefined;
  } catch {
    // Pi tells about a package that is not there.
  }
}

/** Returns [{name, servers, packages, folder}]: the built-in extensions with programs. The page has their scripts, and the app has the files of only these. */
export function findBuiltIn() {
  return JSON.parse(readFileSync(join(BUILT_IN,'index.json'),'utf8')).flatMap(entry => {
    const folder = join(BUILT_IN,entry),{name,servers,packages} = readManifest(folder) ?? {};
    return servers ? [{name,servers,packages,folder:realpathSync(folder)}] : [];
  });
}

/** Returns [{name, title, scripts, window, servers, packages, problem, folder}]: the packages with a half for the window. The first one with a name wins. */
export function findExtensions(pi = PI) {
  let packages;
  try { packages = JSON.parse(readFileSync(join(pi,'settings.json'),'utf8')).packages ?? []; } catch { return []; }
  const found = new Map();
  for (const entry of packages) {
    const source = entry.source ?? entry,folder = folderOf(source,pi),manifest = readManifest(folder);
    if (!manifest || found.has(manifest.name)) continue;
    const {name,title = name,extensions:scripts = [],window,servers = {},packages} = manifest;
    found.set(name,{name,title,scripts,window,servers,packages,problem:problemOf(manifest),folder:realpathSync(folder)});
  }
  return [...found.values()];
}

/** What is wrong with the part circus of a package.json, for the user. */
function problemOf({extensions = [],entries = [],instructions = [],window = '',servers = {}}) {
  if (!isList(extensions)) return '"circus.extensions" in its package.json must be a list of paths.';
  if (!isList(entries)) return '"circus.entries" in its package.json must be a list of names.';
  if (!isList(instructions)) return '"circus.instructions" in its package.json must be a list of lines.';
  if (typeof window !== 'string') return '"circus.window" in its package.json must be a path.';
  if (Object(servers) !== servers || !isList(Object.values(servers))) return '"circus.servers" in its package.json must have a path for each name.';
}

/** The time of the last change of a file that the page can load. */
async function lastChange(folder) {
  const entries = await readdir(folder,{withFileTypes:true});
  const times = await Promise.all(entries.map(async entry => {
    const path = join(folder,entry.name);
    if (entry.isDirectory()) return entry.name.startsWith('.') || entry.name === 'node_modules' ? 0 : lastChange(path);
    return READABLE.test(entry.name) ? (await stat(path)).mtimeMs : 0;
  }));
  return Math.max(0,...times);
}

/**
 * Returns [{name, title, scripts, window}] for the page, where each script is an address. window: the script of the half
 * for the window, or nothing. The version is in the path, so
 * that an update also loads the files that the script imports. One that cannot run has {name, title, problem}, so
 * that it does not stop the others.
 */
export function describeExtensions(extensions) {
  return Promise.all(extensions.map(async ({name,title,scripts,window,problem,folder}) => {
    if (problem) return {name,title,problem};
    try {
      const version = Math.round(await lastChange(folder)).toString(36);
      const addressOf = script => ['/extensions',name,version,posix.relative('/',posix.join('/',script))].join('/');
      return {name,title,scripts:scripts.map(addressOf),...(window && {window:addressOf(window)})};
    } catch (error) {
      // The folder of a package is gone for a moment during its update.
      return {name,title,problem:error.message};
    }
  }));
}

/** Returns {script, folder, packages} of a server that an extension has under this name. packages: the names of those that the extension needs. */
export async function findServer(extensions, name, server) {
  const {folder,servers = {},packages = {}} = extensions.find(extension => extension.name === name) ?? {};
  if (!folder || !Object.hasOwn(servers,server)) throw new Error(`The extension "${name}" has no server "${server}".`);
  const script = await realpath(join(folder,servers[server]));
  if (!script.startsWith(folder + sep)) throw new Error(`The server "${server}" is outside its package.`);
  return {script,folder,packages:Object.keys(packages)};
}

/** Returns the text at an address from describeExtensions, or undefined. */
export async function readExtension(extensions, address) {
  try {
    const [,root,name,,...path] = decodeURIComponent(address).split('/');
    const {folder} = extensions.find(extension => extension.name === name) ?? {};
    if (root !== 'extensions' || !folder || !READABLE.test(address)) return;
    // A link must not lead out of the package.
    const file = await realpath(join(folder,...path));
    return file.startsWith(folder + sep) ? await readFile(file,'utf8') : undefined;
  } catch {
    // A wrong address or no such file. The page tells which extension asked for it.
  }
}
