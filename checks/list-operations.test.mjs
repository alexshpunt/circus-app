// When the sidebar collects the changes of its tree, without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const createRows = createRequire(import.meta.url)('../src/list/rows.js');
const source = readFileSync(new URL('../src/sidebar/operations.js',import.meta.url),'utf8');

/** The sidebar with one chat. told: its operations as [name, fields of the change]. */
function sidebar() {
  const chat = {id:'a',type:'topic',name:'a',harness:'pi',children:[]},place = {model:'small'},told = [],errors = [];
  const state = {root:{children:[chat]}},shell = {sessionOf() {},placeOf:() => place};
  const parts = Function('require','state','shell','console',source + `
    startOperations();
    return {operation,operationLater,currentRows,follow(take) {takeOperation = take}};`)(() => createRows,state,shell,{error:(...error) => errors.push(error)});
  parts.follow(({name,changes}) => told.push([name,...changes.map(({fields}) => fields)]));
  return {...parts,chat,place,shell,told,errors};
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
