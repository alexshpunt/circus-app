// The order of the graph of tasks and the room that cards make for each other.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import test from 'node:test';

const {arrange,place,move,makeRoom} = createRequire(import.meta.url)('../src/tasks/graph-order.js');
const node = (key, inside = []) => ({key,inside,width:216,height:72});
const allIn = one => [one,...one.inside.flatMap(allIn)];
const crossings = nodes => nodes.flatMap((a, at) => nodes.slice(at + 1).filter(b => a.toX < b.toX + b.width && b.toX < a.toX + a.width && a.toY < b.toY + b.height && b.toY < a.toY + a.height).map(b => a.key + ' on ' + b.key));
const placesOf = nodes => nodes.map(({key,toX,toY}) => [key,toX,toY]);
const sheet = () => {
  const epic = node('epic',[node('a'),node('b'),node('c')]),roots = [node('one',[epic,node('d')]),node('two',Array.from({length:12},(_, at) => node('t' + at)))];
  place(roots,[{from:'a',to:'b'},{from:'b',to:'d'}],{width:1200,height:800});
  return {roots,epic,nodes:roots.flatMap(allIn),of:key => roots.flatMap(allIn).find(one => one.key === key)};
};

test('what waits stands in a later column, and what has no link stands apart',() => {
  assert.deepEqual(arrange(['c','b','a','x'],[{from:'a',to:'b'},{from:'b',to:'c'},{from:'a',to:'c'}]),{chains:[[['a'],['b'],['c']]],loose:['x']});
});

test('a circle keeps all its tasks',() => {
  assert.deepEqual(arrange(['a','b'],[{from:'a',to:'b'},{from:'b',to:'a'}]).chains,[[['a'],['b']]]);
});

test('the order has no card on another one, and what waits for a task of an epic stands behind the epic',() => {
  const {nodes,of} = sheet();
  assert.deepEqual(crossings(nodes),[]);
  assert.ok(of('b').toX > of('a').toX + 216);
  assert.ok(of('d').toX > of('b').toX + 216);
});

test('a moved card takes along what belongs to it',() => {
  const {roots,of} = sheet(),before = [of('epic').toX,of('a').toX,of('b').toY,of('d').toX];
  move(roots,new Map([['epic',{x:120,y:36}],['b',{x:0,y:12}]]));
  assert.deepEqual([of('epic').toX,of('a').toX,of('b').toY,of('d').toX],[before[0] + 120,before[1] + 120,before[2] + 48,before[3]]);
  assert.equal(of('b').home.y,before[2] + 36);
});

test('at each place of a card the others make room, and the card stays where the user holds it',() => {
  for (let x = -600; x <= 600; x += 60) for (let y = -600; y <= 600; y += 60) {
    const {roots,nodes,of} = sheet(),card = of('t5');
    move(roots,new Map([['t5',{x,y}]]));
    const wanted = [card.toX,card.toY];
    makeRoom([card],nodes.filter(one => one !== card));
    assert.deepEqual(crossings(nodes),[],`moved by ${x}, ${y}`);
    assert.deepEqual([card.toX,card.toY],wanted);
  }
});

test('a card without a neighbor in its way moves no other one',() => {
  const {roots,nodes,of} = sheet(),card = of('t11');
  move(roots,new Map([['t11',{x:2400,y:0}]]));
  const before = placesOf(nodes);
  makeRoom([card],nodes.filter(one => one !== card));
  assert.deepEqual(placesOf(nodes),before);
});
