// Where the user speaks in the sound of the microphone. Run: node --test checks/turns.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { load } from './load-modules.mjs';

const {phrase,silence,breath,joined,HEARD} = createRequire(import.meta.url)('./lib/wav.cjs');
const createTurns = load('speech/turns'),{createDetector,FRAME} = load('speech/detector');
const seconds = samples => samples.length / HEARD;

function framesOf(sound) {
  return Array.from({length:Math.floor(sound.length / FRAME)},(_,i) => sound.slice(i * FRAME,(i + 1) * FRAME));
}
function listen(inPieces) {
  const events = [],{push,rest,cut} = createTurns({inPieces,began:() => events.push('began'),ended:samples => events.push(samples)});
  return {events,rest,cut,hear:(...parts) => framesOf(joined(parts)).forEach(push)};
}

test('the model gives the numbers of the library',() => {
  // From @fluidinference/fluidvad with the same model, for each tenth frame.
  const detect = createDetector(),found = framesOf(phrase()).map(detect);
  const expected = [0.017,0.975,0.999,1,0.998,1,1];
  expected.forEach((probability,i) => assert.ok(Math.abs(found[i * 10] - probability) < .05,`frame ${i * 10}: ${found[i * 10]} and not ${probability}`));
});

test('silence, clicks, breath and rumble start nothing, and speech after them does',() => {
  const {events,hear} = listen(),clicks = silence(2);
  clicks[8000] = .98;
  clicks[24000] = -.92;
  hear(silence(3),clicks,silence(1));
  for (let i = 0; i < 5; i++) hear(breath(.62),silence(.5));
  hear(silence(2).map((_,i) => .3 * Math.sin(2 * Math.PI * 45 * i / HEARD)),silence(1));
  // Speech from another room.
  hear(phrase().map(sample => sample * .004),silence(2));
  assert.deepEqual(events,[]);
  hear(phrase());
  assert.deepEqual(events,['began']);
});

test('a short pause stays inside a turn, and a long one ends it with the whole sound',() => {
  const {events,hear} = listen();
  hear(silence(1),phrase(),silence(.6),phrase());
  assert.deepEqual(events,['began']);
  hear(silence(2));
  assert.equal(events.length,2);
  const spoken = seconds(phrase()) * 2 + .6;
  assert.ok(seconds(events[1]) > spoken - .3 && seconds(events[1]) < spoken + .8,'the turn has ' + seconds(events[1]) + ' s');
  hear(phrase(),silence(2));
  assert.equal(events.length,4);
});

test('in pieces a short pause ends one already, and the rest has the sentence without its pause',() => {
  const {events,hear,rest} = listen(true);
  hear(silence(1),phrase(),silence(.7),phrase());
  assert.equal(events.filter(event => event === 'began').length,2);
  assert.equal(rest().length > 0,true);
  assert.equal(rest(),undefined);
  hear(silence(2));
  assert.equal(events.length,3);
});

test('a long talk without a long pause goes in pieces too',() => {
  const {events,hear} = listen(true),talk = Array.from({length:8},() => [phrase(),silence(.1)]).flat();
  hear(...talk);
  const lengths = events.filter(event => event !== 'began').map(seconds);
  assert.ok(lengths.length && lengths[0] > 10 && lengths[0] < 14,'the pieces have ' + lengths + ' s');
});

test('a mark parts the turn between two words, and nothing gets lost',() => {
  const {events,hear,cut,rest} = listen(),mark = () => events.push('mark');
  // While nobody speaks, the mark goes at once.
  cut(mark);
  assert.deepEqual(events,['mark']);
  // In the middle of a phrase it waits for the end of a word.
  hear(silence(1),phrase().slice(0,HEARD));
  cut(mark);
  const waited = events.length === 2;
  hear(phrase().slice(HEARD),silence(.3),phrase());
  assert.deepEqual(events.map(event => event.length === undefined || typeof event === 'string' ? event : 'words'),['mark','began','words','mark','began']);
  assert.ok(waited || seconds(events[2]) < 1.6,'the words before the mark have ' + seconds(events[2]) + ' s');
  const all = seconds(events[2]) + seconds(rest());
  assert.ok(Math.abs(all - seconds(phrase()) * 2 - .3) < .8,'the parts have ' + all + ' s');
});

test('a mark after a short pause and in a noise without a pause goes too',() => {
  const {events,hear,cut} = listen(),mark = () => events.push('mark');
  hear(silence(1),phrase(),silence(.4));
  cut(mark);
  assert.equal(events.at(-1),'mark');
  assert.equal(events.length,3);
  hear(silence(3));
  assert.equal(events.length,3,'silence after the mark became a turn');
  // Somebody speaks without an end.
  const endless = [],turns = createTurns({began() {},ended:samples => endless.push(samples),probabilityOf:() => 1}),loud = new Float32Array(FRAME).fill(.3);
  for (let i = 0; i < 100; i++) turns.push(loud);
  turns.cut(() => endless.push('mark'));
  for (let i = 0; i < 100; i++) turns.push(loud);
  assert.deepEqual([endless.length,endless[1]],[2,'mark']);
});
