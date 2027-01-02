// The programs for a check with real agents: Circus Core in the version that the app asks for, and Pi. They stay in a cache,
// so only the first run on a machine downloads them.
const {execFile} = require('node:child_process');
const {existsSync} = require('node:fs');
const {mkdir,mkdtemp,rename,rm} = require('node:fs/promises');
const {homedir} = require('node:os');
const path = require('node:path');
const {promisify} = require('node:util');

const PI = '1.12.0';
/** A release from before the version that the app asks for, for core-update.cjs. */
const OLDER_CORE = '0.1.23-fork.823.2487';
const CACHE = process.env.CHECKS_TOOLS ?? path.join(homedir(),'.cache/circus-checks');
const RELEASES = 'https://github.com/alexshpunt/circus-core/releases/download';
/** A download can hang for a long time. */
const LIMIT_MS = 120000,TRIES = 3;

const run = promisify(execFile);

async function download(program, args) {
  for (let left = TRIES;;) {
    try {
      return await run(program,args,{timeout:LIMIT_MS});
    } catch (error) {
      if (!--left) throw error;
    }
  }
}

/** Returns the folder with this name in the cache. fill(folder) makes it once. */
async function kept(name, fill) {
  const folder = path.join(CACHE,name);
  if (existsSync(folder)) return folder;
  await mkdir(CACHE,{recursive:true});
  const next = await mkdtemp(path.join(CACHE,'next-'));
  try {
    await fill(next);
    // Another run can be faster.
    await rename(next,folder).catch(error => {if (!existsSync(folder)) throw error});
  } finally {
    await rm(next,{recursive:true,force:true});
  }
  return folder;
}

/** Returns the paths of the programs {hc, pi}. version: that of Circus Core. */
async function getTools(version) {
  version ??= (await import('../../src/real/core.mjs')).VERSION;
  const core = await kept('core-' + version,async folder => {
    const [,build] = version.split('-fork.'),archive = path.join(folder,'core.tar.gz');
    const release = `${RELEASES}/fork-${build.replace('.','-')}`;
    // A release from before the name circus-core has only the former archive.
    const name = await run('curl',['-fsIL','-o','/dev/null',`${release}/circus-core-linux-x86_64.tar.gz`]).then(() => 'circus-core',() => 'herdr-core');
    await download('curl',['-fsSL','-o',archive,`${release}/${name}-linux-x86_64.tar.gz`]);
    await run('tar',['-xzf',archive,'-C',folder]);
    await rm(archive);
  });
  const pi = await kept('pi-' + PI,folder =>
    download('npm',['install','--prefix',folder,'--no-audit','--no-fund','@earendil-works/pi-coding-agent@' + PI]));
  const program = ['circus-core','herdr-core'].map(name => path.join(core,name)).find(file => existsSync(file));
  return {hc:program,pi:path.join(pi,'node_modules/.bin/pi')};
}

module.exports = {getTools,kept,download,OLDER_CORE};
