// When the sidebar collects the changes of its tree, without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load-modules.mjs';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const createRows = createRequire(import.meta.url)('../src/list/rows.js');
const source = ['operations','chat-parts','shared-parts'].map(name => readFileSync(new URL(`../src/sidebar/${name}.js`,import.meta.url),'utf8')).join('\n');

/** The sidebar with one chat. told: its operations as [name, fields of the change]. */
function sidebar() {
  const chat = {id:'a',type:'topic',name:'a',harness:'pi',children:[]},place = {model:'small'},told = [],errors = [];
  const state = {root:{children:[chat]}},drafts = new Map(),comments = [],stored = {};
  const shell = {agents:{},sessionOf() {},placeOf:() => place,draftOf:({id}) => drafts.get(id),takeDraft:({id},draft) => drafts.set(id,draft),
    commentsOf:() => comments,takeComment(_, id, comment) {comments.splice(0,Infinity,...comments.filter(one => one.id !== id),...comment ? [comment] : [])}};
  const data = {all:() => Object.keys(stored).map(name => ({extension:'questions',name})),get:(_, name) => stored[name],onSet(run) {data.wrote = run},
    take(_, name, value) {value === undefined ? delete stored[name] : stored[name] = value;(data.taken ??= []).push(name)},
    tell(_, name) {(data.heard ??= []).push(name)}};
  const parts = Function('require','state','shell','console',source + `
    const get = id => state.root.children.find(item => item.id === id);
    startOperations();
    return {operation,operationLater,currentRows,takeParts,currentParts,follow(take) {[takeOperation,moreChanges] = [take,partChanges]},
      type(item) {editedChats.add(item);operationLater()}};`)(name => name === 'extensions/stored' ? data : load(name),state,shell,{error:(...error) => errors.push(error)});
  parts.follow(({name,changes}) => told.push([name,...changes.map(({fields}) => fields)]));
  return {...parts,state,chat,place,shell,drafts,comments,stored,data,told,errors};
}
const turn = () => new Promise(resolve => setImmediate(resolve));

test('Many changes of an agent are one comparison, a moment later', async context => {
  context.mock.timers.enable({apis:['setTimeout']});
  const {operationLater,place,told} = sidebar();
  for (const model of ['medium','large']) {
    place.model = model;
    operationLater();
  }
  await turn();
  assert.deepEqual(told,[]);
  context.mock.timers.tick(1000);
  assert.deepEqual(told,[['Update',{model:'large'}]]);
});

test('An action of the user does not take over what an agent changed before it', async () => {
  const {operation,operationLater,chat,place,told} = sidebar();
  place.model = 'large';
  operationLater();
  operation('Rename');
  chat.name = 'b';
  await turn();
  assert.deepEqual(told,[['Update',{model:'large'}],['Rename',{name:'b'}]]);
});

test('A comparison that fails does not stop the window, and the next one has the change', async () => {
  const {operation,chat,shell,told,errors} = sidebar(),{placeOf} = shell;
  shell.placeOf = () => {throw new Error('no place')};
  operation('Rename');
  chat.name = 'b';
  await turn();
  assert.equal(errors.length,1);
  shell.placeOf = placeOf;
  operation();
  await turn();
  assert.deepEqual(told,[['Update',{name:'b'}]]);
});

test('A new chat with a draft is in the list, and its files stay in the window', async context => {
  context.mock.timers.enable({apis:['setTimeout']});
  const {type,state,drafts,follow} = sidebar(),operations = [];
  const fresh = {id:'new',type:'topic',name:'New chat',harness:null,children:[]},file = {type:'image',attrs:{src:'attachment:1'}};
  state.root.children.push(fresh);
  follow(({changes}) => operations.push(changes));
  drafts.set('new',{text:'',attached:['attachment:1'],refs:[]});
  type(fresh);
  context.mock.timers.tick(1000);
  assert.deepEqual(operations,[]);
  drafts.set('new',{text:'hello',rich:true,quoted:{type:'doc',content:[{type:'paragraph',content:[file]}]},attached:[],refs:[]});
  type(fresh);
  context.mock.timers.tick(1000);
  const value = {text:'hello',rich:true,quoted:{type:'doc',content:[{type:'paragraph',content:[]}]}};
  assert.deepEqual(operations[0].map(({op,row,value}) => [op,row,value]),[['add',undefined,undefined],['part','new',value]]);
  assert.equal(operations[0][0].fields.name,'New chat');
});

test('A draft from another window is no change of this one', async context => {
  context.mock.timers.enable({apis:['setTimeout']});
  const {type,chat,drafts,takeParts,told} = sidebar();
  takeParts([{row:'a',key:'draft',value:{text:'hello',rich:true}}]);
  assert.equal(drafts.get('a').text,'hello');
  // This window shows it on one line.
  drafts.set('a',{text:'hello',rich:false});
  type(chat);
  context.mock.timers.tick(1000);
  assert.deepEqual(told,[]);
});

/** Ends the wait for more changes of the parts. */
const sent = window => {
  window.operation('Edit');
  return turn();
};
/** What this window sent, for another one that has the chat under the ID `row`. */
const partsFor = (row, {own}) => own.flatMap(({changes}) => changes).filter(({op}) => op === 'part').map(({key,value}) => ({row,key,value}));

test('A comment goes without its picture, which is a part of its own', async () => {
  const one = sidebar(),two = sidebar(),url = 'data:image/png;base64,' + 'A'.repeat(500000);
  one.follow(operation => (one.own ??= []).push(operation));
  one.comments.push({id:'c1',artifact:'/a.html',comment:'Too dark',anchor:{shot:{id:'s1',url}}});
  one.type(one.chat);
  await sent(one);
  const parts = partsFor('a',one);
  assert.deepEqual(parts.map(({key}) => key.split('/')[0]).sort(),['comment','picture']);
  // The picture can come later than the comment.
  for (const part of parts.toSorted((a, b) => a.key.localeCompare(b.key))) two.takeParts([part]);
  assert.deepEqual(two.comments,one.comments);
  one.own = [];
  one.comments[0].comment = 'Too bright';
  one.type(one.chat);
  await sent(one);
  assert.ok(JSON.stringify(one.own).length < 1000,'the picture went again');
  two.takeParts(partsFor('a',one));
  assert.deepEqual(two.comments,one.comments);
  one.own = [];
  one.comments.pop();
  one.type(one.chat);
  await sent(one);
  assert.deepEqual(one.own[0].changes.map(({value}) => value),[null,null]);
  two.takeParts(partsFor('a',one));
  assert.deepEqual(two.comments,[]);
});
test('A window keeps the comments that it could not show', async () => {
  const one = sidebar();
  one.follow(operation => (one.own ??= []).push(operation));
  one.takeParts([{row:'a',key:'comment/c1',value:{id:'c1',artifact:'/a.html',anchor:{shot:{id:'s1',picture:'picture/gone'}}}}]);
  one.type(one.chat);
  await sent(one);
  assert.deepEqual([one.comments,one.own],[[],undefined]);
});
test('Data of an extension with the ID of a chat in its name follows the chat', async () => {
  const one = sidebar(),two = sidebar();
  two.chat.id = 'b';
  one.follow(operation => (one.own ??= []).push(operation));
  one.stored['["cleared","a"]'] = ['q1'];
  one.stored['["cleared","none"]'] = ['q2'];
  one.data.wrote('questions','["cleared","a"]');
  one.stored.width = 3;
  one.data.wrote('questions','width');
  await sent(one);
  two.takeParts(partsFor('b',one));
  assert.deepEqual(two.stored,{'["cleared","b"]':['q1']});
  delete one.stored['["cleared","a"]'];
  one.own = [];
  one.data.wrote('questions','["cleared","a"]');
  await sent(one);
  two.takeParts(partsFor('b',one));
  assert.deepEqual(two.stored,{});
});
test('News that are older than the stored data of an extension do not go over it', () => {
  const one = sidebar(),name = '["cleared","a"]',part = value => [{row:'a',key:'extension/questions/["cleared",null]',value}];
  one.stored[name] = ['q1'];
  one.currentParts();
  // Another window of this app writes to the same storage.
  one.stored[name] = ['q1','q2','q3'];
  one.takeParts(part(['q1','q2']));
  assert.deepEqual(one.stored[name],['q1','q2','q3']);
  assert.deepEqual(one.data.heard,[name]);
  one.takeParts(part(['q1','q2','q3']));
  one.takeParts(part(['q4']));
  assert.deepEqual(one.stored[name],['q4']);
});
test('The first data of an extension that another window of this app makes for a chat stay too', () => {
  const one = sidebar(),name = '["cleared","a"]';
  one.currentParts();
  one.stored[name] = ['q1','q2'];
  one.takeParts([{row:'a',key:'extension/questions/["cleared",null]',value:['q1']}]);
  assert.deepEqual(one.stored[name],['q1','q2']);
});
