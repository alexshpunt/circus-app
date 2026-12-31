// Two windows with the same list, against a stand-in for Circus Core and without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createListCore } from './lib/list-core.mjs';
import { load } from './load-modules.mjs';

const createClient = load('list/client'),createCopy = load('list/copy'),createRows = load('list/rows');

/** The storage of a browser: only texts, and `length` with `key()`. */
function createStorage() {
  const all = new Map();
  return {
    written:0,
    get length() {return all.size},
    key:at => [...all.keys()][at] ?? null,
    getItem:key => all.get(key) ?? null,
    setItem(key, text) {
      this.written += text.length;
      all.set(key,text);
    },
    removeItem:key => all.delete(key)
  };
}
const identityOf = session => JSON.stringify(['','pi',session]);
const chat = (id, parent = null, fields = {}, session) => ({id,kind:'chat',parent,fields:{name:id,...fields},...(session && {identity:identityOf(session)})});

/** A window with its rows and texts. link.off: Core does not run. link.sent: the requests. */
function createWindow(core, {storage = createStorage(),name = randomUUID(),pairs,rows = [],parts = []} = {}) {
  const tree = createRows(),texts = new Map(),link = {off:false,sent:[]},faults = [],bases = [],own = {pairs};
  const copy = createCopy({storage,window:name,fault:(...fault) => faults.push(fault)});
  const client = createClient({copy,pairs,newId:randomUUID,
    keepPairs(pairs) {own.pairs = pairs},
    async ask(request) {
      link.sent.push(request);
      if (link.off) throw new Error('Core does not run');
      const answer = await core.ask(request);
      if (link.losesAnswer) {
        link.losesAnswer = false;
        throw new Error('The connection broke');
      }
      return answer;
    },
    show({changes,parts}) {
      tree.apply(changes);
      for (const {row,key,value} of parts) texts.set(row+' '+key,value);
    },
    merge({own,other,base}) {
      bases.push(base);
      return [other,own].filter(Boolean).join('\n');
    },
    fault:(...fault) => faults.push(fault)
  });
  tree.compare(rows);
  for (const {row,key,value} of parts) texts.set(row+' '+key,value);
  return {client,tree,texts,link,storage,name,faults,bases,copy,own,
    open:() => client.open({rows,parts}),
    /** The user does it here. */
    do(name, ...changes) {
      tree.apply(changes);
      for (const {op,row,key,value} of changes) if (op === 'part') texts.set(row+' '+key,value);
      client.change({name,changes});
      return client.refresh();
    },
    names:() => tree.all().map(({parent,fields}) => (parent ? '  ' : '') + fields.name)
  };
}
const add = (id, more = {}) => ({op:'add',id,kind:'chat',parent:null,before:null,fields:{name:id},...more});
const draft = (row, value) => ({op:'part',row,key:'draft',value});

/** Two open windows with the chats a, b and c. */
async function two() {
  const core = createListCore(),one = createWindow(core),other = createWindow(core);
  await one.open();
  await one.do('New',add('a'),add('b'),add('c'));
  await other.open();
  return {core,one,other};
}

test('Each change of one window comes to the other', async () => {
  const {one,other} = await two();
  assert.deepEqual(other.names(),['a','b','c']);
  await one.do('Rename',{op:'set',id:'a',fields:{name:'first'}});
  await one.do('Move',{op:'move',id:'c',parent:null,before:'a'});
  await one.do('Delete',{op:'remove',id:'b'});
  await other.client.refresh();
  assert.deepEqual(other.names(),['c','first']);
  await other.do('Rename',{op:'set',id:'c',fields:{name:'last'}});
  await one.client.refresh();
  assert.deepEqual(one.names(),['last','first']);
});

test('Changes without Core outlive the window, and Core gets each of them once', async context => {
  context.mock.timers.enable({apis:['setTimeout']});
  const {core,one,other} = await two();
  one.link.off = true;
  await one.do('Rename',{op:'set',id:'a',fields:{name:'offline'}});
  await one.do('New',add('d'));
  const again = createWindow(core,{storage:one.storage,name:one.name});
  again.link.losesAnswer = true;
  await again.open();
  assert.deepEqual(again.names(),['offline','b','c','d'],'the copy shows the list before Core answers');
  await again.client.refresh();
  assert.deepEqual(again.copy.queue(),[]);
  await other.client.refresh();
  assert.deepEqual(other.names(),['offline','b','c','d']);
});

test('Another window sends what a closed one could not send', async context => {
  context.mock.timers.enable({apis:['setTimeout']});
  const {core,one} = await two();
  one.link.off = true;
  await one.do('Rename',{op:'set',id:'a',fields:{name:'offline'}});
  const next = createWindow(core,{storage:one.storage});
  await next.open();
  assert.deepEqual(next.names(),['offline','b','c']);
  assert.deepEqual(createCopy({storage:one.storage,window:one.name}).queue(),[]);
});

test('A change that Core refuses does not hold the next ones', async () => {
  const {core,one,other} = await two(),{ask} = core;
  core.ask = async request => request.body?.name === 'Broken' ? {status:400,body:{error:'no such change'}} : ask(request);
  await one.do('Broken',{op:'set',id:'a',fields:{name:'x'}});
  await one.do('Rename',{op:'set',id:'b',fields:{name:'y'}});
  await other.client.refresh();
  assert.deepEqual(other.names(),['a','y','c']);
  assert.deepEqual(one.names(),['a','y','c'],'the window shows what Core has');
  assert.equal(one.faults.length,1);
});

test('A field that the window changed for itself stays when others change the row', async () => {
  const {one,other} = await two();
  await one.do('Model',{op:'set',id:'a',fields:{model:'large'}});
  await other.client.refresh();
  other.tree.apply([{op:'set',id:'a',fields:{model:null}}]);
  await one.do('Rename',{op:'set',id:'a',fields:{name:'first'}});
  await other.client.refresh();
  assert.deepEqual(other.tree.all()[0].fields,{name:'first'});
  await one.do('Model',{op:'set',id:'a',fields:{model:null}});
  await other.do('Model',{op:'set',id:'a',fields:{model:'small'}});
  await one.client.refresh();
  assert.equal(one.tree.all()[0].fields.model,'small');
});

test('The same helper in both windows is one row, and later changes find it', async () => {
  const {core,one,other} = await two(),identity = identityOf('helper');
  one.client.change({name:'Update',changes:[add('h1',{parent:'a',identity})]});
  other.tree.apply([add('h2',{parent:'a',identity})]);
  other.client.change({name:'Update',changes:[add('h2',{parent:'a',identity})]});
  other.tree.apply([{op:'set',id:'h2',fields:{name:'helper'}}]);
  other.client.change({name:'Rename',changes:[{op:'set',id:'h2',fields:{name:'helper'}}]});
  one.tree.apply([add('h1',{parent:'a',identity})]);
  await one.client.refresh();
  await other.client.refresh();
  await one.client.refresh();
  assert.deepEqual(one.names(),['a','  helper','b','c']);
  assert.deepEqual(other.names(),['a','  helper','b','c']);
  assert.ok(other.tree.has('h2'),'the open window keeps its ID');
  assert.deepEqual(other.own.pairs,[['h2','h1']]);
  const again = createWindow(core,{storage:other.storage,name:other.name,pairs:other.own.pairs,rows:other.tree.all()});
  await again.open();
  assert.deepEqual(again.names(),['a','  helper','b','c']);
});

test('The first message of the same new chat in both windows makes two chats', async context => {
  context.mock.timers.enable({apis:['setTimeout']});
  const {one,other} = await two(),message = session => ({op:'set',id:'a',fields:{session,name:session},identity:identityOf(session)});
  other.link.off = true;
  await other.do('Update',message('second'));
  await one.do('Update',message('first'));
  other.link.off = false;
  await other.client.refresh();
  await one.client.refresh();
  assert.deepEqual(one.names().sort(),['b','c','first','second']);
  assert.deepEqual(other.names().sort(),['b','c','first','second']);
  assert.equal(other.tree.all().find(({id}) => id === 'a').fields.session,'second','the open chat keeps its session');
  assert.equal(one.tree.all().find(({id}) => id === 'a').fields.session,'first');
});

test('A new first message in one window changes the session of the row in the other', async () => {
  const {one,other} = await two();
  await one.do('Update',{op:'set',id:'a',fields:{session:'old'},identity:identityOf('old')});
  await one.do('Update',{op:'set',id:'a',fields:{session:'new'},identity:identityOf('new')});
  await other.client.refresh();
  assert.equal(other.tree.all()[0].fields.session,'new');
  assert.equal(other.names().length,3);
});

test('A draft comes to the other window, and two drafts become one text', async context => {
  context.mock.timers.enable({apis:['setTimeout']});
  const {one,other} = await two();
  await one.do('Draft',draft('a','hello'));
  await other.client.refresh();
  assert.equal(other.texts.get('a draft'),'hello');
  other.link.off = true;
  await other.do('Draft',draft('a','hello from two'));
  await other.do('Draft',draft('a','hello from two windows'));
  await one.do('Draft',draft('a','hello from one'));
  other.link.off = false;
  await other.client.refresh();
  await one.client.refresh();
  for (const window of [one,other]) assert.equal(window.texts.get('a draft'),'hello from one\nhello from two windows');
  assert.deepEqual(other.bases,['hello'],'both began from this text');
});

test('Fast typing never meets itself', async () => {
  const {one,other} = await two();
  const sent = ['h','he','hel','hell','hello'].map(text => one.do('Draft',draft('a',text)));
  await Promise.all(sent);
  assert.equal(one.texts.get('a draft'),'hello');
  await one.do('Draft',draft('a',''));
  await one.do('Draft',draft('a','next'));
  await other.client.refresh();
  assert.equal(other.texts.get('a draft'),'next');
  assert.equal(one.texts.get('a draft'),'next');
});

test('A key while Core gets the next change begins from the text before it', async () => {
  const {core,one,other} = await two(),{ask} = core;
  await one.do('Draft',draft('a','h'));
  core.ask = async request => {
    if (request.body?.name === 'Rename') one.do('Draft',draft('a','hel'));
    return ask(request);
  };
  one.do('Draft',draft('a','he'));
  await one.do('Rename',{op:'set',id:'b',fields:{name:'second'}});
  await other.client.refresh();
  assert.equal(other.texts.get('a draft'),'hel');
});

test('A field that is empty in one window is empty in the other', async () => {
  const {one,other} = await two();
  await one.do('Archive',{op:'set',id:'a',fields:{archived:true}});
  await other.client.refresh();
  assert.equal(other.tree.all()[0].fields.archived,true);
  await one.do('Restore',{op:'set',id:'a',fields:{archived:null}});
  await other.client.refresh();
  assert.deepEqual(other.tree.all()[0].fields,{name:'a'});
});

test('A slower window does not take the shared copy back', async context => {
  context.mock.timers.enable({apis:['setTimeout']});
  const {core,one} = await two(),slow = createWindow(core,{storage:one.storage}),{ask} = core;
  await slow.open();
  await one.do('Rename',{op:'set',id:'c',fields:{name:'last'}});
  let release;
  core.ask = async request => {
    const answer = await ask(request);
    core.ask = ask;
    await new Promise(resolve => {release = resolve});
    return answer;
  };
  const late = slow.do('Rename',{op:'set',id:'a',fields:{name:'first'}});
  await new Promise(resolve => setImmediate(resolve));
  await one.do('Delete',{op:'remove',id:'c'});
  // The window ends with the old answer.
  slow.link.off = true;
  release();
  await late;
  const {about,rows} = createCopy({storage:one.storage,window:'x'});
  assert.equal(about().rev,core.about.rev);
  assert.deepEqual(rows().map(({id}) => id).sort(),['a','b']);
});

test('A list that Core lost comes back from the windows', async () => {
  const {core,one,other} = await two(),kept = core.keep();
  await one.do('New',add('d'),draft('d','text'));
  await one.do('Delete',{op:'remove',id:'b'});
  await other.client.refresh();
  for (const state of [undefined,kept]) {
    core.lose(state);
    await Promise.all([one.client.refresh(),other.client.refresh()]);
    await one.client.refresh();
    const rows = ['a','c','d'];
    // The older backup still has the chat that the user deleted after it.
    if (state) rows.push('b');
    for (const window of [one,other]) {
      assert.deepEqual(window.names().sort(),rows.toSorted());
      assert.equal(window.texts.get('d draft'),'text');
      assert.deepEqual(window.faults,[]);
    }
  }
});

test('A list of another Core keeps its rows and gets those of the window', async () => {
  const {one} = await two(),far = createListCore(),there = createWindow(far);
  await there.open();
  await there.do('New',add('x'));
  const moved = createWindow(far,{storage:one.storage,name:one.name,rows:one.tree.all()});
  await moved.open();
  assert.deepEqual(moved.names().sort(),['a','b','c','x']);
});

test('A move writes and sends only its row', async () => {
  const {one} = await two();
  await one.do('Comment',{op:'part',row:'b',key:'comment/1',value:'x'.repeat(510_000)});
  one.storage.written = 0;
  one.link.sent = [];
  await one.do('Move',{op:'move',id:'c',parent:null,before:'a'});
  assert.ok(one.storage.written < 2000,`${one.storage.written} characters stored`);
  assert.ok(JSON.stringify(one.link.sent).length < 2000);
});

test('A full storage does not stop the list', async () => {
  const {one,other} = await two(),{setItem} = one.storage;
  one.storage.setItem = () => {throw new Error('full')};
  await one.do('Rename',{op:'set',id:'a',fields:{name:'first'}});
  one.storage.setItem = setItem;
  await other.client.refresh();
  assert.deepEqual(other.names(),['first','b','c']);
  assert.ok(one.faults.length);
  assert.equal(createCopy({storage:one.storage,window:'x'}).about(),null,'half of a copy does not count');
});

test('All that the user typed in a window that closed without Core arrives', async context => {
  context.mock.timers.enable({apis:['setTimeout']});
  const {core,one,other} = await two();
  one.link.off = true;
  for (const text of ['one','one two','one two three']) await one.do('Update',draft('a',text));
  await other.do('Update',draft('a','other'));
  const next = createWindow(core,{storage:one.storage});
  await next.open();
  assert.equal(next.texts.get('a draft'),'other\none two three');
  await other.client.refresh();
  assert.equal(other.texts.get('a draft'),'other\none two three');
  assert.deepEqual(next.copy.queue(),[]);
});

test('An older whole answer leaves no gap in the stored copy', async () => {
  const {core,one} = await two(),{ask} = core;
  // A window that starts gets its first answer late.
  const late = createWindow(core,{storage:one.storage}),old = (await ask({method:'GET',path:'/list?after=0'})).body;
  await one.do('Rename',{op:'set',id:'a',fields:{name:'new'}});
  late.copy.take(old,true);
  await one.do('Rename',{op:'set',id:'b',fields:{name:'newer'}});
  const {about,rows} = createCopy({storage:one.storage,window:'x'});
  assert.equal(about().rev,core.about.rev);
  assert.deepEqual(rows().map(({fields}) => fields.name).sort(),['c','new','newer']);
});

test('News that the stored copy does not reach replace it as a whole', async () => {
  const {core,one} = await two(),old = (await core.ask({method:'GET',path:'/list?after=0'})).body;
  await one.do('Rename',{op:'set',id:'a',fields:{name:'new'}});
  one.storage.setItem('circus.list/copy/about',JSON.stringify({list:old.list,generation:old.generation,rev:old.rev}));
  one.storage.setItem('circus.list/copy/row/a',JSON.stringify(old.rows.find(({id}) => id === 'a')));
  await one.do('Rename',{op:'set',id:'b',fields:{name:'newer'}});
  assert.deepEqual(createCopy({storage:one.storage,window:'x'}).rows().map(({fields}) => fields.name).sort(),['c','new','newer']);
});

test('A full storage gives the place of the copy to the changes', async context => {
  context.mock.timers.enable({apis:['setTimeout']});
  const {one} = await two(),{storage} = one,{setItem} = storage;
  one.link.off = true;
  const isCopyThere = () => storage.getItem('circus.list/copy/about') !== null;
  storage.setItem = function (key, text) {
    if (isCopyThere()) throw new Error('The storage is full');
    return setItem.call(this,key,text);
  };
  one.client.change({name:'Rename',changes:[{op:'set',id:'a',fields:{name:'kept'}}]});
  storage.setItem = setItem;
  assert.equal(createCopy({storage,window:one.name}).queue().length,1);
  assert.deepEqual(one.faults,[]);
});

test('A chat that was deleted before its first message went out does not take that of the other window along', async context => {
  context.mock.timers.enable({apis:['setTimeout']});
  const {core,one,other} = await two();
  one.link.off = true;
  await one.do('Start',{op:'set',id:'a',identity:identityOf('mine'),fields:{}});
  await one.do('Delete',{op:'remove',id:'a'});
  await other.do('Start',{op:'set',id:'a',identity:identityOf('theirs'),fields:{}});
  await other.do('Rename',{op:'set',id:'b',fields:{name:'seen'}});
  one.link.off = false;
  await one.client.refresh();
  assert.deepEqual(one.names(),['a','seen','c']);
  assert.deepEqual(other.names(),['a','seen','c']);
  assert.deepEqual(one.copy.queue(),[]);
  assert.equal(core.about.rev,one.copy.about().rev);
});
test('A window that takes over the draft of a closed one keeps its own', async context => {
  context.mock.timers.enable({apis:['setTimeout']});
  for (const types of [false,true]) {
    const {core,one,other} = await two();
    one.link.off = other.link.off = true;
    await one.do('Update',draft('a','text of A'));
    await other.do('Update',draft('a','text of B'));
    // Both are windows of one app.
    for (let at = 0;at < one.storage.length;at++) {
      const key = one.storage.key(at);
      if (key.startsWith('circus.list/queue/')) other.storage.setItem(key,one.storage.getItem(key));
    }
    const again = createWindow(core,{storage:other.storage,name:other.name,rows:other.tree.all(),parts:[{row:'a',key:'draft',value:'text of B'}]});
    again.link.off = true;
    await again.open();
    const seen = again.texts.get('a draft');
    assert.match(seen,/text of A/);
    assert.match(seen,/text of B/);
    if (types) await again.do('Update',draft('a',seen + '!'));
    again.link.off = false;
    await again.client.refresh();
    const kept = core.keep().parts.get(JSON.stringify(['a','draft'])).value;
    assert.match(kept,/text of A/);
    assert.match(kept,/text of B/);
    assert.equal(kept.endsWith('!'),types);
    assert.deepEqual(again.copy.queue(),[]);
  }
});
test('After two first messages each window goes on with its own chat', async context => {
  context.mock.timers.enable({apis:['setTimeout']});
  const {one,other} = await two(),message = session => ({op:'set',id:'a',fields:{session,name:session},identity:identityOf(session)});
  other.link.off = true;
  await other.do('Update',message('second'));
  await other.do('Rename',{op:'set',id:'a',fields:{name:'renamed'}},draft('a','of the second'));
  await one.do('Update',message('first'),draft('a','of the first'));
  other.link.off = false;
  await other.client.refresh();
  await one.client.refresh();
  for (const window of [one,other]) assert.deepEqual(window.names().sort(),['b','c','first','renamed']);
  assert.equal(one.texts.get('a draft'),'of the first');
  assert.equal(other.texts.get('a draft'),'of the second');
});
test('A draft that waits while its chat gets a row of its own stays whole', async context => {
  context.mock.timers.enable({apis:['setTimeout']});
  const {core,one,other} = await two(),message = session => ({op:'set',id:'a',fields:{session},identity:identityOf(session)});
  await one.do('Update',draft('a','draft'));
  await other.client.refresh();
  other.link.off = true;
  other.bases.length = 0;
  await other.do('Update',message('second'));
  await other.do('Update',draft('a','draft of B'));
  await one.do('Update',message('first'));
  other.link.off = false;
  await other.client.refresh();
  assert.deepEqual([...core.keep().parts.values()].map(({value}) => value).sort(),['draft','draft of B']);
  assert.deepEqual(other.bases,[],'nothing to join');
});
test('The comments and pictures of a chat go along when it gets a row of its own', async context => {
  context.mock.timers.enable({apis:['setTimeout']});
  const {core,one,other} = await two(),message = session => ({op:'set',id:'a',fields:{session},identity:identityOf(session)});
  await one.do('Update',{op:'part',row:'a',key:'comment/1',value:{text:'Which price?'}},draft('a','draft'));
  await other.client.refresh();
  other.link.off = true;
  await other.do('Update',message('second'),draft('a',null));
  await one.do('Update',message('first'));
  other.link.off = false;
  await other.client.refresh();
  await one.client.refresh();
  const {rows,parts} = (await core.ask({method:'GET',path:'/list?after=0'})).body;
  const partsOf = session => Object.fromEntries(parts.filter(({row,value}) => value !== null && rows.find(({id}) => id === row).identity === identityOf(session)).map(({key,value}) => [key,value]));
  assert.deepEqual(partsOf('first'),{'comment/1':{text:'Which price?'},draft:'draft'});
  assert.deepEqual(partsOf('second'),{'comment/1':{text:'Which price?'}});
  await other.do('Update',{op:'part',row:'a',key:'comment/1',value:{text:'Which price now?'}});
  assert.deepEqual(other.bases,[],'the next change begins from the own comment');
  assert.deepEqual(other.copy.queue(),[]);
});
test('Two chats that get rows of their own in one operation keep their own comments', async context => {
  context.mock.timers.enable({apis:['setTimeout']});
  const {core,one,other} = await two(),comment = (row, text) => ({op:'part',row,key:'comment/1',value:text});
  const start = (id, session) => ({op:'set',id,fields:{session},identity:identityOf(session)});
  await one.do('Update',comment('a','on a'),comment('b','on b'));
  await other.client.refresh();
  other.link.off = true;
  await other.do('Update',start('a','a two'),start('b','b two'),comment('a','a changed'),comment('b','b changed'));
  await one.do('Update',start('a','a one'),start('b','b one'));
  other.link.off = false;
  await other.client.refresh();
  const {rows,parts} = (await core.ask({method:'GET',path:'/list?after=0'})).body;
  const has = Object.fromEntries(parts.map(({row,value}) => [rows.find(({id}) => id === row).fields.session,value]));
  assert.deepEqual(has,{'a one':'on a','b one':'on b','a two':'a changed','b two':'b changed'});
});
test('A chat that begins with the ID of a deleted one gets a row of its own', async () => {
  const {core,one,other} = await two();
  await other.do('Delete',{op:'remove',id:'a'});
  // The window is from before the chat got its first message, so it shows the chat still empty.
  const old = createWindow(core,{storage:createStorage()});
  await old.open();
  old.link.off = true;
  await old.do('Send',add('a',{fields:{name:'again'},identity:identityOf('new')}),draft('a','one'));
  await old.do('Rename',{op:'set',id:'a',fields:{name:'renamed'}},draft('a','one more'));
  old.link.off = false;
  await old.client.refresh();
  await one.client.refresh();
  assert.deepEqual(old.names(),['b','c','renamed']);
  assert.ok(old.tree.has('a'),'the open page keeps its ID');
  assert.deepEqual(one.names(),['b','c','renamed']);
  assert.equal([...one.texts.values()].at(-1),'one more');
  assert.deepEqual(old.copy.queue(),[]);
  assert.deepEqual(old.faults.concat(old.bases),[]);
  await old.do('Rename',{op:'set',id:'a',fields:{name:'last'}});
  await one.client.refresh();
  assert.deepEqual(one.names(),['b','c','last']);
});
