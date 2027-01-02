// The acts of an agent that works, waits for the user or waits for something else. The icon that is already there performs, and nothing is added to the card.
// A pose: [moment, x, y, turn, width, height]. The icon turns around its middle and is squeezed at its feet. The origin belongs
// to the pose: with the one of CSS, an icon in another place turned around its top edge and flew up by its own height.
const poses = list => list.map(([offset,x = 0,y = 0,turn = 0,w = 1,h = 1]) => ({
  offset,easing:'ease-in-out',transformOrigin:'50% 100%',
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
  somersault:{time:1300,overturns:true,poses:way => poses([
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
// An agent that waits for a build, a helper or a service does these in turn. They are slow and have long rests, so that they look
// neither like work nor like a call: it breathes, looks around, taps its foot and turns over like an hourglass.
const pastimes = [
  {time:3400,poses:() => poses([[0],[.42,0,0,0,1.07,1.13],[.52,0,0,0,1.07,1.13],[1]])},
  {time:3600,poses:way => poses([
    [0],[.1,-2.5 * way,0,0,.78],[.38,-2.5 * way,0,0,.78],[.52,2.5 * way,0,0,.78],[.84,2.5 * way,0,0,.78],[.95],[1]
  ])},
  {time:1300,poses:way => poses([[0],[.14,0,-1,12 * way],[.28],[.42,0,-1,12 * way],[.56],[.7,0,-1,12 * way],[.84],[1]])},
  {time:3600,overturns:true,poses:way => poses([
    [0],[.08,0,-3,90 * way],[.16,0,0,180 * way],[.84,0,0,180 * way],[.92,0,-3,270 * way],[1,0,0,360 * way]
  ])}
];
// The second line of a folded card is close below the name, and an icon that turns over there reaches into the text.
const isTight = icon => !!icon.closest('.crew');
const dip = [1,.15,1].map(opacity => ({opacity,easing:'ease-in-out'}));
const calm = matchMedia('(prefers-reduced-motion:reduce)');
// With signs in place of motion the icons stand still.
const stands = () => calm.matches || document.documentElement.dataset.status === 'Signs';

// stage(key) gives all icons of one agent, and its lights while it waits for the user. They move alike: the row in the tree
// and the line in the chat.
function createTroupe(stage) {
  const troupe = new Map();
  let soloist = null,callers = new Set(),idlers = new Set();
  const moodOf = key => callers.has(key) ? 'calls' : idlers.has(key) ? 'idles' : 'works';
  const between = (from,to) => from + Math.floor(Math.random() * (to - from + 1));
  // Mostly small hops. A trick comes from time to time, never the same twice, and only one agent does it at once.
  function choose(performer, tight) {
    if (performer.hops > 0 || soloist) {
      performer.hops--;
      return 'hop';
    }
    const others = tricks.filter(trick => trick !== performer.last && !(tight && acts[trick].overturns));
    performer.last = others[between(0,others.length - 1)];
    performer.hops = between(2,4);
    return performer.last;
  }
  function nextPastime(performer, tight) {
    const after = at => (at + 1) % pastimes.length;
    performer.pastime = after(performer.pastime ?? between(0,pastimes.length - 1));
    if (tight && pastimes[performer.pastime].overturns) performer.pastime = after(performer.pastime);
    return {...pastimes[performer.pastime],rest:between(900,1800)};
  }
  function begin(key) {
    const performer = troupe.get(key);
    performer.motions.forEach(motion => motion.cancel());
    if (soloist === key) soloist = null;
    const mood = moodOf(key),calls = mood === 'calls',tight = stage(key).some(isTight);
    const name = mood === 'works' && choose(performer,tight);
    const act = calls ? call : mood === 'idles' ? nextPastime(performer,tight) : acts[name];
    if (tricks.includes(name)) soloist = key;
    const now = performance.now(),length = act.time + (act.rest ?? between(80,400)),spent = calls ? now % length : 0;
    Object.assign(performer,{mood,time:act.time,overturns:act.overturns,frames:act.poses(Math.random() < .5 ? -1 : 1),
      start:now - spent,motions:new Map()});
    clearTimeout(performer.timer);
    performer.timer = setTimeout(() => begin(key),length - spent);
    join(key);
  }
  // An icon that appears in the middle of an act picks it up at the same moment. In a card that folds just then, it rests until the next act.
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
      if (performer.motions.has(icon) || performer.overturns && isTight(icon)) continue;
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
  /** The keys of the agents: working, calling for those that wait for the user, and idling for those that wait for something else. */
  let latest = [[]];
  new MutationObserver(() => perform(...latest)).observe(document.documentElement,{attributeFilter:['data-status']});
  return perform;
  function perform(working, calling = [], idling = []) {
    latest = [working,calling,idling];
    callers = new Set(calling);
    idlers = new Set(idling);
    const keys = stands() ? new Set() : new Set([...working,...calling,...idling]);
    for (const key of troupe.keys()) if (!keys.has(key)) leave(key);
    for (const key of keys) {
      if (!troupe.has(key)) troupe.set(key,{motions:new Map(),hops:between(1,3)});
      if (troupe.get(key).mood === moodOf(key)) join(key);
      else begin(key);
    }
  };
}
module.exports = {acts,createTroupe};
