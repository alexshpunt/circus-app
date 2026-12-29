// A red run of develop finds the commit that broke it and tells its chat, and a green one moves main.
// Run: node --test checks/keeper.test.mjs
// The keeper is the real program. Its repository, GitHub, Circus Core and the machine for the checks are played.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {chmodSync,cpSync,existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {delimiter,join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {errorIn} from './keeper/alone.mjs';
import {readLog} from './keeper/runs.mjs';

const ROOT = fileURLToPath(new URL('../',import.meta.url)),OPEN = 't7',MANAGER = 't1';
// Each check of the played repository fails when its file in broken/ is there. The file can have the words of the error,
// or the results of an unstable check, such as "fail pass": the first try fails, and the others pass.
const CHECK_RUNNER = `import {appendFileSync,existsSync,readFileSync} from 'node:fs';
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

function start(t,{mode = 'on'} = {}) {
  const folder = mkdtempSync(join(tmpdir(),'circus-keeper-')),at = (...names) => join(folder,...names);
  t.after(() => rmSync(folder,{recursive:true}));
  for (const name of ['bin','work','keeper']) mkdirSync(at(name));
  const program = (name,source) => {
    writeFileSync(at('bin',name),`#!${process.execPath}\nconst fs = require('node:fs'), args = process.argv.slice(2), folder = ${JSON.stringify(folder)};\n${source}`);
    chmodSync(at('bin',name),0o755);
  };
  program('gh',`
    if (args[0] !== 'api' || args.length > 2) throw new Error('The keeper only reads from GitHub: ' + args);
    const name = args[1].split('/actions/')[1].replace(/\\?.*/, '').replaceAll('/', '_');
    process.stdout.write(fs.readFileSync(folder + '/' + name, 'utf8'));`);
  program('hc',`
    const started = fs.existsSync(folder + '/agents') ? JSON.parse(fs.readFileSync(folder + '/agents', 'utf8')) : [];
    if (args[0] === 'send' && fs.existsSync(folder + '/isBlocked') && args.includes('${OPEN}')) throw new Error('The program is blocked');
    if (args[0] === 'ls') console.log(JSON.stringify({terminals: args[1] !== '--label' ? started : args[2] === 'circus=open' ? [{address: '${OPEN}'}] : []}));
    else fs.appendFileSync(folder + '/messages', JSON.stringify(args) + '\\n');
    if (args[0] !== 'agents') return;
    if (fs.existsSync(folder + '/isBroken')) throw new Error('No answer from the core');
    started.push({address: 'agent' + (started.length + 1), status: 'working'});
    fs.writeFileSync(folder + '/agents', JSON.stringify(started));
    console.log(JSON.stringify({terminal: started.at(-1).address}));`);
  program('alone',`
    if (fs.existsSync(folder + '/isAway')) return console.error('The machine does not answer');
    const {execFileSync} = require('node:child_process'), [commit, script] = args, copy = fs.mkdtempSync(folder + '/copy-');
    fs.appendFileSync(folder + '/alone', commit + '\\n');
    execFileSync('git', ['clone', '-q', folder + '/remote', copy]);
    execFileSync('git', ['checkout', '-q', commit], {cwd: copy, stdio: 'ignore'});
    execFileSync('bash', ['-c', script], {cwd: copy, stdio: 'inherit'});`);
  writeFileSync(at('keeper/config.json'),JSON.stringify({run:[at('bin/alone')],folder,mode,agent:['--profile','Agent'],manager:MANAGER}));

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
  /** Pushes, and CI runs. Without names of failed checks the run is green. In a good part, the first check passes. */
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
  };
  save('windows');
  push();
  const lines = name => existsSync(at(name)) ? readFileSync(at(name),'utf8').trim().split('\n') : [];
  return {
    first,commit,push,git,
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
const goesTo = (message,address,...texts) => {
  assert.equal(message[0],'send');
  assert.ok(message.includes(address));
  for (const text of texts) assert.ok(message.at(-1).includes(text),`${text} is not in ${message.at(-1)}`);
};

test('main moves to a green commit, and not to a red one or one that still waits',t => {
  const {commit,push,look,main} = start(t),green = commit();
  push();
  commit();
  push({conclusion:null});
  look();
  assert.equal(main(),green);
  commit({breaks:['chat']});
  push({failed:['chat']});
  look();
  assert.equal(main(),green);
});
test('main waits while the last Windows check before the commit is red',t => {
  const {first,commit,push,look,main} = start(t);
  commit({files:{'windows/Program.cs':'1'}});
  push({workflow:'windows',conclusion:'failure',attempt:2});
  const later = commit();
  push();
  look();
  assert.equal(main(),first);
  push({workflow:'windows'});
  look();
  assert.equal(main(),later);
});
test('a check that passes alone is unstable, and nobody gets a message',t => {
  const {commit,push,look,messages,unstable} = start(t);
  commit();
  push({failed:['chat']});
  look();
  look();
  assert.deepEqual(messages(),[]);
  assert.equal(unstable().chat.length,1);
});
test('a fault in the middle of five commits goes to the chat of its commit, one time',t => {
  const {commit,push,look,messages,alone} = start(t);
  commit({chat:'other'});
  commit({chat:'other'});
  const cause = commit({breaks:['chat']});
  commit({chat:'other'});
  commit({chat:'other'});
  push({failed:['chat']});
  look();
  assert.equal(messages().length,1);
  goesTo(messages()[0],OPEN,cause.slice(0,7),'chat sees no button');
  const searched = alone().length;
  commit({chat:'other'});
  push({failed:['chat']});
  look();
  assert.equal(messages().length,1);
  assert.equal(alone().length,searched,'A known fault starts no second search.');
});
test('the message has the error of the red run, also when another error hid it on the commit',t => {
  const {commit,push,look,messages} = start(t);
  const cause = commit({files:{'broken/chat':'the page is empty'}});
  commit({files:{'broken/chat':'two buttons'},chat:'other'});
  push({failed:['chat']});
  look();
  goesTo(messages()[0],OPEN,cause.slice(0,7),'two buttons','the page is empty');
});
test('a fault that comes back after its repair is a new one',t => {
  const {commit,push,look,messages} = start(t);
  for (const change of [{breaks:['chat']},{repairs:['chat']},{breaks:['chat']}]) {
    commit(change);
    push({failed:change.breaks ?? []});
    look();
  }
  assert.equal(messages().length,2);
});
test('the search goes over pushes whose run was cancelled',t => {
  const {commit,push,look,messages} = start(t);
  const cause = commit({breaks:['files']});
  push({conclusion:'cancelled'});
  commit({chat:'other'});
  push({failed:['files']});
  look();
  goesTo(messages()[0],OPEN,cause.slice(0,7));
});
test('all checks that one commit broke are in one message',t => {
  const {commit,push,look,messages} = start(t);
  commit({breaks:['chat','files']});
  push({failed:['chat','files']});
  look();
  assert.equal(messages().length,1);
  goesTo(messages()[0],OPEN,'chat sees no button','files sees no button');
});
test('if the page does not start, the other browser checks are not examined',t => {
  const {commit,push,look,messages} = start(t);
  commit({breaks:['live','chat','files']});
  push({failed:['live','chat','files']});
  look();
  assert.equal(messages().length,1);
  goesTo(messages()[0],OPEN,'broke a check on develop: live.');
});
test('if the first check fails only in one part, the other checks count',t => {
  const {commit,push,look,messages} = start(t);
  commit({breaks:['chat']});
  push({failed:['live','chat'],hasGoodPart:true});
  look();
  assert.equal(messages().length,1);
  goesTo(messages()[0],OPEN,'broke a check on develop: chat.');
});
test('a message that is too long for a command goes out without its end',t => {
  for (const chat of ['open','closed']) {
    const {commit,push,look,messages} = start(t),long = (name + '€'.repeat(490) + '\n').repeat(24);
    commit({files:{'broken/chat':long,'broken/files':long},chat});
    commit({files:{'broken/chat':'other ' + long,'broken/files':'other ' + long},chat:'other'});
    push({failed:['chat','files']});
    look();
    assert.equal(messages().length,1);
    assert.ok(messages()[0].at(-1).includes('develop: chat, files') && messages()[0].at(-1).includes('The rest is cut'));
  }
});
test('a commit without an open chat gets a new agent',t => {
  for (const chat of ['closed','']) {
    const {commit,push,look,messages} = start(t),cause = commit({breaks:['chat'],chat});
    push({failed:['chat']});
    look();
    const [message] = messages();
    assert.deepEqual(message.slice(0,2),['agents','start']);
    assert.ok(message.at(-1).includes(cause.slice(0,7)) && message.at(-1).includes('chat sees no button'));
  }
});
test('a merge of two good commits is the cause itself',t => {
  const {first,commit,push,git,look,messages} = start(t);
  const added = {'checks/new.cjs':'','checks/run.mjs':CHECK_RUNNER.replace('= fails(name);',"= fails(name) || name === 'chat' && existsSync('old');")};
  commit({files:added,chat:'other'});
  git('switch','-q','-c','side',first);
  commit({files:{old:''},chat:'other'});
  git('switch','-q','develop');
  git('merge','-q','--no-ff','-m','Merge\n\nChat: open','side');
  const merge = git('rev-parse','HEAD');
  push({failed:['chat']});
  look();
  goesTo(messages()[0],OPEN,merge.slice(0,7));
});
test('a branch from the time of an old fault does not get the blame for it',t => {
  const {commit,push,git,look,messages} = start(t);
  commit({breaks:['chat'],chat:'other'});
  push({conclusion:'cancelled'});
  git('switch','-q','-c','side');
  commit({chat:'other'});
  git('switch','-q','develop');
  commit({repairs:['chat'],chat:'other'});
  push();
  git('merge','-q','--no-ff','--no-commit','side');
  const merge = commit({breaks:['chat']});
  push({conclusion:'cancelled'});
  commit({chat:'other'});
  push({failed:['chat']});
  look();
  goesTo(messages()[0],OPEN,merge.slice(0,7));
});
test('a check that fails also where CI passed it has no commit as its cause',t => {
  const {commit,push,look,messages} = start(t);
  commit({breaks:['chat']});
  push();
  commit();
  push({failed:['chat']});
  look();
  assert.deepEqual(messages(),[]);
});
test('a commit gets the blame only if the check fails on it each time',t => {
  const {commit,push,look,messages,unstable} = start(t);
  // The first try repeats the red run, the other two are the proof.
  commit({files:{'broken/chat':'fail fail pass'}});
  push({failed:['chat']});
  look();
  assert.deepEqual(messages(),[]);
  assert.equal(unstable().chat.length,1);
});
test('a commit gets no blame if the check does not pass each time on the commit before it',t => {
  const {commit,push,look,messages,unstable} = start(t);
  // The first try repeats the red run. On the commit before it, the check passes and then fails.
  commit({files:{'broken/chat':'fail pass fail fail fail'},chat:'other'});
  push();
  commit();
  push({failed:['chat']});
  look();
  assert.deepEqual(messages(),[]);
  assert.equal(unstable().chat.length,1);
});
test('a fault that is repaired before the message goes out is told to nobody',t => {
  const {commit,push,look,messages} = start(t);
  commit({breaks:['chat','files']});
  push({failed:['chat','files']});
  commit({repairs:['chat'],chat:'other'});
  push({conclusion:null});
  look();
  assert.equal(messages().length,1);
  goesTo(messages()[0],OPEN,'files sees no button');
  assert.ok(!messages()[0].at(-1).includes('chat sees no button'));
});
test('three red runs in a row of a check that passes alone go to the last commit that changed it',t => {
  const {commit,push,look,messages} = start(t);
  const author = commit({files:{'checks/chat.cjs':'1'}});
  push();
  const run = failed => {
    commit({chat:'other'});
    push({failed});
    look();
  };
  run(['chat']);
  run(['chat']);
  run([]);
  run(['chat']);
  run(['chat']);
  assert.deepEqual(messages(),[],'Green runs between them break the row.');
  run(['chat']);
  assert.equal(messages().length,1);
  goesTo(messages()[0],OPEN,author.slice(0,7),'is unstable','is not blamed','https://example.com/6','https://example.com/7','https://example.com/8');
  run(['chat']);
  for (const failed of [[],[],['chat'],['chat'],['chat']]) run(failed);
  assert.equal(messages().length,1,'Two green runs are not enough.');
  for (const failed of [[],[],[],['chat'],['chat'],['chat']]) run(failed);
  assert.equal(messages().length,2);
});
test('a red Windows check blames nobody, and after three runs the last commit that changed its files hears of it',t => {
  const {commit,push,look,messages} = start(t);
  push({workflow:'windows'});
  const last = commit({files:{'windows/Program.cs':'1'}});
  for (let count = 0; count < 3; count++) {
    assert.deepEqual(messages(),[]);
    commit({chat:'other'});
    push({workflow:'windows',conclusion:'failure'});
    look();
  }
  goesTo(messages()[0],OPEN,last.slice(0,7),'windows.yml is unstable','is not blamed');
});
test('a green run of one workflow says nothing about an unstable check of the other',t => {
  for (const [red,green] of [['windows','ci'],['ci','windows']]) {
    const {commit,push,look,messages} = start(t),fail = {workflow:red,failed:['chat']};
    push({workflow:'windows'});
    for (let count = 0; count < 3; count++) push(fail);
    look();
    for (let count = 0; count < 3; count++) {
      commit({chat:'other'});
      push({workflow:green});
      look();
    }
    push(fail);
    look();
    assert.equal(messages().length,1,red);
  }
});
test('a chat that takes no message does not stop the message to another one',t => {
  const {commit,push,look,messages,block} = start(t);
  block();
  commit({breaks:['chat']});
  commit({breaks:['files'],chat:'closed'});
  push({failed:['chat','files']});
  look({status:1});
  assert.deepEqual(messages().map(([command]) => command),['agents']);
  assert.ok(messages()[0].at(-1).includes('files sees no button'));
});
test('the agent of an unstable check keeps its place until the check is steady',t => {
  const {commit,push,look,messages,rest} = start(t);
  commit({files:{'checks/chat.cjs':'1'},chat:'closed'});
  for (let count = 0; count < 3; count++) push({failed:['chat']});
  look();
  rest();
  const cause = commit({breaks:['files'],chat:'closed'});
  push({failed:['files']});
  look();
  assert.deepEqual(messages().map(([command]) => command),['agents','send']);
  goesTo(messages()[1],MANAGER,cause.slice(0,7));
  for (let count = 0; count < 2; count++) push({failed:['files']});
  look();
  assert.deepEqual(messages().map(([command]) => command),['agents','send','agents']);
});
test('one new agent works at a time, and the manager hears one time about a fault that waits',t => {
  const {commit,push,look,messages,rest} = start(t);
  const breakNext = (name,failed) => {
    commit({breaks:[name],chat:'closed'});
    push({failed});
    look();
  };
  breakNext('chat',['chat']);
  breakNext('files',['chat','files']);
  look();
  assert.deepEqual(messages().map(([command]) => command),['agents','send']);
  goesTo(messages()[1],MANAGER,'files sees no button');
  rest();
  look();
  assert.equal(messages().length,2,'The first fault is not repaired yet, so its agent waits for CI.');
  commit({repairs:['chat'],chat:'other'});
  push({failed:['files']});
  look();
  assert.deepEqual(messages().map(([command]) => command),['agents','send','agents']);
  assert.ok(messages()[2].at(-1).includes('files sees no button'));
});
test('three new agents start in a day',t => {
  const {commit,push,look,messages,rest} = start(t);
  for (let count = 0; count < 4; count++) {
    commit({breaks:['chat'],chat:'closed'});
    push({failed:['chat']});
    look();
    rest();
    commit({repairs:['chat'],chat:'other'});
    push();
    look();
  }
  assert.deepEqual(messages().map(([command]) => command),['agents','agents','agents','send']);
});
test('a start that gives an error counts too, so agents do not start without an end',t => {
  const {commit,push,look,messages,breakStarts} = start(t);
  breakStarts();
  commit({breaks:['chat'],chat:'closed'});
  push({failed:['chat']});
  for (let count = 0; count < 3; count++) look({status:1});
  look();
  look();
  assert.equal(messages().filter(([command]) => command === 'agents').length,3);
  goesTo(messages().at(-1),MANAGER,'chat sees no button');
});
test('the manager does not hear about a fault that waits for an agent and is repaired already',t => {
  const {commit,push,look,messages} = start(t);
  commit({breaks:['chat'],chat:'closed'});
  push({failed:['chat']});
  look();
  commit({breaks:['files'],chat:'closed'});
  push({failed:['chat','files']});
  commit({repairs:['files'],chat:'other'});
  push({conclusion:null});
  look();
  assert.deepEqual(messages().map(([command]) => command),['agents']);
});
test('an error with a very long line is cut',() => {
  assert.ok(errorIn('Error: ' + 'x'.repeat(200000) + '\nFAIL chat 0.1s\nkeeper: fail\n','chat').length < 1000);
});
test('a keeper that only tries sends nothing and moves nothing',t => {
  const {first,commit,push,look,messages,main} = start(t,{mode:'try'}),green = commit();
  push();
  commit({breaks:['chat']});
  push({failed:['chat']});
  const said = look();
  assert.ok(said.includes(green.slice(0,9)) && said.includes('chat sees no button'));
  assert.deepEqual(messages(),[]);
  assert.equal(main(),first);
  look({mode:'on'});
  look();
  assert.equal(messages().length,1,'What it only printed was told to nobody.');
  assert.equal(main(),green);
  for (const mode of ['try','on']) {
    look({mode});
    look();
  }
  assert.equal(messages().length,1,'A try does not lose what was told.');
});
test('one command turns the keeper off and on',t => {
  const {first,commit,push,look,messages,alone,main} = start(t),green = commit();
  push();
  commit({breaks:['chat']});
  push({failed:['chat']});
  look({mode:'off'});
  look();
  assert.deepEqual([messages(),alone(),main()],[[],[],first]);
  look({mode:'on'});
  look();
  assert.deepEqual([messages().length,main()],[1,green]);
});
test('a keeper that fails again and again tells its manager one time',t => {
  const {commit,push,look,messages,setAway} = start(t);
  commit({breaks:['chat']});
  push({failed:['chat']});
  const failThreeTimes = () => {
    setAway(true);
    for (let count = 0; count < 3; count++) look({status:1});
  };
  failThreeTimes();
  look({status:1});
  assert.equal(messages().length,1);
  goesTo(messages()[0],MANAGER,'The machine does not answer');
  setAway(false);
  look();
  goesTo(messages()[1],OPEN,'chat sees no button');
  commit({breaks:['files']});
  push({failed:['chat','files']});
  failThreeTimes();
  assert.equal(messages().length,3);
  goesTo(messages()[2],MANAGER,'The machine does not answer');
});
test('the log of Node names the file of a failed test',t => {
  const folder = mkdtempSync(join(tmpdir(),'circus-keeper-log-')),{NODE_TEST_CONTEXT,...env} = process.env;
  t.after(() => rmSync(folder,{recursive:true}));
  mkdirSync(join(folder,'checks'));
  writeFileSync(join(folder,'checks/a.test.mjs'),"import test from 'node:test'; test('x',() => { throw new Error('no'); });");
  writeFileSync(join(folder,'checks/b.test.mjs'),"import test from 'node:test'; test('y',() => {});");
  writeFileSync(join(folder,'checks/c.test.mjs'),'throw new Error("no");');
  const {stdout} = spawnSync(process.execPath,['--test','checks/a.test.mjs','checks/b.test.mjs','checks/c.test.mjs'],{cwd:folder,encoding:'utf8',env});
  assert.deepEqual(readLog(stdout).failed.sort(),['a.test.mjs','c.test.mjs']);
});
