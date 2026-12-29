// When the sidebar collects the changes of its tree, without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const createRows = createRequire(import.meta.url)('../src/list/rows.js');
const source = ['operations','shared-parts'].map(name => readFileSync(new URL(`../src/sidebar/${name}.js`,import.meta.url),'utf8')).join('\n');

/** The sidebar with one chat. told: its operations as [name, fields of the change]. */
function sidebar() {
  const chat = {id:'a',type:'topic',name:'a',harness:'pi',children:[]},place = {model:'small'},told = [],errors = [];
  const state = {root:{children:[chat]}},drafts = new Map();
  const shell = {agents:{},sessionOf() {},placeOf:() => place,draftOf:({id}) => drafts.get(id),takeDraft:({id},draft) => drafts.set(id,draft)};
  const parts = Function('require','state','shell','console',source + `
    const get = id => state.root.children.find(item => item.id === id);
    startOperations();
    return {operation,operationLater,currentRows,takeParts,currentParts,follow(take) {takeOperation = take},
      type(item) {changedChats.add(item);operationLater()}};`)(() => createRows,state,shell,{error:(...error) => errors.push(error)});
  parts.follow(({name,changes}) => told.push([name,...changes.map(({fields}) => fields)]));
  return {...parts,state,chat,place,shell,drafts,told,errors};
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
