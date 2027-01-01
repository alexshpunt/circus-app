// What the entries of a goal say, and when `circus goal` and the check after a stop act.
import assert from 'node:assert/strict';
import test from 'node:test';
import addGoal from '../src/built-in/goal/core.ts';
import state from '../src/built-in/goal/state.js';

/** The core with one chat: its entries and the commands of the extension. */
function chat() {
  const entries = [],commands = new Map();
  let rest;
  addGoal({
    addCommand:(usage,command) => commands.set(usage.split(' ')[1],command),
    ownChat:async () => ({agent:'pi',session:'s1'}),
    async host(method,path,body) {
      if (method === 'GET') return entries;
      entries.push(body);
    },
    on:(event,hear) => rest = hear,
  });
  const user = data => entries.push({data});
  return {
    entries,user,
    run:(name,args = {}) => commands.get(name).run(args,{}),
    rest:(byUser = false) => rest({agent:'pi',session:'s1',byUser}),
    read:() => state.read(entries.map(({data}) => data)),
    confirm() {user({event:'confirmed',proposal:this.read().pending.id})},
  };
}
const GOAL = {title:'Export',objective:'A person exports the orders.'};

test('only a confirmed goal is active, and a newer proposal replaces one that waits',async () => {
  const one = chat();
  await one.run('propose',GOAL);
  await one.run('propose',GOAL);
  assert.equal(one.entries.length,1);
  const first = one.read().pending.id;
  await one.run('propose',{...GOAL,title:'Import'});
  assert.equal(one.read().proposals.get(first).outcome,'replaced');
  one.user({event:'confirmed',proposal:first});
  assert.equal(one.read().goal,undefined);
  one.confirm();
  assert.equal(one.read().goal.title,'Import');
});

test('a rejected proposal keeps the goal, and a cleared goal is gone',async () => {
  const one = chat();
  await one.run('propose',GOAL);
  one.confirm();
  await one.run('propose',{...GOAL,title:'Import'});
  one.user({event:'rejected',proposal:one.read().pending.id});
  assert.equal(one.read().goal.title,'Export');
  one.user({event:'cleared',title:'Export'});
  assert.equal(one.read().goal,undefined);
  assert.equal(await one.rest(true),undefined);
});

test('a stop brings one check, and only the user makes another one possible',async () => {
  const one = chat();
  await one.run('propose',GOAL);
  assert.equal(await one.rest(true),undefined);
  one.confirm();
  const check = await one.rest();
  assert.equal(check.from,'Goal');
  assert.match(check.text,/circus goal finish/);
  assert.equal(await one.rest(),undefined);
  await one.run('on-track');
  await assert.rejects(one.run('on-track'),/no goal check waits/);
  assert.equal(await one.rest(),undefined);
  assert.ok(await one.rest(true));
});

test('no check comes while a proposal waits',async () => {
  const one = chat();
  await one.run('propose',GOAL);
  one.confirm();
  await one.run('propose',{...GOAL,title:'Import'});
  assert.equal(await one.rest(true),undefined);
});

test('a finished goal gets no check and takes back its context, and a standing one does not end',async () => {
  const one = chat();
  await one.run('propose',GOAL);
  one.confirm();
  await one.run('finish');
  assert.equal(one.entries.at(-1).context,'');
  assert.equal(await one.rest(true),undefined);
  await assert.rejects(one.run('block',{reason:'x'}),/no goal is active/);
  await one.run('propose',{...GOAL,standing:true});
  one.confirm();
  await assert.rejects(one.run('finish'),/does not end/);
  assert.match((await one.rest()).text,/write nothing else/);
});
