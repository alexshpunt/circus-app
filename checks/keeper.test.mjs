// A red run of develop finds the commit that broke it and tells its chat, and a green one moves main.
// Run: node --test checks/keeper.test.mjs checks/keeper-agents.test.mjs
// The keeper is the real program. Its repository, GitHub, Circus Core and the machine for the checks are played.
import assert from 'node:assert/strict';
import test from 'node:test';
import {CHECK_RUNNER,OPEN,goesTo,start} from './lib/keeper-world.mjs';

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
    const {commit,push,look,messages} = start(t),long = ('€'.repeat(490) + '\n').repeat(24);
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
test('main moves while the keeper searches, and the search goes on',async t => {
  const {commit,push,lookUntil,release,messages,main,until,stopped} = start(t,{pause:0.2}),green = commit();
  const pass = push({conclusion:null}),cause = commit({breaks:['chat']});
  push({failed:['chat']});
  const {end} = await lookUntil(1);
  pass();
  await until(() => main() === green,'main moves');
  release();
  await end();
  assert.deepEqual(stopped(),[]);
  assert.equal(messages().length,1);
  goesTo(messages()[0],OPEN,cause.slice(0,7));
});
test('a search ends when a newer run shows that the check passes again, and nobody gets a message',async t => {
  // The first check alone repeats the red run. The fourth is the one on the newest develop, directly before the message.
  for (const count of [1,4]) for (const failed of [[],['files']]) {
    const {first,commit,push,lookUntil,release,messages,main,until,stopped,unstable} = start(t,{pause:0.2}),cause = commit({breaks:['chat']});
    push({failed:['chat']});
    const {end} = await lookUntil(count);
    const repaired = commit({repairs:['chat'],chat:'other'});
    push({failed});
    await until(() => stopped().length,'the stop of the check');
    release();
    await end();
    assert.deepEqual(stopped(),[cause]);
    assert.deepEqual(messages(),[]);
    assert.equal(main(),failed.length ? first : repaired);
    assert.ok(!unstable().chat,'Nothing shows that the check is unstable.');
  }
});
test('a keeper that somebody turns off ends the check that runs',async t => {
  const {commit,push,look,lookUntil,messages,until,stopped} = start(t,{pause:0.2}),cause = commit({breaks:['chat']});
  push({failed:['chat']});
  const {end} = await lookUntil(1);
  look({mode:'off'});
  await end();
  await until(() => stopped().length,'the stop of the check');
  assert.deepEqual([stopped(),messages()],[[cause],[]]);
});
