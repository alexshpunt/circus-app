// How the figure of a clown moves: a pose for each moment, without a drawing.
//
// Everything starts from standing on the ball. Each state has a share in the pose, and a spring moves the shares. So a change of
// the state never jumps, also in the middle of another change. Only a fall and the way back up are fixed sequences, because
// their parts follow each other.
const {sin,cos,PI,min,max,abs,exp} = Math;
const TAU = 2 * PI,DEGREES = 180 / PI,GROUND = 148,TOP = 38;
const BALL = {radius:35,y:113},CYCLE = .64,STANCE = .42,REACH = .4,SPIN = 2 * REACH / STANCE;
const ARM = 10.5,FLAT = .09,FALL = 1.25,UP = 2.85,LEAP = 2,CATCH = .22;
const mix = (a,b,t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const part = (t,a,b) => min(1,max(0,(t - a) / (b - a)));
/** The value at a time between keys [time, value]. A value is a number or a list. */
function key(t, keys) {
  const next = keys.findIndex(([time]) => time > t);
  if (next < 1) return keys[next < 0 ? keys.length - 1 : 0][1];
  const [[a,from],[b,to]] = [keys[next - 1],keys[next]],share = smooth(part(t,a,b));
  return Array.isArray(from) ? from.map((value,i) => mix(value,to[i],share)) : mix(from,to,share);
}
function blend(from, to, t) {
  if (typeof to === 'number') return mix(from,to,t);
  return Array.isArray(to) ? to.map((value,i) => blend(from[i],value,t)) : Object.fromEntries(Object.keys(to).map(name => [name,blend(from[name],to[name],t)]));
}

function footOnBall(phase) {
  const planted = phase < STANCE,t = planted ? phase / STANCE : (phase - STANCE) / (1 - STANCE);
  const angle = planted ? mix(REACH,-REACH,t) : mix(-REACH,REACH,smooth(t));
  const lift = planted ? 0 : 13 * sin(PI * t ** .8),pitch = planted ? 0 : 62 * sin(PI * min(1,t * 1.25)) - 14 * sin(PI * t ** 3);
  const distance = BALL.radius + lift - .75;
  return [distance * sin(angle),BALL.y - distance * cos(angle),angle * DEGREES + pitch];
}
// What a state does with the body that stands on the ball. x, y: the way of the body. near and far: the hands, seen from the body.
// jump: how high the feet are. Each hand is [x, y, turn].
const STAND = {x:0,y:0,tilt:4,near:[-16,18,80],far:[19,19,80],jump:0,eyeX:0,eyeY:0,open:1,mouth:0,stretch:1,hat:[0,0,0]};
const FEET = {left:[-6,78.6,-8],right:[7,78.8,8]};
const hand = (phase,x,y,rest) => {
  const upper = rest + .8 * cos(TAU * phase),lower = upper + 1.15;
  return [x + ARM * (sin(upper) + sin(lower)),y + ARM * (cos(upper) + cos(lower)),90 - lower * DEGREES];
};
const states = {
  rest:() => STAND,
  think:t => ({...STAND,x:1.4 * sin(t * 1.3),y:.8,tilt:-3 + 2 * sin(t * 1.3),near:[9,12 + .6 * sin(t * 2.6),-60],eyeX:1.1,eyeY:-1.5,hat:[0,0,5 * sin(t * 1.3)]}),
  work:(t,phase) => ({...STAND,y:5 + 1.8 * cos(2 * TAU * (phase - STANCE / 2)),tilt:9,eyeX:.9 * sin(t * 1.1),eyeY:.7,stretch:1 + .035 * cos(2 * TAU * (phase - STANCE / 2) + 1),
    hat:[0,-.8 + .8 * cos(2 * TAU * phase),4 * sin(TAU * phase)],near:hand(phase + .5,-10,2,-.75),far:hand(phase,8,5,-.2)}),
  // It writes its answer or speaks aloud, and looks at the text beside it.
  talk(t) {
    const open = max(0,.62 * sin(t * 13) + .5 * sin(t * 7.3 + 1) + .15);
    return {...STAND,x:sin(t * 1.7),tilt:-4 + 3 * sin(t * 2.1),near:[-9 + 4 * sin(t * 3.1),10 + 2 * sin(t * 4.2),-30 + 16 * sin(t * 3.1)],eyeX:-1.3,eyeY:.2,mouth:open,stretch:1 + .04 * open,hat:[0,-.7 * open,2 * sin(t * 2.1)]};
  },
  // It waves for a moment and then waits with the hand down. Each blink makes it wave again.
  ask(t) {
    const wave = part(t,0,.25) * (1 - smooth(part(t,WAVE - .5,WAVE)));
    return {...STAND,tilt:mix(4,-4 + 3 * sin(t * 5),wave),near:STAND.near.map((value,i) => mix(value,[-25 + 4 * sin(t * 10),-11,-110 + 24 * sin(t * 10)][i],wave)),eyeX:.5,open:1.14,mouth:.3 * wave,hat:[0,-1.1 * wave * abs(sin(t * 5)),0]};
  },
  glad(t) {
    const beat = min(t,GLAD) * PI / .52,up = abs(sin(beat));
    return {...STAND,y:mix(5 * part(t,0,.1) * (1 - part(t,GLAD,GLAD + .3)),-12,up),tilt:4 + 4 * sin(beat),jump:16 * up,near:[-23,mix(4,-10,up),-110],far:[24,mix(6,-8,up),-70],mouth:.9,stretch:.94 + .14 * up,hat:[1.5 * up,-6 * up,14 * up]};
  },
  bow(t) {
    const down = smooth(part(t,.1,.6)) * (1 - smooth(part(t,1.25,1.75)));
    return {...STAND,x:13 * down,y:15 * down,tilt:4 + 58 * down,near:[mix(-16,-9,down),mix(18,10,down),mix(80,20,down)],far:[mix(19,21,down),mix(19,-8,down),mix(80,-50,down)],open:1 - .92 * down,hat:[0,-3 * sin(PI * part(t,.5,.8)),0]};
  },
  juggle(t) {
    const turn = shift => {const a = TAU * (t / .9 + shift);return [3 * cos(a),3 * sin(a)]};
    const [a,b] = turn(0),[c,d] = turn(.5);
    return {...STAND,tilt:-5 + 2 * sin(t * 7),near:[-23 + a,12 + b,-60],far:[25 + c,12 + d,-60],eyeX:1.3 * sin(t * 3.5),eyeY:-1.5,open:1.12,mouth:.3,hat:[0,-.8 * abs(sin(t * 7)),3 * sin(t * 7)]};
  }
};
const GLAD = 2.08,WAVE = 2.4;
// How long a movement lasts that the clown makes by itself. The states last as long as the chat has them.
const LENGTH = {glad:2.2,bow:1.9,juggle:4.5,talk:4};
const NONE = {think:0,ask:0,glad:0,fail:0,juggle:0};

// The hat away from the head: [x, y, turn] on the ground, how far it is away, and its turns in the air.
const ON_HEAD = [54,146,6,0,0],ON_GROUND = [54,146,6,1,0];
const SPLAYED = {near:[1,145,90],far:[34,143,90],left:[46,143,-84],right:[43,140,-76]};
/** On the ground beside the flat ball. The stars get slower and stop, so a chat that stays failed costs nothing. */
function down(t) {
  const calm = t < CALM ? t - t * t / (2 * CALM) : CALM / 2;
  return {...SPLAYED,x:16,y:131 + .5 * sin(calm * 1.6),tilt:15 + 1.5 * sin(calm * 1.6),ball:-40,roll:-66,air:FLAT,eyeX:0,eyeY:0,open:1,mouth:.25,stretch:.95,hat:[0,0,0],off:ON_GROUND,show:{...NONE,fail:1},at:calm};
}
const CALM = 9;
/** The ball loses its air. The clown wobbles, slides off, and the hat comes down after him. */
function fall(t) {
  const s = part(t,.3,.76),land = part(t,.76,.98),fly = part(t,.34,1.2),limp = smooth(s),mill = t * 21;
  const x = key(t,[[0,0],[.3,-3],[.76,16]]),y = TOP + 9 * smooth(part(t,.1,.3)) - 34 * s + 118 * s * s - 6 * sin(PI * land);
  const wave = (side,shift) => [x + side * 19 + 5 * cos(mill + shift),y - 5 + 11 * sin(mill + shift),side < 0 ? -110 : -70],rest = part(t,.68,.92);
  const sag = 9 * smooth(part(t,.1,.3)),foot = (name,shift) => {
    const [a,b,c] = FEET[name],[u,v,w] = SPLAYED[name];
    return [mix(a - 3 * part(t,.1,.3),u,limp),mix(b + sag,v,limp) - 26 * sin(PI * limp) - 5 * abs(sin(t * 15 + shift)) * (1 - limp) * part(t,0,.15),mix(c,w,limp)];
  };
  return {
    x,y,tilt:key(t,[[0,4],[.14,14],[.32,-12],[.76,28],[1,15],[FALL,15]]),near:blend(wave(-1,0),SPLAYED.near,smooth(rest)),far:blend(wave(1,2),SPLAYED.far,smooth(rest)),left:foot('left',0),right:foot('right',1.5),
    ball:key(t,[[.05,0],[.9,-40]]),roll:key(t,[[.05,0],[.9,-66]]),air:key(t,[[.05,1],[.3,.88],[.85,FLAT]]),eyeX:0,eyeY:key(t,[[0,0],[.2,1.2],[1,0]]),open:key(t,[[0,1],[.2,1.25],[1,1]]),
    mouth:key(t,[[0,0],[.25,.95],[.8,.9],[1.1,.25]]),stretch:key(t,[[0,1],[.45,1.08],[.76,1.04],[.84,.8],[1,1],[FALL,.95]]),hat:[0,-5 * part(t,.26,.34) * (1 - part(t,.7,1)),0],
    off:[mix(4,54,fly),mix(20,146,fly * fly) - 58 * fly * (1 - fly),6,smooth(part(t,.32,.62)),360 * fly],show:{...NONE,fail:smooth(part(t,.9,1.2))},at:0
  };
}
/** He blows the ball up, takes the hat, puts it on and jumps onto the ball. */
function up(t) {
  const leap = part(t,LEAP,2.45),puff = sin(PI * part(t,.35,.72)) ** 2 + sin(PI * part(t,.72,1.09)) ** 2,isUp = leap === 1,land = part(t,2.45,UP);
  const ball = key(t,[[1.15,-40],[1.7,-34],[LEAP,-30],[2.5,-4],[UP,0]]);
  const x = isUp ? key(t,[[2.45,-6],[UP,0]]) : t < LEAP ? key(t,[[0,16],[.35,17],[1.05,17],[1.4,32],[1.75,30]]) : mix(30,-6,leap);
  const y = isUp ? TOP + 9 * sin(PI * land) * (1 - land) : t < LEAP ? key(t,[[0,131],[.35,124],[1.05,124],[1.35,121],[1.7,106],[1.98,119]]) : mix(119,TOP,leap) - 4 * 30 * leap * (1 - leap);
  const stand = part(t,1.05,1.35),floor = (name,to) => blend(SPLAYED[name],to,smooth(part(t,.95,1.3)));
  const onFloor = {left:floor('left',[26,147,0]),right:floor('right',[37,147,0])};
  const foot = (name,shift) => t < LEAP ? onFloor[name] : blend(onFloor[name],[FEET[name][0] + x,FEET[name][1],FEET[name][2]],smooth(leap)).map((value,i) => i === 1 ? value - 4 * 26 * leap * (1 - leap) + shift * sin(PI * leap) : value);
  // The hand takes the hat from the ground to the head.
  const lift = smooth(part(t,1.38,1.72)),grip = [mix(52,x + 16,lift) + 7 * sin(PI * lift),mix(141,y - 14,lift)];
  const reach = part(t,1.1,1.36),leave = part(t,1.76,1.95),side = [x + 19,y + mix(19,-4,sin(PI * leap)),mix(80,-60,sin(PI * leap))];
  return {
    x,y,tilt:key(t,[[0,15],[.35,-20],[1.05,-20],[1.36,30],[1.72,2],[1.98,8],[2.2,-4],[2.45,6],[UP,4]]),
    near:blend(blend(SPLAYED.near,[x - 15,y + 12,-20],smooth(part(t,0,.3))),[x - mix(16,24,sin(PI * leap)),y + mix(18,-6,sin(PI * leap)),80 - 170 * sin(PI * leap)],smooth(stand)),
    far:blend(blend(SPLAYED.far,[...grip,mix(80,-40,lift)],smooth(reach)),side,smooth(leave)),
    left:foot('left',-3),right:foot('right',3),ball,roll:-66 * (ball / -40),air:key(t,[[.35,FLAT],[.62,.46],[.74,.42],[1.02,1.06],[1.2,1]]) - .06 * sin(PI * land) * (1 - land),
    eyeX:key(t,[[0,0],[.35,-1.2],[1.05,-1.2],[1.3,1.3],[1.6,.4],[LEAP,-1],[UP,0]]),eyeY:key(t,[[0,0],[.35,1],[1.05,1],[1.3,1.2],[1.6,-1.4],[LEAP,0]]),open:1 - .5 * puff,
    mouth:key(t,[[0,.25],[.3,.35],[1.05,.35],[1.2,0]]) - .15 * puff,stretch:key(t,[[0,.95],[.35,1],[1.68,1.03],[1.76,.92],[1.86,1],[1.98,.88],[2.15,1.1],[2.45,1.02],[2.55,.9],[UP,1]]) + .05 * puff,hat:[0,0,0],
    off:[mix(54,x + 8,lift) + 7 * sin(PI * lift),mix(146,y - 20,lift),6,1 - smooth(part(t,1.6,1.74)),0],show:{...NONE,fail:1 - smooth(part(t,0,.25))},at:CALM / 2
  };
}

// A spring without an overshoot. Its formula is exact, so a slow picture does not make it unstable.
function pull(spring, target, speed, dt) {
  const way = spring.x - target,push = (spring.v + speed * way) * dt,fade = exp(-speed * dt);
  spring.v = (spring.v - speed * push) * fade;
  spring.x = target + (way + push) * fade;
}
module.exports = function createMotion() {
  const shares = Object.fromEntries(Object.keys(states).map(name => [name,{x:+(name === 'rest'),v:0}])),run = {x:0,v:0},clocks = {};
  let state = 'rest',act = null,mode = 'ball',at = 0,phase = 0,roll = 0,from = null,since = 0,over = 1,shown;
  // Before a jump or a bow the ball must stand still.
  const isReady = name => name !== 'glad' && name !== 'bow' || run.x < .15;
  const wanted = () => act ?? state;
  const start = (next, seconds) => {
    mode = next;
    at = 0;
    from = shown;
    since = 0;
    over = seconds;
  };
  function onBall(dt) {
    const name = wanted(),next = name !== 'fail' && isReady(name) ? name : 'rest';
    pull(run,+(name === 'work'),7,dt);
    phase += run.x * dt / CYCLE;
    roll -= SPIN * run.x * dt / CYCLE * DEGREES;
    for (const [each,share] of Object.entries(shares)) {
      if (each === next && share.x < .01 && share.v <= 0) clocks[each] = 0;
      pull(share,+(each === next),11,dt);
      clocks[each] = (clocks[each] ?? 0) + dt;
    }
    if (act && next === act && clocks[act] >= LENGTH[act]) act = null;
    return ballPose();
  }
  function ballPose() {
    const pose = {...STAND,near:[0,0,0],far:[0,0,0],hat:[0,0,0],x:0,y:0,tilt:0,open:0,stretch:0};
    for (const [name,{x:share}] of Object.entries(shares)) {
      if (!share) continue;
      const own = states[name](clocks[name] ?? 0,phase);
      for (const each of Object.keys(pose)) {
        if (Array.isArray(pose[each])) pose[each] = pose[each].map((value,i) => value + share * own[each][i]);
        else pose[each] += share * own[each];
      }
    }
    const {jump,...rest} = pose,x = pose.x,y = TOP + pose.y,go = max(0,run.x);
    const foot = (name,shift) => {
      const [a,b,c] = blend(FEET[name],footOnBall((phase + shift) % 1),go),side = name === 'left' ? -1 : 1;
      return [a + side * jump / 8,b - jump,c + side * jump];
    };
    return {
      ...rest,x,y,tilt:pose.tilt + 2 * run.v,near:[x + pose.near[0],y + pose.near[1],pose.near[2]],far:[x + pose.far[0],y + pose.far[1],pose.far[2]],left:foot('left',0),right:foot('right',.5),
      ball:0,roll,air:1,off:ON_HEAD,show:Object.fromEntries(Object.keys(NONE).map(name => [name,name === 'fail' ? 0 : min(1,max(0,shares[name].x))])),at:0
    };
  }
  function pose(dt) {
    at += dt;
    const isFailed = wanted() === 'fail';
    if (mode === 'ball' && isFailed) start('fall',.16);
    else if (mode === 'fall' && at >= FALL) start('down',0);
    else if (mode === 'down' && !isFailed && at > .15) start('up',CATCH);
    // On the ground he only sinks back. In the air he comes down on the ball first, and then falls again.
    else if (mode === 'up' && isFailed && at < LEAP - .15) start('down',.5);
    else if (mode === 'up' && at >= UP) {
      Object.assign(run,{x:0,v:0});
      for (const name of Object.keys(shares)) Object.assign(shares[name],{x:+(name === 'rest'),v:0});
      phase = 0;
      start('ball',0);
    }
    if (mode === 'ball') return onBall(dt);
    const own = {fall,down,up}[mode](at);
    // The stripes go on from the turn that they have.
    return {...own,roll:own.roll + roll};
  }
  const motion = {
    /** The state of the chat. A movement that the clown makes itself goes on until its end, but a failure ends it. */
    show(next) {
      if (next === 'fail') act = null;
      state = next;
    },
    /** A movement of its own. On the ground he cannot make one. */
    move(name) {
      if (!LENGTH[name] || state === 'fail') return false;
      act = name;
      if (shares[name].x < .01) clocks[name] = 0;
      return true;
    },
    /** The state at once, without a way to it, at a clear moment of its movement. */
    place(next = state, moment = .3) {
      state = next;
      act = null;
      from = null;
      mode = next === 'fail' ? 'down' : 'ball';
      at = moment;
      Object.assign(run,{x:+(next === 'work'),v:0});
      for (const name of Object.keys(shares)) {
        Object.assign(shares[name],{x:+(name === (next === 'fail' ? 'rest' : next)),v:0});
        clocks[name] = moment;
      }
      if (next === 'fail') shown = {...down(at),roll:roll - 66};
      else shown = ballPose();
      return shown;
    },
    step(dt) {
      const next = pose(dt);
      since += dt;
      shown = from && since < over ? blend(from,next,smooth(since / over)) : next;
      if (since >= over) from = null;
      return shown;
    },
    /** Wave again at the question. */
    // No state: it comes some seconds after the question, with a blink.
    wave() {if (mode === 'ball' && state === 'ask' && !act && clocks.ask > WAVE) clocks.ask = 0},
    /** Nothing moves until the next change. */
    isStill() {
      if (from || act) return false;
      if (mode === 'down') return state === 'fail' && at > CALM;
      if (mode !== 'ball' || run.x > .002) return false;
      const isCalm = state === 'rest' || state === 'glad' && clocks.glad > GLAD + .4 || state === 'ask' && clocks.ask > WAVE;
      return isCalm && shares[state].x > .998;
    },
    clock:name => clocks[name] ?? 0,
    doing:() => mode === 'ball' ? wanted() : mode
  };
  shown = motion.place('rest');
  return motion;
};
Object.assign(module.exports,{moves:Object.keys(LENGTH),states:[...Object.keys(states),'fail'],BALL,GROUND,ARM});
