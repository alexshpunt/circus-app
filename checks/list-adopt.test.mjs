// The way of the lists of windows into the shared one, against a stand-in for Circus Core and without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createListCore } from './lib/list-core.mjs';
import { load } from './load-modules.mjs';

const shareList = load('list/adopt'),createRows = load('list/rows');

function createStorage() {
  const all = new Map();
  return {
    get length() {return all.size},
    key:at => [...all.keys()][at] ?? null,
    getItem:key => all.get(key) ?? null,
    setItem:(key, text) => all.set(key,text),
    removeItem:key => all.delete(key)
  };
}
const row = (id, parent = null, fields = {}, session) =>
  ({id,kind:id.startsWith('p') ? 'project' : 'chat',parent,fields:{name:id,...fields},...(session && {identity:JSON.stringify(['','pi',session])})});

/** A window as it was stored: its rows, drafts, marks and pairs of IDs. */
function createWindow(core, {rows = [],drafts = {},edited = [],stored = {own:{window:randomUUID(),pairs:[]},listed:[]},storage = createStorage()} = {}) {
  const shown = createRows(),texts = new Map(Object.entries(drafts)),listed = new Set(stored.listed),faults = [],own = structuredClone(stored.own);
  const window = {faults,texts,storage,ask:core.ask,kept:stored};
  let take,changed;
  shown.compare(rows);
  const host = {list:request => window.ask(request),watchList(watcher) {changed = watcher}};
  const shared = shareList({host,storage,own,fault:(...fault) => faults.push(fault.join(' ')),
    keep() {window.kept = structuredClone({own,listed:[...listed]})},
    tree:{
      rows:() => shown.all(),parts:() => [...texts].map(([row,value]) => ({row,key:'draft',value})),edited:() => edited,
      isListed:id => listed.has(id),list(ids) {for (const id of ids) listed.add(id)},
      onOperation(taker) {take = taker},
      show({changes,parts}) {
        shown.apply(changes);
        for (const {op,id} of changes) if (op === 'add') listed.add(id);
        for (const {row,value} of parts) texts.set(row,value);
      },
      merge:({own,other,base}) => own === base ? other : [other,own].filter(Boolean).join('\n')
    }});
  return Object.assign(window,{
    connect:shared.connect,news:() => changed(),shares:() => !!take,
    do(...changes) {
      shown.apply(changes);
      take?.({name:'Test',changes});
      return shared.connect();
    },
    rows:() => shown.all(),
    names:() => shown.all().map(({parent,fields}) => (parent ? '  ' : '') + fields.name),
    again:(more = {}) => createWindow(core,{rows:shown.all(),drafts:Object.fromEntries(texts),stored:window.kept,storage,...more})
  });
}
const shop = [row('p1'),row('n2','p1',{archived:true,archivedWith:'p1'},'pay'),row('n3','p1'),row('n4')];

test('The list of the first window goes into Core as it is, once', async () => {
  const core = createListCore(),one = createWindow(core,{rows:shop,drafts:{n4:'hello'}});
  await one.connect();
  assert.deepEqual(one.rows(),shop);
  assert.deepEqual(one.faults,[]);
  const next = createWindow(core);
  await next.connect();
  assert.deepEqual(next.rows(),shop);
  assert.equal(next.texts.get('n4'),'hello');
  const again = one.again();
  await again.connect();
  assert.deepEqual(again.rows(),shop);
});

test('The window ends in the middle of the import, and nothing comes twice', async context => {
  context.mock.timers.enable({apis:['setTimeout']});
  const core = createListCore(),one = createWindow(core,{rows:shop});
  one.ask = async request => {
    const answer = await core.ask(request);
    if (request.path === '/list/imports') throw new Error('The window ended');
    return answer;
  };
  await one.connect();
  assert.deepEqual(one.kept.listed,[],'no row counts as shared');
  const again = one.again();
  await again.connect();
  assert.deepEqual(again.rows(),shop);
  assert.deepEqual(again.faults,[]);
});

test('A second window with the same IDs adds its own rows, and a chat that Core knows stays one', async () => {
  const core = createListCore(),one = createWindow(core,{rows:shop,drafts:{n2:'one'}});
  await one.connect();
  const other = createWindow(core,{rows:[row('p1',null,{name:'garden'}),row('n2','p1',{name:'trees',archived:true,archivedWith:'p1'}),row('n9','p1',{},'pay')],drafts:{n9:'two'}});
  await other.connect();
  await one.connect();
  assert.deepEqual(other.faults,[]);
  assert.deepEqual(one.names(),['p1','  n2','  n3','n4','garden','  trees']);
  assert.deepEqual(other.names(),one.names());
  const garden = other.rows().find(({fields}) => fields.name === 'garden'),trees = other.rows().find(({fields}) => fields.name === 'trees');
  assert.equal(garden.id,'p1','the window keeps its IDs');
  assert.equal(trees.fields.archivedWith,'p1');
  const [there,inside] = ['garden','trees'].map(name => one.rows().find(({fields}) => fields.name === name));
  assert.equal(inside.fields.archivedWith,there.id);
  assert.equal(one.texts.get('n2'),'one\ntwo');
});

test('A Core that keeps something else loses the import, and the window goes on alone', async context => {
  context.mock.timers.enable({apis:['setTimeout']});
  for (const spoil of [body => body.rows.pop(),body => {body.rows[0].fields.name = 'x'},body => body.rows.reverse(),body => {body.parts[0].value = 'x'}]) {
    const core = createListCore(),one = createWindow(core,{rows:shop,drafts:{n4:'hello'}});
    one.ask = request => {
      const spoiled = structuredClone(request);
      if (request.path === '/list/imports') spoil(spoiled.body);
      return core.ask(spoiled);
    };
    await one.connect();
    assert.equal(one.faults.length,1);
    assert.equal(one.shares(),false);
    assert.deepEqual(one.rows(),shop);
    assert.deepEqual((await core.ask({method:'GET',path:'/list?after=0'})).body.rows,[]);
  }
});

test('Half of an emoji in a name or a draft does not hold the list', async () => {
  const core = createListCore(),rows = [row('n1',null,{name:'Mugs \ud83d'})],one = createWindow(core,{rows,drafts:{n1:'\ude01 twelve'}});
  one.ask = request => {
    assert.ok(!/\\ud[89a-f]/i.test(JSON.stringify(request.body ?? null)),'Core cannot read this');
    return core.ask(request);
  };
  await one.connect();
  assert.deepEqual(one.faults,[]);
  assert.equal(one.shares(),true);
  await one.do({op:'set',id:'n1',fields:{name:'Plates \ud83d'}});
  assert.equal((await core.ask({method:'GET',path:'/list?after=0'})).body.rows[0].fields.name,'Plates \ufffd');
});
test('An older Core changes nothing, and the next one gets the list', async () => {
  const core = createListCore(),one = createWindow(core,{rows:shop});
  one.ask = async () => ({status:404,body:{}});
  await one.connect();
  assert.equal(one.shares(),false);
  assert.deepEqual(one.faults,[]);
  one.ask = core.ask;
  await one.news();
  assert.equal(one.shares(),true);
  assert.equal((await core.ask({method:'GET',path:'/list?after=0'})).body.rows.length,4);
});

test('What the user does during the import is not lost', async () => {
  const core = createListCore(),one = createWindow(core,{rows:shop});
  let first = true;
  one.ask = request => {
    if (request.path === '/list/imports' && first) {
      first = false;
      one.do({op:'set',id:'n4',fields:{name:'renamed'}},{op:'add',id:'n5',kind:'chat',parent:null,before:null,fields:{name:'n5'}},{op:'remove',id:'n3'});
    }
    return core.ask(request);
  };
  await one.connect();
  await one.connect();
  assert.deepEqual(one.names(),['p1','  n2','renamed','n5']);
  const next = createWindow(core);
  await next.connect();
  assert.deepEqual(next.names(),one.names());
});

test('After a return to an earlier version only its new rows are added, and what others deleted goes', async () => {
  const core = createListCore(),one = createWindow(core,{rows:shop}),other = createWindow(core);
  await one.connect();
  await other.connect();
  await other.do({op:'remove',id:'n4'},{op:'set',id:'n3',fields:{name:'other'}});
  const back = one.again({rows:[...one.rows(),row('n5','p1')]});
  await back.connect();
  assert.deepEqual(back.names(),['p1','  n2','  other','  n5']);
  await other.connect();
  assert.deepEqual(other.names(),back.names());
});

test('Without Core the window starts with its copy and sends its changes later', async context => {
  context.mock.timers.enable({apis:['setTimeout']});
  const core = createListCore(),one = createWindow(core,{rows:shop});
  await one.connect();
  const again = one.again();
  again.ask = async () => {throw new Error('Core does not run')};
  await again.connect();
  await again.do({op:'set',id:'n4',fields:{name:'offline'}});
  assert.equal(again.shares(),true);
  again.ask = core.ask;
  await again.news();
  await one.connect();
  assert.equal(one.rows().at(-1).fields.name,'offline');
});

test('A draft of a second app stays when the first one sent its own', async () => {
  const core = createListCore(),one = createWindow(core,{rows:[row('n1',null,{},'pay')],drafts:{n1:'sent'}});
  await one.connect();
  one.texts.set('n1',null);
  await one.do({op:'part',row:'n1',key:'draft',value:null});
  const other = createWindow(core,{rows:[row('n9',null,{},'pay')],drafts:{n9:'not sent'}});
  await other.connect();
  assert.equal(other.texts.get('n9'),'not sent');
  await one.news();
  assert.equal(one.texts.get('n1'),'not sent');
});

test('What the user does before the second try of an import is not lost', async context => {
  context.mock.timers.enable({apis:['setTimeout']});
  const core = createListCore(),one = createWindow(core,{rows:shop,drafts:{n4:'one'}});
  let hasImport = false;
  one.ask = async request => {
    if (hasImport) throw new Error('The connection broke');
    hasImport = request.path === '/list/imports';
    return core.ask(request);
  };
  await one.connect();
  one.texts.set('n4','one two');
  one.do({op:'set',id:'n4',fields:{name:'Later'}},{op:'part',row:'n4',key:'draft',value:'one two'});
  await new Promise(resolve => setImmediate(resolve));
  one.ask = core.ask;
  await one.connect();
  const next = createWindow(core);
  await next.connect();
  assert.deepEqual(next.names(),['p1','  n2','  n3','Later']);
  assert.match(next.texts.get('n4'),/one two$/);
  assert.equal(one.names().at(-1),'Later');
});

test('A helper that only this window has comes in below a chat that Core knows', async () => {
  const core = createListCore(),one = createWindow(core,{rows:[row('n1',null,{},'pay')]});
  await one.connect();
  const other = createWindow(core,{rows:[row('n5',null,{},'pay'),row('n6','n5',{},'test')]});
  await other.connect();
  assert.deepEqual(other.faults,[]);
  await one.news();
  assert.deepEqual(one.names(),['n1','  n6']);
});

test('A list that Core refused is not sent again by this window', async () => {
  const core = createListCore(),one = createWindow(core,{rows:shop});
  let imports = 0;
  one.ask = async request => {
    const answer = await core.ask(request);
    if (request.path === '/list/imports') imports++;
    if (request.method === 'GET') for (const each of answer.body.rows) each.fields.name = 'other';
    return answer;
  };
  await one.connect();
  await one.news();
  assert.equal(imports,1);
  assert.deepEqual(one.rows(),shop);
});

test('A window without its copy keeps its rows when Core lost the list, and not those that were deleted', async () => {
  const core = createListCore(),one = createWindow(core,{rows:shop});
  await one.connect();
  const other = createWindow(core);
  await other.connect();
  await other.do({op:'remove',id:'n3'});
  const later = one.again({storage:createStorage()});
  await later.connect();
  assert.deepEqual(later.names(),['p1','  n2','n4']);
  core.lose();
  const last = later.again({storage:createStorage()});
  await last.connect();
  assert.deepEqual(last.names(),['p1','  n2','n4']);
  const next = createWindow(core);
  await next.connect();
  assert.deepEqual(next.names(),['p1','  n2','n4']);
});

test('A draft that changed while the window did not share is a change of this window', async () => {
  const core = createListCore(),one = createWindow(core,{rows:shop,drafts:{n4:'old'}});
  await one.connect();
  one.texts.set('n4','by an earlier version');
  const later = one.again({edited:[{op:'part',row:'n4',key:'draft',value:'by an earlier version',was:'old'}]});
  await later.connect();
  assert.match(later.texts.get('n4'),/by an earlier version/);
  const next = createWindow(core);
  await next.connect();
  assert.match(next.texts.get('n4'),/by an earlier version/);
});
/** The window ends after Core took its import and before it heard of it. */
async function broken(core, one) {
  one.ask = async request => {
    const answer = await core.ask(request);
    if (request.path === '/list/imports') one.ask = async () => {throw new Error('The connection broke')};
    if (request.path === '/list/imports') throw new Error('The connection broke');
    return answer;
  };
  await one.connect();
}
test('What others change between two tries of an import is no fault of it', async context => {
  context.mock.timers.enable({apis:['setTimeout']});
  for (const isSamePage of [true,false]) {
    const core = createListCore(),one = createWindow(core,{rows:shop});
    await broken(core,one);
    const other = createWindow(core);
    await other.connect();
    await other.do({op:'remove',id:'n3'});
    await other.do({op:'set',id:'n4',fields:{name:'Renamed'}},{op:'move',id:'n4',parent:'p1',before:'n2'});
    const next = isSamePage ? one : one.again();
    next.ask = core.ask;
    await next.connect();
    assert.deepEqual(next.faults,[]);
    assert.deepEqual(next.names(),['p1','  Renamed','  n2']);
  }
});
test('A second try of an import puts a new chat into its shared project', async context => {
  context.mock.timers.enable({apis:['setTimeout']});
  for (const isSamePage of [true,false]) {
    const core = createListCore(),first = createWindow(core,{rows:shop});
    await first.connect();
    const one = first.again({rows:[...shop,row('n9','p1')]});
    await broken(core,one);
    const next = isSamePage ? one : one.again();
    next.ask = core.ask;
    await next.connect();
    await first.news();
    for (const window of [next,first]) assert.deepEqual(window.names(),['p1','  n2','  n3','  n9','n4']);
    assert.equal(next.kept.own.brings,undefined);
  }
});
test('A new chat in a project that was deleted after a broken import does not hold the window', async context => {
  context.mock.timers.enable({apis:['setTimeout']});
  const core = createListCore(),one = createWindow(core,{rows:shop});
  await broken(core,one);
  const other = createWindow(core);
  await other.connect();
  await other.do({op:'remove',id:'p1'});
  const next = one.again({rows:[...shop.slice(0,3),row('n5','p1'),shop[3]]});
  await next.connect();
  assert.deepEqual(next.faults,[]);
  assert.deepEqual(next.names(),['n4','n5']);
});
