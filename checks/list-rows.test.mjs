// The rows of the list, without a browser: which changes lead from one list to another.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const createRows = createRequire(import.meta.url)('../src/list/rows.js');
const project = (id, parent = null, fields = {}) => ({id,kind:'project',parent,fields:{name:id,...fields}});
const chat = (id, parent = null, fields = {}, identity) => ({id,kind:'chat',parent,fields:{name:id,...fields},identity});
const start = (...rows) => {
  const list = createRows();
  list.compare(rows);
  return list;
};
const places = rows => rows.map(({id,parent}) => `${parent ?? ''}/${id}`);

test('A move of one row is one change, also over many others', () => {
  const [a,b,c,d] = ['a','b','c','d'].map(id => chat(id));
  assert.deepEqual(start(a,b,c,d).compare([b,c,d,a]),[{op:'move',id:'a',parent:null,before:null}]);
  assert.deepEqual(start(a,b,c,d).compare([d,a,b,c]),[{op:'move',id:'d',parent:null,before:'a'}]);
  assert.deepEqual(start(project('p'),a,b).compare([project('p'),chat('a','p'),b]),[{op:'move',id:'a',parent:'p',before:null}]);
});

test('A new project comes with its chats, each in its place', () => {
  const list = start(chat('a'));
  assert.deepEqual(list.compare([project('p'),chat('b','p'),chat('c','p'),chat('a')]).map(({op,id,parent,before}) => [op,id,parent,before]),
    [['add','p',null,'a'],['add','c','p',null],['add','b','p','c']]);
});

test('A change names only its fields, and an empty field goes', () => {
  const list = start(chat('a',null,{hidden:true,folder:'/work'}));
  assert.deepEqual(list.compare([chat('a',null,{name:'New',hidden:false,folder:'/work'})]),
    [{op:'set',id:'a',fields:{name:'New',hidden:null}}]);
  assert.deepEqual(list.compare([chat('a',null,{name:'New',hidden:undefined,folder:'/work'})]),[]);
});

test('The session of a chat is its identity', () => {
  const list = start(chat('a'));
  assert.deepEqual(list.compare([chat('a',null,{},'s1')]),[{op:'set',id:'a',fields:{},identity:'s1'}]);
  assert.deepEqual(list.compare([chat('a',null,{},'s1')]),[]);
});

test('A row that is missing is not a removal', () => {
  const list = start(chat('a'),chat('b'));
  assert.deepEqual(list.compare([chat('b')]),[]);
  assert.ok(list.has('a'));
});

test('Fields and rows that this version does not know stay', () => {
  const list = createRows();
  list.apply([{op:'add',id:'x',kind:'note',fields:{text:'hi'}},{op:'add',id:'a',kind:'chat',fields:{name:'a',mood:'good'}}]);
  assert.deepEqual(list.compare([chat('a',null,{name:'b'})]),[{op:'set',id:'a',fields:{name:'b'}}]);
  assert.deepEqual(list.all().map(({id,fields}) => [id,fields]),[['x',{text:'hi'}],['a',{name:'b',mood:'good'}]]);
});

test('A removal takes all below it, and a chat that moved out before stays', () => {
  const list = start(project('p'),chat('a','p'),chat('b','a'),chat('c','a'));
  list.compare([project('p'),chat('a','p'),chat('b','a'),chat('c','p')]);
  list.apply([{op:'remove',id:'a'}]);
  assert.deepEqual(places(list.all()),['/p','p/c']);
});

test('A row never goes into itself', () => {
  const list = start(project('p'),project('q','p'));
  list.apply([{op:'move',id:'p',parent:'q',before:null}]);
  assert.deepEqual(places(list.all()),['/p','p/q']);
});

test('Any list becomes any other list, and a second window with the same changes too', () => {
  let seed = 7;
  const random = most => (seed = seed * 16807 % 2147483647) % most;
  function randomList() {
    const rows = [],ids = Array.from({length:12},(_,n) => 'r'+n).sort(() => random(3) - 1);
    const under = new Map([[null,[]]]);
    for (const id of ids.slice(0,8)) {
      const parents = [...under.keys()],parent = parents[random(parents.length)],around = under.get(parent);
      around.splice(random(around.length+1),0,{...project(id,parent),fields:{name:'n'+random(3),hidden:!!random(2)}});
      under.set(id,[]);
    }
    const walk = parent => under.get(parent).forEach(row => {
      rows.push(row);
      walk(row.id);
    });
    walk(null);
    return rows;
  }
  for (let round = 0; round < 500; round++) {
    const from = randomList(),to = randomList(),list = start(...from),other = start(...from);
    const changes = list.compare(to),kept = new Set(to.map(({id}) => id));
    // A row in no list goes only by its own removal.
    const removals = from.filter(({id}) => !kept.has(id)).map(({id}) => ({op:'remove',id}));
    list.apply(removals);
    other.apply([...structuredClone(changes),...removals]);
    assert.deepEqual(places(list.all()),places(to));
    assert.deepEqual(other.all(),list.all());
    assert.deepEqual(list.compare(to),[]);
  }
});

test('A change holds copies, so nobody can change the tree through it', () => {
  const list = start(chat('a')),wanted = chat('a',null,{appearance:{color:'red'}});
  const [{fields}] = list.compare([wanted]);
  fields.appearance.color = 'blue';
  assert.equal(wanted.fields.appearance.color,'red');
  assert.deepEqual(list.compare([wanted]),[]);
});
