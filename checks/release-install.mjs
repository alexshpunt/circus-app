// Installs a release on this Windows as a user does, without and with a Circus Core, starts it, and lets it update from
// the release before.
// Usage: node checks/release-install.mjs <folder of release.sh> [<folder of the release before>]
// It writes into the profile of the user, so run it only on a computer that may lose its Circus and its Circus Core.
import { execFile, execFileSync, spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { promisify } from 'node:util';

const START_MS = 90000,UPDATE_MS = 180000,INSTALL_MS = 300000;
const [folder,before] = process.argv.slice(2);
const app = join(process.env.LOCALAPPDATA,'Programs','Circus'),program = join(app,'Circus.exe');
const CORES = ['circus-core','herdr-core'].map(name => join(process.env.LOCALAPPDATA,'Programs',name,name + '.exe'));
/** Where a package of Circus Core waits for the start of Circus. */
const waiting = join(app,'wsl','core.zip');
const readJson = path => JSON.parse(readFileSync(path,'utf8'));
const targetOf = folder => readJson(join(folder,'manifest.json')).targets['windows-x86_64'];
const corePackage = folder => targetOf(folder).core?.url.split('/').at(-1);
const CORE_PACKAGE = corePackage(folder);
/** A core from before the name circus-core is at the second place until none of its terminals runs. */
const installedCore = () => {
  const core = CORES.find(path => existsSync(path));
  return core ? execFileSync(core,['--version'],{encoding:'utf8'}).trim().split(' ').at(-1) : null;
};
const installed = () => existsSync(join(app,'version.json')) ? readJson(join(app,'version.json')).version : null;

/**
 * The page of the releases. latest names the newest one, and requests has what was downloaded. missing is a file that
 * it does not have, and core is another version of Circus Core for the manifests.
 */
async function serve(folders) {
  const releases = new Map(folders.map(folder => [readJson(join(folder,'manifest.json')).version,folder]));
  const page = {latest:readJson(join(folders[0],'manifest.json')).version,requests:[]};
  const server = createServer((request,response) => {
    const [,version,name] = request.url.match(/^\/(?:latest\/download|download\/v([\d.]+))\/([\w.-]+)$/) ?? [];
    const release = releases.get(version ?? page.latest);
    if (!release || name === page.missing || !existsSync(join(release,name))) return response.writeHead(404).end();
    page.requests.push(name);
    if (name !== 'manifest.json') return response.end(readFileSync(join(release,name)));
    // The real addresses begin with the page of GitHub.
    const manifest = JSON.parse(readFileSync(join(release,name),'utf8').replace(/https:[^"]*\/download\//g,`${page.address}/download/`));
    const brought = manifest.targets['windows-x86_64'].core;
    if (brought && page.core) brought.version = page.core;
    response.setHeader('Content-Type','application/octet-stream').end(JSON.stringify(manifest));
  });
  await new Promise(done => server.listen(0,'127.0.0.1',done));
  page.address = `http://127.0.0.1:${server.address().port}`;
  page.close = () => { server.close(); server.closeAllConnections(); };
  return page;
}

const powershell = (command,env = {}) => promisify(execFile)('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-Command',command],
  {env:{...process.env,...env},timeout:INSTALL_MS});
async function install(page,version) {
  const env = {CIRCUS_RELEASES:page.address,...version && {CIRCUS_VERSION:version}};
  const {stdout} = await powershell(`irm ${page.address}/latest/download/install.ps1 | iex`,env);
  console.log(stdout.trim());
}
async function running() {
  const {stdout} = await powershell(`(Get-Process Circus -ErrorAction SilentlyContinue | Where-Object Path -eq '${program}').Id -join ' '`);
  return stdout.trim().split(' ').filter(Boolean).map(Number);
}
async function until(what,limit,check) {
  for (const end = Date.now() + limit; Date.now() < end; await pause(1000)) if (await check()) return;
  assert.fail(`It did not happen in time: ${what}`);
}
function stop() {
  try { execFileSync('taskkill',['/F','/T','/IM','Circus.exe'],{stdio:'ignore'}); } catch { /* None runs. */ }
}

// The .NET of this computer does not help.
const env = {...process.env,DOTNET_ROOT:'C:\\no-dotnet'};
function start(page) {
  page.requests = [];
  spawn(program,['--updates',`${page.address}/latest/download/manifest.json`],{env,detached:true,stdio:'ignore'}).unref();
}
const runs = async () => (await running()).length === 1;

/** A computer without Circus and Circus Core. */
async function checkNewInstallation(page) {
  for (const core of CORES) rmSync(core,{force:true});
  page.missing = CORE_PACKAGE;
  await assert.rejects(install(page),/Circus was not installed\. Circus Core could not be installed/);
  assert.deepEqual([installed(),installedCore()],[null,null],'nothing is installed without Circus Core');
  page.missing = null;
  await install(page);
  assert.equal(installed(),page.latest);
  assert.equal(installedCore(),targetOf(folder).core.version);
  assert.match(execFileSync(program,['--version'],{env,encoding:'utf8'}),new RegExp(`^${page.latest.replaceAll('.','\\.')}\\+`));
}

/** The installed core stays if it is not older than the one of the release. */
async function checkOtherCores(page) {
  const own = targetOf(folder).core.version;
  for (const [version,isTaken] of [['0.1.1-fork.1.1',false],[own,false],['99.0.0',true]]) {
    page.requests = [];
    page.core = version;
    await install(page);
    assert.equal(page.requests.includes(CORE_PACKAGE),isTaken,`a release with Circus Core ${version} over ${own}`);
    assert.equal(existsSync(waiting),isTaken);
  }
  page.core = null;
  start(page);
  await until('Circus runs',START_MS,runs);
  await until('Circus installs the core that waits',UPDATE_MS,() => !existsSync(waiting));
  assert.equal(installedCore(),own);
  stop();
}

/** isOlder: the installed Circus Core is older than the one of the new release. */
async function checkUpdate(page, isOlder) {
  const newest = page.latest,old = targetOf(before),now = targetOf(folder);
  page.latest = readJson(join(before,'manifest.json')).version;
  await install(page);
  assert.equal(installed(),page.latest);
  page.latest = newest;
  if (isOlder) page.core = '99.0.0';
  start(page);
  await until('the update is ready',UPDATE_MS,() => existsSync(`${app}.new.json`));
  const {requests} = page;
  // An open Circus waits for the button Update. The next start installs without it.
  stop();
  start(page);
  // The build before ends only after the new one showed its page.
  await until('the update is installed and runs alone',UPDATE_MS,async () => installed() === newest && await runs());
  page.core = null;
  assert.ok(!existsSync(`${app}.failed.json`),'the new build started');
  assert.equal(requests.some(name => name.includes('dotnet')),old.runtime.list !== now.runtime.list,'.NET is downloaded only when it changed');
  // A release from before the core was in it does not look for it.
  assert.equal(requests.includes(CORE_PACKAGE),isOlder && !!old.core,'Circus Core is downloaded only when the installed one is older');
  await until('Circus installs the core that came',UPDATE_MS,() => !existsSync(waiting));
  console.log(`Updated to ${newest}. Downloaded: ${requests.filter(name => name !== 'manifest.json').join(', ')}`);
  stop();
}

const page = await serve(before ? [folder,before] : [folder]),newest = page.latest;
try {
  await checkNewInstallation(page);
  await checkOtherCores(page);
  if (before) {
    await checkUpdate(page,false);
    await checkUpdate(page,true);
    await install(page,readJson(join(before,'manifest.json')).version);
    assert.notEqual(installed(),newest);
    assert.equal(readJson(`${app}.failed.json`).version,newest,'the release that the user left does not come back');
    console.log(`Went back to ${installed()}.`);
  }
  console.log('The release installs and starts.');
} finally {
  stop();
  page.close();
}
