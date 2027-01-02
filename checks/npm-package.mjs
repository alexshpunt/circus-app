// The package from npm on a computer that has nothing of Circus: npx starts it, it installs the real Circus Core, and a shortcut opens it.
// It changes the computer, so it runs only in a container or in CI: CLEAN_COMPUTER=1 node checks/npm-package.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

if (!process.env.CLEAN_COMPUTER) throw new Error('This check installs Circus Core and a shortcut. Set CLEAN_COMPUTER=1 on a computer without Circus.');
const IS_WINDOWS = process.platform === 'win32',LIMIT_MS = 60000;
const ROOT = fileURLToPath(new URL('../',import.meta.url)),folder = mkdtempSync(join(tmpdir(),'circus-npm-'));

/** Returns what the program tells. */
function run(program, ...words) {
  // The commands of npm are scripts on Windows, and only a shell starts them.
  const isScript = IS_WINDOWS && program !== process.execPath && program !== 'powershell';
  return execFileSync(program,words,{cwd:folder,encoding:'utf8',shell:isScript,stdio:['ignore','pipe','inherit'],env:{...process.env,BROWSER:process.execPath}});
}
const powershell = script => run('powershell','-NoProfile','-Command',script).trim();
async function until(what, check) {
  for (const end = Date.now() + LIMIT_MS;Date.now() < end;await pause(200)) {
    const found = await check();
    if (found) return found;
  }
  assert.fail(what + ' did not happen in time');
}

/** Returns what npm tells about the archive of the package. */
function pack(version) {
  run(process.execPath,join(ROOT,'tools/npm-package.mjs'),join(folder,version),version);
  return JSON.parse(run('npm','pack','./' + version,'--json'))[0];
}
const {filename,files} = pack('0.0.9');
const {scripts,dependencies} = JSON.parse(readFileSync(join(folder,'0.0.9','package.json'),'utf8'));
assert.deepEqual([scripts,dependencies],[undefined,undefined]);
for (const {path} of files) assert.match(path,/^(src\/.+\.(mjs|js|css|json|svg|ico|png)|page\.html|package\.json|README\.md|LICENSE|THIRD-PARTY-NOTICES\.md)$/);
console.log(`The package has ${files.length} files and nothing that runs at the install`);

const start = (archive, ...words) => run('npx','--yes','--package','./' + archive,'circus-app',...words),circus = (...words) => start(filename,...words);
assert.equal(circus('--version').trim(),'0.0.9');
const [,address,key] = circus('--background','--no-open').match(/(http:\S+)#key=(\S+)/),headers = {authorization:'Bearer ' + key};
assert.match(await (await fetch(address)).text(),/circusLive=true/);
console.log('npx installed Circus Core and started the server');

/** Resolves with the messages of the server to a page, up to the one that the check wants. */
async function messagesUntil(isLast) {
  const found = [],end = AbortSignal.timeout(LIMIT_MS),answer = await fetch(address + 'live/lines',{headers,signal:end});
  let rest = '';
  try {
    for await (const part of answer.body.pipeThrough(new TextDecoderStream())) {
      const lines = (rest + part).split('\n');
      rest = lines.pop();
      for (const line of lines.filter(line => line.startsWith('data: '))) {
        found.push(JSON.parse(line.slice('data: '.length)));
        if (isLast(found.at(-1))) return found;
      }
    }
  } catch (error) {
    throw new Error('Only these messages came: ' + JSON.stringify(found).slice(0,2000),{cause:error});
  }
}
await messagesUntil(({op}) => op === 'ready');
console.log('The page gets the agents from Circus Core');

const newer = pack('0.0.10').filename,
  // The first try can take the connection of a server that is gone.
  running = () => until('The answer of the server',() => fetch(address + 'tickets',{method:'POST',headers}).then(answer => answer.json()).then(({version}) => version,() => {}));
start(newer,'--background','--no-open');
assert.equal(await running(),'0.0.10');
circus('--background','--no-open');
assert.equal(await running(),'0.0.10','An older package must not replace a newer one');
console.log('A newer package takes the place of the one that runs, with the same address and key');

const isRunning = () => fetch(address + 'tickets',{method:'POST',headers}).then(({ok}) => ok,() => false);
assert.match(circus('stop'),/stopped/);
assert.equal(await isRunning(),false);
circus('shortcut');
if (IS_WINDOWS) {
  const link = join(powershell("[Environment]::GetFolderPath('Programs')"),'Circus in the browser.lnk');
  assert.ok(existsSync(link));
  powershell(`Invoke-Item '${link}'`);
  await until('The start by the shortcut',isRunning);
  const windows = () => powershell("(Get-CimInstance Win32_Process -Filter \"Name='msedge.exe' or Name='chrome.exe'\").CommandLine -match '--app=http://localhost' | Measure-Object | % Count");
  await until('The window of the shortcut',() => Number(windows()) > 0);
  circus('shortcut','--remove');
  assert.ok(!existsSync(link));
} else {
  const menu = join(homedir(),'.local/share/applications/circus-app.desktop'),command = readFileSync(menu,'utf8').match(/^Exec=(.+)$/m)[1];
  run('sh','-c',command.replace('"--window"','"--no-open"'));
  assert.ok(await isRunning());
  circus('shortcut','--remove');
  assert.ok(!existsSync(menu));
}
console.log('The shortcut starts Circus, and its removal takes it away');
circus('stop');
