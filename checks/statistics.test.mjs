// What a task took and what the view Statistics makes of it, without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load-modules.mjs';

const {durationOf,withSums,spentOf,isLate,costWords,statisticsOf,show} = load('tasks/spent'),{kindsOf,groupsOf,inOrder} = load('tasks/statistics');
const createClient = load('tasks/client');
const MINUTE = 60000;
const used = (model, facts) => ({agent:'pi',model,is_helper:false,input:100,cached:80,output:10,cost:1,on_subscription:true,...facts});
const spent = (usage, facts) => withSums({started:'2027-01-01T10:00:00Z',ended:'2027-01-01T10:10:00Z',clock_ms:10 * MINUTE,worked_ms:5 * MINUTE,usage,...facts});
const task = (number, usage, facts) => ({number,title:number,status:'done',priority:'high',labels:[],spent:spent(usage),...facts});

test('a time has at most two units', () => {
  assert.deepEqual([0,59999,MINUTE,59.4 * MINUTE,60 * MINUTE,95 * MINUTE,24 * 60 * MINUTE,50 * 60 * MINUTE].map(durationOf),['0 s','59 s','1 min','59 min','1 h','1 h 35 min','1 d','2 d 2 h']);
});

test('a missing value stays unknown and does not hide the others', () => {
  const {sums} = spent([used('a',{cost:null}),used('b',{cached:null,cost:null})]);
  assert.deepEqual(sums,{input:200,cached:80,output:20,cost:undefined});
  assert.equal(show('cost',sums.cost),'unknown');
  assert.equal(show('cost',0),'$0.00');
});

test('an epic has the sum of all tasks in it, and ends with the last one', () => {
  const parent = number => ({parent:{number}}),tasks = [{number:'A-1'},{number:'A-2',...parent('A-1')},{number:'A-3',...parent('A-2')},{number:'A-4'}];
  const of = new Map([['A-2',spent([used('a')])],['A-3',spent([used('b')],{started:'2027-01-01T09:00:00Z',ended:'2027-01-01T12:00:00Z'})]]),all = spentOf('A-1',tasks,of);
  assert.deepEqual([all.started,all.ended,all.clock_ms,all.sums.cost],['2027-01-01T09:00:00Z','2027-01-01T12:00:00Z',20 * MINUTE,2]);
  of.set('A-3',{...of.get('A-3'),ended:null});
  assert.equal(spentOf('A-1',tasks,of).ended,null);
  assert.equal(spentOf('A-4',tasks,of),undefined);
});

test('only a finished task under one minute was recorded afterwards', () => {
  assert.deepEqual([{ended:'x',clock_ms:59999},{ended:null,clock_ms:5},{ended:'x',clock_ms:MINUTE}].map(isLate),[true,false,false]);
});

test('the cost says who pays, and when a part of it is missing', () => {
  const words = (...covered) => costWords(covered.map(one => used('a',one === undefined ? {cost:null} : {on_subscription:one})));
  assert.match(words(true).note,/Your subscription covers this/);
  assert.equal(words(false).name,'Cost');
  assert.match(words(null).note,/do not say/);
  assert.match(words(true,false).note,/a part of this sum/);
  assert.match(words(true,undefined).note,/it is missing here/);
  assert.equal(words(undefined).note,'The agents did not report the cost.');
});

test('a task without a value does not change the average', () => {
  const all = [1,4,null,10,3].map((cost, at) => task('A-' + at,[used('a',{cost})]));
  assert.deepEqual(statisticsOf(all,'cost'),{count:4,total:18,average:4.5,median:3.5});
  assert.deepEqual(inOrder(all,'cost').map(({number}) => number),['A-3','A-1','A-4','A-0','A-2']);
  assert.equal(statisticsOf([all[2]],'cost'),undefined);
});

test('a group of a model has only its part of the cost', () => {
  const all = [task('A-1',[used('small'),used('large',{cost:5})]),task('A-2',[used('small',{cost:2})],{priority:'low',labels:['bug','search']}),task('A-3',[])];
  const facts = {kinds:kindsOf(id => id),measure:'cost',milestones:[]};
  const groups = id => groupsOf(all,id,facts).map(({name,tasks}) => [name,tasks.map(({number}) => number).join(' '),statisticsOf(tasks,'cost')?.total]);
  assert.deepEqual(groups('model'),[['large','A-1',5],['small','A-1 A-2',3],['Not reported','A-3',undefined]]);
  assert.deepEqual(groups('priority'),[['High','A-1 A-3',6],['Low','A-2',2]]);
  assert.deepEqual(groups('label').map(([name,own]) => [name,own]),[['No label','A-1 A-3'],['bug','A-2'],['search','A-2']]);
});

test('the values are read once after each change, and an older Circus Core has none', async () => {
  let changed,answer = {status:200,body:{tasks:[{number:'A-1',clock_ms:1}]}};
  const asked = [],settle = () => new Promise(resolve => setTimeout(resolve,150));
  const client = createClient({watch(run) {changed = run},async ask({path}) {
    asked.push(path);
    return path === '/tasks/statistics' ? answer : {status:200,body:{tasks:[]}};
  }});
  const read = async next => {
    if (next) {
      answer = next;
      changed();
      await settle();
    }
    await client.readStatistics();
    return client.statistics();
  };
  await settle();
  assert.equal(client.statistics().state,'waiting');
  assert.deepEqual([...(await read()).of.keys()],['A-1']);
  await client.readStatistics();
  assert.equal(asked.filter(path => path === '/tasks/statistics').length,1);
  const after = await read({status:500,body:{error:'A fault'}});
  assert.deepEqual([after.state,after.error,after.of.size],['here','A fault',1]);
  assert.equal((await read({status:404,body:{error:'No task'}})).state,'old');
  client.stop();
});
