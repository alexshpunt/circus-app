// Installs a release on this Windows as a user does, starts it, and lets it update from the release before.
// Usage: node checks/release-install.mjs <folder of release.sh> [<folder of the release before>]
// It writes into the profile of the user, so run it only on a computer that may lose its Circus.
import { execFile, execFileSync, spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { promisify } from 'node:util';

const START_MS = 90000,UPDATE_MS = 180000,INSTALL_MS = 300000;
const [folder,before] = process.argv.slice(2);
const app = join(process.env.LOCALAPPDATA,'Programs','Circus'),program = join(app,'Circus.exe');
const readJson = path => JSON.parse(readFileSync(path,'utf8'));
const installed = () => existsSync(join(app,'version.json')) ? readJson(join(app,'version.json')).version : null;

/** The page of the releases. latest names the newest one, and requests has what was downloaded. */
async function serve(folders) {
  const releases = new Map(folders.map(folder => [readJson(join(folder,'manifest.json')).version,folder]));
  const page = {latest:readJson(join(folders[0],'manifest.json')).version,requests:[]};
  const server = createServer((request,response) => {
    const [,version,name] = request.url.match(/^\/(?:latest\/download|download\/v([\d.]+))\/([\w.-]+)$/) ?? [];
    const release = releases.get(version ?? page.latest);
    if (!release || !existsSync(join(release,name))) return response.writeHead(404).end();
    page.requests.push(name);
    if (name !== 'manifest.json') return response.end(readFileSync(join(release,name)));
    // The real addresses begin with the page of GitHub.
    const manifest = readFileSync(join(release,name),'utf8').replace(/https:[^"]*\/download\//g,`${page.address}/download/`);
    response.setHeader('Content-Type','application/octet-stream').end(manifest);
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

const page = await serve(before ? [folder,before] : [folder]),newest = page.latest;
try {
  if (before) page.latest = readJson(join(before,'manifest.json')).version;
  await install(page);
  assert.equal(installed(),page.latest);
  // The .NET of this computer does not help.
  const env = {...process.env,DOTNET_ROOT:'C:\\no-dotnet'};
  assert.match(execFileSync(program,['--version'],{env,encoding:'utf8'}),new RegExp(`^${page.latest.replaceAll('.','\\.')}\\+`));

  page.requests.length = 0;
  page.latest = newest;
  spawn(program,['--updates',`${page.address}/latest/download/manifest.json`],{env,detached:true,stdio:'ignore'}).unref();
  await until('Circus asks for updates',START_MS,() => page.requests.includes('manifest.json'));
  if (before) {
    // The build before ends only after the new one showed its page.
    await until('the update is installed and runs alone',UPDATE_MS,async () => installed() === newest && (await running()).length === 1);
    assert.ok(!existsSync(`${app}.failed.json`),'the new build started');
    const runtime = readJson(join(folder,'manifest.json')).targets['windows-x86_64'].runtime,same = readJson(join(before,'manifest.json')).targets['windows-x86_64'].runtime.list === runtime.list;
    assert.equal(page.requests.some(name => name.includes('dotnet')),!same,'.NET is downloaded only when it changed');
    console.log(`Updated to ${newest}. Downloaded: ${page.requests.filter(name => name !== 'manifest.json').join(', ')}`);
    stop();
    await install(page,readJson(join(before,'manifest.json')).version);
    assert.notEqual(installed(),newest);
    assert.equal(readJson(`${app}.failed.json`).version,newest,'the release that the user left does not come back');
    console.log(`Went back to ${installed()}.`);
  } else await until('Circus runs',START_MS,async () => (await running()).length === 1);
  console.log('The release installs and starts.');
} finally {
  stop();
  page.close();
}
