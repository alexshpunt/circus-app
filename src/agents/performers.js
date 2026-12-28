// The acts of an agent that works or waits for the user. The icon that is already there performs, and nothing is added to the card.
// A pose: [moment, x, y, turn, width, height]. The icon turns around its middle and is squeezed at its feet.
const poses = list => list.map(([offset,x = 0,y = 0,turn = 0,w = 1,h = 1]) => ({
  offset,easing:'ease-in-out',
  transform:`translate(${x}px,${y}px) scale(${w},${h}) translateY(-8px) rotate(${turn}deg) translateY(8px)`
}));
const acts = {
  hop:{time:1800,poses:() => poses([
    [0],[.12,0,0,0,1.05,.94],[.3,0,-3,-7],[.46,0,0,0,1.05,.94],[.56],
    [.64,0,0,0,1.05,.94],[.8,0,-3,7],[.95,0,0,0,1.05,.94],[1]
  ])},
  sides:{time:2100,poses:way => poses([
    [0],[.08,0,0,0,1.06,.93],[.18,-2 * way,-3,-6 * way],[.28,-4 * way,0,0,1.06,.93],[.36,-4 * way],
    [.5,0,-4,6 * way],[.62,4 * way,0,0,1.06,.93],[.7,4 * way],[.82,2 * way,-3,-6 * way],[.93,0,0,0,1.06,.93],[1]
  ])},
  somersault:{time:1300,poses:way => poses([
    [0],[.2,0,0,0,1.1,.86],[.48,0,-5,180 * way],[.74,0,0,360 * way],[.82,0,0,360 * way,1.1,.88],[1,0,0,360 * way]
  ])},
  pirouette:{time:1700,poses:() => poses([
    [0],[.12,0,0,0,1.06,.94],[.25,0,-2,0,1,1.03],[.37,0,-2,0,-1,1.03],[.49,0,-2,0,1,1.03],
    [.61,0,-2,0,-1,1.03],[.75,0,-1,0,1,1.02],[.86,0,0,0,1.06,.94],[1]
  ])},
  balance:{time:2300,poses:way => poses([
    [0],[.14,way,0,11 * way],[.32,-way,0,-10 * way],[.49,way,0,8 * way],[.64,-way,0,-5 * way],
    [.78,0,0,3 * way],[.88],[.94,0,0,0,1.04,.95],[1]
  ])}
};
const tricks = Object.keys(acts).filter(name => name !== 'hop');
// An agent that waits for the user jumps straight up two times while its light dips once. Then it rests, again and again
// until the user acts. All that wait do it at the same moment, so many of them are still one soft blink in three seconds.
const call = {time:1400,rest:1600,poses:() => poses([[0],[.225,0,-4,0,.98,1.04],[.5],[.725,0,-4,0,.98,1.04],[1]])};
const dip = [1,.15,1].map(opacity => ({opacity,easing:'ease-in-out'}));
const calm = matchMedia('(prefers-reduced-motion:reduce)');

// stage(key) gives all icons of one agent, and its lights while it waits for the user. They move alike: the row in the tree
// and the line in the chat.
function createTroupe(stage) {
  const troupe = new Map();
  let soloist = null,callers = new Set();
  const between = (from,to) => from + Math.floor(Math.random() * (to - from + 1));
  // Mostly small hops. A trick comes from time to time, never the same twice, and only one agent does it at once.
  function choose(performer) {
    if (performer.hops > 0 || soloist) {
      performer.hops--;
      return 'hop';
    }
    const others = tricks.filter(trick => trick !== performer.last);
    performer.last = others[between(0,others.length - 1)];
    performer.hops = between(2,4);
    return performer.last;
  }
  function begin(key) {
    const performer = troupe.get(key);
    performer.motions.forEach(motion => motion.cancel());
    if (soloist === key) soloist = null;
    const calls = callers.has(key),name = calls ? 'call' : choose(performer),act = calls ? call : acts[name];
    if (tricks.includes(name)) soloist = key;
    const now = performance.now(),length = act.time + (act.rest ?? between(80,400)),spent = calls ? now % length : 0;
    Object.assign(performer,{calls,time:act.time,frames:act.poses(Math.random() < .5 ? -1 : 1),
      start:now - spent,motions:new Map()});
    clearTimeout(performer.timer);
    performer.timer = setTimeout(() => begin(key),length - spent);
    join(key);
  }
  // An icon that appears in the middle of an act picks it up at the same moment.
  function join(key) {
    const performer = troupe.get(key),icons = stage(key);
    for (const [icon,motion] of performer.motions) {
      if (icons.includes(icon) && motion.timeline === icon.ownerDocument.timeline) continue;
      motion.cancel();
      performer.motions.delete(icon);
    }
    const spent = performance.now() - performer.start;
    if (spent >= performer.time) return;
    for (const icon of icons) {
      if (performer.motions.has(icon)) continue;
      const motion = icon.animate(icon.matches('.light') ? dip : performer.frames,{duration:performer.time});
      motion.currentTime = spent;
      performer.motions.set(icon,motion);
    }
  }
  function leave(key) {
    const performer = troupe.get(key);
    clearTimeout(performer.timer);
    performer.motions.forEach(motion => motion.cancel());
    troupe.delete(key);
    if (soloist === key) soloist = null;
  }
  /** working and waiting: the keys of the agents that work, and of those that wait for the user. */
  return function perform(working, waiting = []) {
    callers = new Set(waiting);
    const keys = calm.matches ? new Set() : new Set([...working,...waiting]);
    for (const key of troupe.keys()) if (!keys.has(key)) leave(key);
    for (const key of keys) {
      if (!troupe.has(key)) troupe.set(key,{motions:new Map(),hops:between(1,3)});
      if (troupe.get(key).calls === callers.has(key)) join(key);
      else begin(key);
    }
  };
}
module.exports = {acts,createTroupe};
