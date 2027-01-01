// Looks for what must not leave the computer of a build in the files of a release: secrets, names of accounts in paths
// and source maps. It also checks that the notices name each library in it, and that it has the Circus Core that the app asks for.
// Usage: node checks/release-content.mjs <folder of release.sh>
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const SECRETS = /gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{30,}|\bsk-(?:ant-|proj-)?[\w-]{32,}|AKIA[0-9A-Z]{16}|xox[bp]-[\w-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----\s*[A-Za-z0-9+/=]{40}/g;
const HOMES = /(?:\/home\/|\/Users\/|[A-Za-z]:[\\/]+Users[\\/]+)([A-Za-z][\w.-]*)|\/root\/[\w.-]+/g;
/** The names of examples in texts, and the folders that Windows itself has. */
const EXAMPLES = new Set(['ada','mira','me','you','user','name','username','public','default']);
/** Our own program. The notices name the rest. */
const OWN = new Set(['Circus.dll','Circus.exe']);

/** What is wrong in one file. foreign: another project built it, so its paths are not from our builds. Programs of Windows have texts with two bytes for each letter. */
export function findPrivate(bytes, foreign = false) {
  const found = new Set(),text = bytes.toString('latin1');
  for (const part of [text,text.replace(/([\x20-\x7e])\0/g,'$1')]) {
    for (const [secret] of part.matchAll(SECRETS)) found.add(`a secret that begins with ${secret.slice(0,6)}`);
    if (!foreign) for (const [path,name] of part.matchAll(HOMES)) if (!name || !EXAMPLES.has(name.toLowerCase())) found.add(`the path ${path}`);
  }
  return [...found];
}

async function checkCore(folder, source) {
  const {core} = JSON.parse(readFileSync(join(folder,'manifest.json'),'utf8')).targets['windows-x86_64'];
  const {VERSION} = await import(pathToFileURL(join(source,'src/real/core.mjs')));
  const hash = createHash('sha256').update(readFileSync(join(folder,basename(core.url)))).digest('hex');
  return [...core.version === VERSION ? [] : [`The manifest has Circus Core ${core.version}, and the app asks for ${VERSION}.`],
    ...hash === core.sha256 ? [] : ['The package of Circus Core has another checksum than the manifest.']];
}

async function checkRelease(folder) {
  const work = mkdtempSync(join(tmpdir(),'circus-content-')),problems = [];
  try {
    const archives = readdirSync(folder).filter(name => name.endsWith('.tar.gz'));
    if (archives.length !== 2) problems.push(`There are ${archives.length} packages instead of 2.`);
    for (const name of archives) execFileSync('tar',['-xzf',join(folder,name),'-C',work]);
    const files = readdirSync(work,{recursive:true,withFileTypes:true}).filter(file => file.isFile());
    const runtime = JSON.parse(readFileSync(join(work,'runtime.json'),'utf8')).files,notices = readFileSync(join(work,'THIRD-PARTY-NOTICES.md'),'utf8');
    for (const {name,parentPath} of files) {
      const path = join(parentPath,name);
      // Microsoft built .NET. Its programs name folders of its own build machines.
      if (runtime[name]) continue;
      if (name.endsWith('.map')) problems.push(`${name}: a source map`);
      const foreign = /\.(dll|exe)$/.test(name) && !OWN.has(name);
      for (const problem of findPrivate(readFileSync(path),foreign)) problems.push(`${path.slice(work.length + 1)}: ${problem}`);
      if (foreign && !notices.includes(name.replace(/\.(dll|exe)$/,''))) problems.push(`${name}: the notices do not name it`);
    }
    if (!notices.includes('.NET Runtime')) problems.push('The notices do not name .NET.');
    problems.push(...await checkCore(folder,join(work,'wsl')));
    console.log(`Checked ${files.length} files.`);
  } finally { rmSync(work,{recursive:true}); }
  return problems;
}

if (import.meta.main) {
  const problems = await checkRelease(process.argv[2]);
  for (const problem of problems) console.error(problem);
  process.exitCode = problems.length ? 1 : 0;
}
