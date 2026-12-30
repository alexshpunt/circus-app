// Unstable checks, new agents for faults without a chat, the manager, and the modes of the keeper. The search of the commit is
// in keeper.test.mjs. They are two files, so that Node runs them at the same time.
// Run: node --test checks/keeper-agents.test.mjs
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {errorIn} from './keeper/alone.mjs';
import {readLog} from './keeper/runs.mjs';
import {MANAGER,OPEN,goesTo,start} from './lib/keeper-world.mjs';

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
