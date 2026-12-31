// The clown never jumps from one pose to another, whatever the agent does and when it does it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const createMotion = createRequire(import.meta.url)('../src/clown-figure/motion.js');
const FRAME = 1 / 60;
// The largest way in one picture, in units of the drawing, which is 158 high. A fall and a leap are the fastest movements.
const FASTEST = {x:2.5,y:7.5,tilt:8,near:11,far:11,left:7,right:7,ball:1.5,air:.08,stretch:.08,open:.2,mouth:.2,hat:3,away:.2};
const parts = pose => ({...pose,near:pose.near.slice(0,2),far:pose.far.slice(0,2),left:pose.left.slice(0,2),right:pose.right.slice(0,2),away:pose.off[3]});
const far = (a,b) => Array.isArray(a) ? Math.hypot(...a.map((value,i) => value - b[i])) : Math.abs(a - b);
function watch(motion, seconds, last, story) {
  for (let time = 0; time < seconds; time += FRAME) {
    const next = motion.step(FRAME);
    for (const [part,most] of Object.entries(FASTEST)) {
      const way = far(parts(next)[part],parts(last)[part]);
      assert.ok(way <= most,part + ' goes ' + way.toFixed(2) + ' in one picture, ' + time.toFixed(2) + ' s after ' + story + ' (' + motion.doing() + ')');
    }
    last = next;
  }
  return last;
}

test('each way between two states is smooth',() => {
  for (const first of createMotion.states) {
    for (const second of createMotion.states) {
      const motion = createMotion();
      watch(motion,5,motion.place(first),first + ' and ' + second);
      motion.show(second);
      watch(motion,5,motion.step(0),first + ' and ' + second);
      assert.equal(motion.doing(),second === 'fail' ? 'down' : second);
    }
  }
});

test('a change in the middle of another one goes on from the pose of that moment',() => {
  let seed = 7;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const motion = createMotion();
  let last = motion.step(0),story = [];
  for (let i = 0; i < 1500; i++) {
    const isMove = random() < .15,names = isMove ? createMotion.moves : createMotion.states,name = names[Math.floor(random() * names.length)];
    if (isMove) motion.move(name);
    else motion.show(name);
    story = [...story.slice(-3),name];
    last = watch(motion,random() * (random() < .5 ? .4 : 3),last,story.join(', '));
  }
});

test('a clown that fell is back on the ball after three seconds at most',() => {
  const motion = createMotion();
  motion.place('fail');
  motion.show('work');
  let time = 0;
  while (motion.doing() !== 'work' && time < 5) {
    motion.step(FRAME);
    time += FRAME;
  }
  assert.ok(time < 3.1,time.toFixed(2) + ' s');
});

test('a calm clown needs no pictures',() => {
  for (const state of ['rest','ask','glad','fail']) {
    const motion = createMotion();
    motion.show(state);
    for (let time = 0; time < 12; time += FRAME) motion.step(FRAME);
    assert.equal(motion.isStill(),true,state);
    assert.deepEqual(motion.step(FRAME),motion.step(FRAME),state);
  }
});
