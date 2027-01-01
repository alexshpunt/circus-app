// The world of the keeper for its checks: a small repository with played checks, and the programs that the keeper calls.
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {chmodSync,cpSync,existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {delimiter,join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';

const ROOT = fileURLToPath(new URL('../../',import.meta.url));
export const OPEN = 't7',MANAGER = 't1';
// Each check of the played repository fails when its file in broken/ is there. The file can have the words of the error,
// or the results of an unstable check, such as "fail pass": the first try fails, and the others pass.
export const CHECK_RUNNER = `import {appendFileSync,existsSync,readFileSync} from 'node:fs';
function fails(name) {
  if (!existsSync('broken/' + name)) return false;
  const results = readFileSync('broken/' + name,'utf8').split(' ');
  if (!results.includes('pass')) return true;
  const tries = existsSync('../tries') ? readFileSync('../tries','utf8').length : 0;
  appendFileSync('../tries','x');
  return (results[tries] ?? 'pass') === 'fail';
}
let status = 0;
console.log('ok   build 0.1s');
for (const name of ['live',...process.argv.slice(2)]) {
  const isBroken = fails(name);
  if (isBroken) { console.log('Error: ' + (existsSync('broken/' + name) && readFileSync('broken/' + name,'utf8') || name + ' sees no button')); status = 1; }
  console.log((isBroken ? 'FAIL ' : 'ok   ') + name + ' 0.1s');
}
process.exitCode = status;`;

/** The repository, GitHub, Circus Core and the machine for the checks, in a folder of this test. */
export function start(t,{mode = 'on',pause} = {}) {
  const folder = mkdtempSync(join(tmpdir(),'circus-keeper-')),at = (...names) => join(folder,...names);
  t.after(() => rmSync(folder,{recursive:true}));
  for (const name of ['bin','work','keeper']) mkdirSync(at(name));
  const program = (name,source) => {
    writeFileSync(at('bin',name),`#!${process.execPath}\nconst fs = require('node:fs'), args = process.argv.slice(2), folder = ${JSON.stringify(folder)};\n${source}`);
    chmodSync(at('bin',name),0o755);
  };
  // These two run hundreds of times, and a shell starts much faster than Node.
  const script = (name,source) => {
    writeFileSync(at('bin',name),`#!/bin/sh\nset -e\nfolder='${folder}'\n${source}`);
    chmodSync(at('bin',name),0o755);
  };
  script('gh',`
    if [ "$1" != api ] || [ $# -gt 2 ]; then echo "The keeper only reads from GitHub: $*" >&2; exit 1; fi
    name=\${2#*/actions/}
    exec cat "$folder/$(printf %s "\${name%%\\?*}" | tr / _)"`);
  program('circus',`
    const started = fs.existsSync(folder + '/agents') ? JSON.parse(fs.readFileSync(folder + '/agents', 'utf8')) : [];
    if (args[0] === 'send' && fs.existsSync(folder + '/isBlocked') && args.includes('${OPEN}')) throw new Error('The program is blocked');
    if (args[0] === 'ls') console.log(JSON.stringify({terminals: args[1] !== '--label' ? started : args[2] === 'circus=open' ? [{address: '${OPEN}'}] : []}));
    else fs.appendFileSync(folder + '/messages', JSON.stringify(args) + '\\n');
    if (args[0] !== 'agents') return;
    if (fs.existsSync(folder + '/isBroken')) throw new Error('No answer from the core');
    started.push({address: 'agent' + (started.length + 1), status: 'working'});
    fs.writeFileSync(folder + '/agents', JSON.stringify(started));
    console.log(JSON.stringify({terminal: started.at(-1).address}));`);
  script('alone',`
    if [ -e "$folder/isAway" ]; then echo 'The machine does not answer' >&2; exit; fi
    copy=$(mktemp -d "$folder/copy-XXXXXX")
    echo "$1" >> "$folder/alone"
    if [ "$(wc -l < "$folder/alone")" -eq "$(cat "$folder/held" 2>/dev/null || echo 0)" ]; then
      trap 'echo "$1" >> "$folder/stopped"; exit 143' TERM
      while [ -e "$folder/held" ]; do sleep 0.05; done
      trap - TERM
    fi
    git clone -q --shared --no-checkout "$folder/remote" "$copy"
    cd "$copy"
    git checkout -q "$1" 2>/dev/null
    exec bash -c "$2"`);
  writeFileSync(at('keeper/config.json'),JSON.stringify({run:[at('bin/alone')],folder,mode,pause,agent:['--profile','Agent'],manager:MANAGER}));

  const env = {...process.env,PATH:at('bin') + delimiter + process.env.PATH,GIT_CONFIG_GLOBAL:'/dev/null',HC_TERMINAL_ID:''};
  const git = (...args) => {
    const {status,stdout,stderr} = spawnSync('git',['-c','user.name=T','-c','user.email=t@example.com','-c','core.hooksPath=/dev/null',...args],{cwd:at('work'),encoding:'utf8',env});
    assert.equal(status,0,stderr);
    return stdout.trim();
  };
  const write = (name,text) => {
    mkdirSync(at('work',name,'..'),{recursive:true});
    writeFileSync(at('work',name),text);
  };
  /** Breaks or repairs checks, and gives the commit. */
  const commit = ({breaks = [],repairs = [],files = {},chat = 'open'} = {}) => {
    for (const name of breaks) write('broken/' + name,'');
    for (const name of repairs) git('rm','-q','broken/' + name);
    for (const [name,text] of Object.entries(files)) write(name,text);
    git('add','-A');
    git('commit','-q','--allow-empty','-m',`Work${chat ? `\n\nChat: ${chat}` : ''}`);
    return git('rev-parse','HEAD');
  };
  spawnSync('git',['init','-q','--bare','-b','develop',at('remote')],{env});
  git('init','-q','-b','develop');
  git('remote','add','origin',at('remote'));
  for (const path of ['checks/keeper','.githooks','.github/workflows']) cpSync(join(ROOT,path),at('work',path),{recursive:true});
  const first = commit({files:{'checks/run.mjs':CHECK_RUNNER,'src/build.mjs':'','checks/live.cjs':'','checks/chat.cjs':'','checks/files.cjs':'','checks/unit.test.mjs':'','.gitignore':'copy-*'}});
  git('push','-q','origin','HEAD:main','HEAD:develop');

  const runs = {ci:[],windows:[]};
  const save = workflow => writeFileSync(at(`workflows_${workflow}.yml_runs`),JSON.stringify({workflow_runs:runs[workflow]}));
  /** Pushes, and CI runs. It gives a function that lets this run pass later. Without names of failed checks the run is green. In a good part, the first check passes. */
  const push = ({workflow = 'ci',failed = [],conclusion = failed.length ? 'failure' : 'success',attempt = 1,hasGoodPart = false} = {}) => {
    git('push','-q','origin','HEAD:develop');
    const id = runs.ci.length + runs.windows.length + 1,names = ['live','chat','files'];
    runs[workflow].unshift({id,run_attempt:attempt,head_sha:git('rev-parse','HEAD'),status:conclusion ? 'completed' : 'pending',conclusion,html_url:'https://example.com/' + id});
    const jobs = [{id:id * 10,name:'unit',conclusion:'success',steps:[{name:'Run node src/build.mjs --check',conclusion:'success'},{name:'Run node --test checks/*.test.mjs',conclusion:'success'}]},
      {id:id * 10 + 1,name:'browser (0)',conclusion,steps:[{name:'Run this part of the checks',conclusion}]}];
    if (hasGoodPart) {
      jobs.push({id:id * 10 + 2,name:'browser (1)',conclusion:'success',steps:[]});
      writeFileSync(at(`jobs_${id * 10 + 2}_logs`),'ok   build 0.1s\nok   live 0.7s\n');
    }
    writeFileSync(at(`runs_${id}_jobs`),JSON.stringify({jobs}));
    writeFileSync(at(`jobs_${id * 10}_logs`),'');
    writeFileSync(at(`jobs_${id * 10 + 1}_logs`),names.map(name => `2026-12-29T09:37:44.9776998Z ${failed.includes(name) ? 'FAIL' : 'ok  '} ${name} 0.7s\n`).join(''));
    save(workflow);
    const run = runs[workflow][0];
    return () => {
      Object.assign(run,{status:'completed',conclusion:'success'});
      save(workflow);
    };
  };
  save('windows');
  push();
  const lines = name => existsSync(at(name)) ? readFileSync(at(name),'utf8').trim().split('\n') : [];
  /** Waits until something is true, such as in a look that goes on. */
  const until = async (isTrue,what) => {
    for (const end = Date.now() + 20_000; !isTrue(); await sleep(50)) assert.ok(Date.now() < end,`Not in time: ${what}`);
  };
  return {
    first,commit,push,git,until,
    /** Starts a look and comes back when it runs this check alone, counted from 1. The check goes on after release(). */
    lookUntil: async count => {
      writeFileSync(at('held'),String(count));
      const child = spawn(process.execPath,['checks/keeper/index.mjs',at('keeper')],{cwd:at('work'),env,stdio:['ignore','ignore','inherit']});
      t.after(() => child.kill());
      await until(() => lines('alone').length === count,`the check ${count} alone`);
      return {end:() => until(() => child.exitCode !== null,'the end of the look'),child};
    },
    release: () => rmSync(at('held')),
    /** The commits whose check was stopped before its end. */
    stopped: () => lines('stopped'),
    /** One look of the keeper. */
    look: ({status:expected = 0,mode:to} = {}) => {
      const {status,stdout,stderr} = spawnSync(process.execPath,['checks/keeper/index.mjs',at('keeper'),...to ? [to] : []],{cwd:at('work'),encoding:'utf8',env});
      assert.equal(status,expected,stderr);
      return stdout;
    },
    setAway: isAway => isAway ? writeFileSync(at('isAway'),'') : rmSync(at('isAway')),
    /** From now on a start of an agent gives an error, but the agent can be there. */
    breakStarts: () => writeFileSync(at('isBroken'),''),
    /** The open chat waits for the answer of its user. */
    block: () => writeFileSync(at('isBlocked'),''),
    /** The last agent ends its turn. */
    rest: () => writeFileSync(at('agents'),JSON.stringify(JSON.parse(lines('agents')[0]).map(agent => ({...agent,status:'done'})))),
    messages: () => lines('messages').map(line => JSON.parse(line)),
    alone: () => lines('alone'),
    main: () => git('ls-remote','origin','refs/heads/main').split('\t')[0],
    /** The red runs of each unstable check. */
    unstable: () => Object.fromEntries(Object.entries(JSON.parse(readFileSync(at('keeper/state.json'),'utf8')).unstable).map(([check,{runs}]) => [check,runs])),
  };
}
export const goesTo = (message,address,...texts) => {
  assert.equal(message[0],'send');
  assert.ok(message.includes(address));
  for (const text of texts) assert.ok(message.at(-1).includes(text),`${text} is not in ${message.at(-1)}`);
};
