// What a window knows of the tasks, against a stand-in for Circus Core and without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load-modules.mjs';

const createClient = load('tasks/client'),createStart = load('tasks/start'),{timeOf,dayOf,wholeOf} = load('tasks/words');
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

test('a chat has the tasks of the outermost project around it, but not out of a private one',() => {
  const place = (id, isPrivate = false) => ({id,isPrivate}),whole = (...around) => wholeOf(around)?.id;
  assert.equal(whole(place('part'),place('whole')),'whole');
  assert.equal(whole(place('part',true),place('whole')),'part');
  assert.equal(whole(place('part'),place('inner',true),place('whole')),'inner');
  assert.equal(whole(place('part'),place('whole',true)),'whole');
  assert.equal(whole(),undefined);
});

test('two windows start one chat for a task, and none when another agent was faster',async () => {
  const held = new Set(),opened = [],said = [];
  const locks = {async request(name, _, use) {
    if (held.has(name)) return use(null);
    held.add(name);
    try {
      return await use({name});
    } finally {
      held.delete(name);
    }
  }};
  const core = start([task('A-1',{linear:{url:'https://linear.app/x/issue/A-1'}}),task('A-2'),task('A-3')]);
  await settle();
  const open = Promise.withResolvers();
  const press = () => createStart({client:() => core.client,machine:() => '',locks,toast:text => said.push(text),openChat:async (_, words) => {
    opened.push(words);
    await open.promise;
  }});
  const first = press()(task('A-1'));
  await press()(task('A-1'));
  assert.deepEqual([opened.map(({name}) => name),said],[['A-1: A-1'],['A-1 starts already']]);
  assert.match(opened[0].text,/https:\/\/linear\.app\/x\/issue\/A-1/);
  open.resolve();
  await first;
  // The window did not hear of these changes yet.
  core.tasks = [task('A-1'),task('A-2',{chat:{name:'Roses',agent:'pi',session:'s'}}),task('A-3',{status:'done'})];
  await press()(task('A-2'));
  await press()(task('A-3'));
  assert.deepEqual([opened.length,said.slice(1)],[1,['Roses works on A-2 already','A-3 is not open any more']]);
});

test('asks again for a task of a private project, until Circus Core knows the project of the new chat',async () => {
  const answers = [404,404,200],asked = [];
  const client = createClient({watch() {},addressOf:async session => 't-' + session,async ask({method,path,body}) {
    if (method === 'GET') return {status:200,body:{tasks:[]}};
    asked.push([path,body]);
    return {status:answers.shift(),body:{error:'No task A-1'}};
  }});
  await client.take('A-1','s');
  assert.deepEqual([asked.length,asked[0]],[3,['/tasks/take',{terminal:'t-s',number:'A-1'}]]);
  answers.push(409);
  await assert.rejects(client.take('A-1','s'),/No task A-1/);
  assert.equal(asked.length,4);
});

test('the settings of the copy name the interval and the reason of a fault in plain words', () => {
  const {everyOf,reasonOf} = load('tasks/copy-settings');
  assert.deepEqual([1,15,30,60,90,240,1440].map(everyOf),['Every minute','Every 15 minutes','Every 30 minutes','Every hour','Every 90 minutes','Every 4 hours','Every day']);
  assert.equal(reasonOf('Linear: Rate limit exceeded'),'Linear takes no more requests for now.');
  assert.equal(reasonOf('Linear did not answer in time'),'Linear did not answer.');
  assert.equal(reasonOf('something new'),'Linear did not take all changes.');
});
