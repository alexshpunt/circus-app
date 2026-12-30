// What a window knows of the tasks, against a stand-in for Circus Core and without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load-modules.mjs';

const createClient = load('tasks/client'),{timeOf,dayOf,homeOf} = load('tasks/words');
const settle = () => new Promise(resolve => setTimeout(resolve,150));

function start(tasks) {
  const core = {tasks,asked:[],fault:null};
  let run;
  core.client = createClient({watch(changed) {run = changed},async ask({path}) {
    core.asked.push(path);
    if (core.fault === 'away') throw new Error('No Circus Core');
    if (core.fault) return {status:core.fault,body:{error:'A fault'}};
    const task = core.tasks.find(({number}) => path === '/tasks/' + number);
    return {status:200,body:path === '/tasks' ? {tasks:core.tasks} : task ? {...task,todo:[]} : {todo:[{number:1,text:'Own',state:'now'}]}};
  }});
  core.change = async next => {
    core.tasks = next;
    core.asked = [];
    run();
    run();
    await settle();
  };
  return core;
}
const task = (number, facts) => ({number,title:number,status:'next',chat:null,changed:'1',...facts});

test('reads a task again only after it changed',async () => {
  const core = start([task('A-1'),task('A-2')]);
  await settle();
  await Promise.all([core.client.load('A-1'),core.client.load('A-1'),core.client.load('A-2')]);
  assert.deepEqual(core.asked,['/tasks','/tasks/A-1','/tasks/A-2']);
  await core.change([task('A-1',{changed:'2'}),task('A-2')]);
  assert.deepEqual(core.asked,['/tasks'],'two notes in a row are one question');
  assert.equal(core.client.isFresh('A-1'),false);
  await Promise.all([core.client.load('A-1'),core.client.load('A-2')]);
  assert.deepEqual(core.asked,['/tasks','/tasks/A-1']);
});
test('finds the task of a chat, and the steps of a chat without one',async () => {
  const core = start([task('A-1',{chat:{agent:'pi',session:'s'}})]);
  await settle();
  assert.equal(core.client.ofChat({agent:'pi',session:'s'}).number,'A-1');
  assert.equal(core.client.ofChat({agent:'codex',session:'s'}),undefined);
  assert.equal(core.client.ofChat({agent:'pi',session:undefined}),undefined);
  assert.deepEqual((await core.client.ownSteps({agent:'pi',session:'t'})).map(({text}) => text),['Own']);
  assert.deepEqual(await core.client.ownSteps({agent:'pi',session:undefined}),[]);
});
test('stands an old Circus Core, and keeps the tasks while it is away',async () => {
  const core = start([task('A-1')]);
  await settle();
  core.fault = 'away';
  await core.change(core.tasks);
  assert.deepEqual([core.client.state(),core.client.all().length],['here',1]);
  core.fault = 404;
  await core.change(core.tasks);
  assert.deepEqual([core.client.state(),core.client.all().length],['old',0]);
  core.fault = null;
  await core.change(core.tasks);
  assert.equal(core.client.state(),'here');
});
test('says the day of a time only when it is not today',() => {
  const now = new Date(2026,11,30,12);
  assert.equal(timeOf(new Date(2026,11,30,9,5),now),'09:05');
  assert.equal(timeOf(new Date(2026,11,29,9,5),now),'Dec 29, 09:05');
  assert.equal(dayOf(new Date(2025,11,29),now),'Dec 29, 2025');
});

test('reads a task again when Linear got its copy or refused it',async () => {
  const core = start([task('A-1')]);
  await settle();
  await core.client.load('A-1');
  assert.equal(core.client.isFresh('A-1'),true);
  await core.change([task('A-1',{linear:{url:null,copied:null,fault:'Too long'}})]);
  assert.equal(core.client.isFresh('A-1'),false);
});

test('a chat has the tasks of the project around it that came from Linear, but not out of a private one',() => {
  const place = (id, isPrivate = false) => ({id,isPrivate}),home = (around, linked) => homeOf(around,linked)?.id;
  assert.equal(home([place('part'),place('whole')],[]),'part');
  assert.equal(home([place('part'),place('whole')],['whole']),'whole');
  assert.equal(home([place('part',true),place('whole')],['whole']),'part');
  assert.equal(home([place('part'),place('whole',true)],['whole']),'whole');
  assert.equal(home([],['whole']),undefined);
});
