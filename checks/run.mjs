// Rebuild the page, then run the live check and any named checks.
//   node checks/run.mjs                         build and live preview
//   node checks/run.mjs chat-settings projects  the same, then these checks
//   node checks/run.mjs all --jobs 8            every check, eight at a time
// It reads .local/checks.env, see "Checks" in docs/development.md for its variables.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {existsSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';

const root = fileURLToPath(new URL('../',import.meta.url));
const settings = root+'.local/checks.env';
if (existsSync(settings)) process.loadEnvFile(settings);
// It stops here on a machine that is not marked for the checks.
await import('./lib/machine.cjs');
const available = readdirSync(root+'checks').filter(f => f.endsWith('.cjs')).map(f => f.slice(0,-4));
const {values,positionals:asked} = parseArgs({allowPositionals:true,options:{jobs:{type:'string',default:'1'}}});
const jobs = Number(values.jobs);
if (!Number.isInteger(jobs) || jobs < 1) {
  console.error('--jobs takes a whole number from 1.');
  process.exit(2);
}
const unknown = asked.filter(name => name !== 'all' && !available.includes(name));
if (unknown.length) {
  console.error('Unknown check: '+unknown.join(', ')+'. Available: '+available.join(', ')+', all.');
  process.exit(2);
}

// The output of a check appears in one piece, so parallel checks do not mix.
async function run(name,file,...args) {
  const start = Date.now();
  const child = spawn(process.execPath,[file,...args],{cwd:root,stdio:['ignore','pipe','pipe']});
  const output = [];
  for (const stream of [child.stdout,child.stderr]) stream.on('data',chunk => output.push(chunk));
  const [status] = await once(child,'close');
  process.stdout.write(Buffer.concat(output));
  console.log(`${status === 0 ? 'ok  ' : 'FAIL'} ${name} ${((Date.now()-start)/1000).toFixed(1)}s`);
  if (status !== 0) process.exitCode = 1;
}

// The live check needs a preview. It gets one of this checkout on a free port: at the usual port, a preview of another
// checkout can answer.
async function startPreview() {
  const server = spawn(process.execPath,['src/preview.mjs','--demo'],{cwd:root,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit','ipc']});
  const [address] = await Promise.race([once(server.stdout,'data'),once(server,'exit').then(() => [])]);
  if (!address) throw new Error('The preview did not start.');
  return {server,address:String(address).trim()};
}

await run('build','src/build.mjs');
const {server,address} = await startPreview();
const queue = [...new Set(['live',...(asked.includes('all') ? available : asked)])];
await Promise.all(Array.from({length:jobs},async () => {
  while (queue.length) {
    const name = queue.shift();
    await run(name,`checks/${name}.cjs`,...(name === 'live' ? [address] : []));
  }
}));
server.kill();
