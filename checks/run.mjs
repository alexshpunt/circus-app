// Rebuild the page, then run the live check and any named checks.
//   node checks/run.mjs                         build and live preview
//   node checks/run.mjs chat-settings projects  the same, then these checks
//   node checks/run.mjs all --jobs 8            every check, eight at a time
//   node checks/run.mjs all --delay 150         every message of the host comes 150 ms later, which shows a check that does not wait
//   node checks/run.mjs embeds --slow 6          the page gets a sixth of a processor, as on a busy machine
//   node checks/run.mjs embeds --times 20        twenty times, which shows a check that fails only sometimes
//   node checks/run.mjs changed                 the checks that your change can break
//   node checks/run.mjs changed --since HEAD~2  the same for all changes after this commit
//   node checks/run.mjs changed --list          only their names, also on a machine without the checks
//   node checks/run.mjs --part 0/6              the first of six parts that take about the same time, for the machines of CI
// It reads .local/checks.env, see "Checks" in docs/development.md for its variables.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {existsSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {divide,readTimes} from './lib/parts.mjs';

const root = fileURLToPath(new URL('../',import.meta.url));
const settings = root+'.local/checks.env';
if (existsSync(settings)) process.loadEnvFile(settings);
const available = readdirSync(root+'checks').filter(f => f.endsWith('.cjs')).map(f => f.slice(0,-4));
const {values,positionals} = parseArgs({allowPositionals:true,options:{jobs:{type:'string',default:'1'},delay:{type:'string',default:'0'},slow:{type:'string',default:'1'},times:{type:'string',default:'1'},since:{type:'string'},part:{type:'string'},list:{type:'boolean'}}});
const jobs = Number(values.jobs);
if (!Number.isInteger(jobs) || jobs < 1) {
  console.error('--jobs takes a whole number from 1.');
  process.exit(2);
}
const delay = Number(values.delay);
if (!Number.isInteger(delay) || delay < 0) {
  console.error('--delay takes whole milliseconds.');
  process.exit(2);
}
// native.cjs reads it.
process.env.CHECKS_DELAY = delay;
const slow = Number(values.slow);
if (!(slow >= 1)) {
  console.error('--slow takes a number from 1, such as 6 for a sixth of the speed.');
  process.exit(2);
}
// browser.cjs reads it.
process.env.CHECKS_SLOW = slow;
const times = Number(values.times);
if (!Number.isInteger(times) || times < 1) {
  console.error('--times takes a whole number from 1.');
  process.exit(2);
}
const wantsChanged = positionals.includes('changed');
if (!wantsChanged && (values.list || values.since)) {
  console.error('--list and --since belong to changed.');
  process.exit(2);
}
const [,part,parts] = values.part?.match(/^(\d+)\/([1-9]\d*)$/)?.map(Number) ?? [];
if (values.part !== undefined && (positionals.length || !(part < parts))) {
  console.error('--part takes a part from 0 and the number of the parts, such as 0/6, and no names.');
  process.exit(2);
}
const asked = values.part ? divide(available,parts,readTimes())[part] : [...positionals.filter(name => name !== 'changed'),...(wantsChanged ? await findChanged() : [])];
const unknown = asked.filter(name => name !== 'all' && !available.includes(name));
if (unknown.length) {
  console.error('Unknown check: '+unknown.join(', ')+'. Available: '+available.join(', ')+', all, changed.');
  process.exit(2);
}
if (values.list || wantsChanged && !asked.length) {
  if (asked.length) console.log((asked.includes('all') ? available : [...new Set(asked)]).join(' '));
  process.exit();
}
// It stops here on a machine that is not marked for the checks.
await import('./lib/machine.cjs');

/** The checks that the change of this checkout can break. It tells the reasons on stderr, so --list gives only the names. */
async function findChanged() {
  const {readChanges,startOfWork} = await import('./lib/changes.mjs');
  const {selectChecks} = await import('./lib/selection.mjs');
  let changes;
  try {
    changes = readChanges(root,values.since ?? startOfWork(root));
  } catch (error) {
    console.error('Git cannot tell the changes here: '+(error.stderr || error.message).trim());
    if (!existsSync(root+'.git')) console.error('This copy has no history. Run "changed --list" in your checkout and give the names to this command.');
    process.exit(2);
  }
  const from = values.since ?? 'the start of this branch';
  if (!changes.length) {
    console.error(`No file changed since ${from}. Name another start with --since, such as --since HEAD~1.`);
    process.exit(2);
  }
  const {checks,reasons,unread} = await selectChecks(root,changes);
  const texts = {
    changed:'The check itself changed',loads:'The check loads the file',names:'The check shares names with the changed parts of the page',
    page:'The whole page',unknown:'NO CHECK KNOWS THESE FILES, so all checks run'
  };
  const short = names => names.length > 12 ? `${names.slice(0,12).join(', ')} and ${names.length - 12} more` : names.join(', ');
  console.error(`${changes.length} changed files since ${from}: ${checks.length} of ${available.length} checks.`);
  for (const {why,files,checks} of reasons) console.error(`- ${texts[why]}: ${short(files)}\n    ${short(checks)}`);
  if (unread.length) console.error('- No browser check uses: '+short(unread));
  return checks;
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
const chosen = new Set(asked.includes('all') ? available : asked);
const queue = [...new Set(['live',...chosen]),...Array(times - 1).fill([...chosen]).flat()];
await Promise.all(Array.from({length:jobs},async () => {
  while (queue.length) {
    const name = queue.shift();
    await run(name,`checks/${name}.cjs`,...(name === 'live' ? [address] : []));
  }
}));
server.kill();
