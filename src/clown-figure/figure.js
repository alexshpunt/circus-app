// The figure of a clown, in the colors of its icon. Its head is the icon in layers, so the figure shows who it is.
//
// motion.js says where everything is, and this file draws it. At rest no picture is drawn: only a blink wakes the figure.
const {circusBall,glove,shoe,costume} = require('circus');
const createMotion = require('clown-figure/motion');
const {BALL,GROUND,ARM,moves,states} = createMotion;
const {sin,cos,PI,acos,atan2,hypot,min,max,abs} = Math;
const TAU = 2 * PI,DEGREES = 180 / PI,THIGH = 14,SHIN = 14;
const BLINK_EVERY = 4.6,BLINK = .2,BREATH = 1.3,INK = '#282049',HEAD = 1.42;
const mix = (a,b,t) => a + (b - a) * t;
const part = (t,a,b) => min(1,max(0,(t - a) / (b - a)));

const limb = (name, color, width, end) => '<g class="' + name + '"><path fill="none" stroke="' + color + '" stroke-width="' + width + '" stroke-linecap="round" stroke-linejoin="round"/>' + end + '</g>';
// An eye that shows a feeling takes another shape, the same for each icon.
const MOODS = {glad:'M-3 1.3Q0-3.6 3 1.3',fail:'M-2.3-2.3 2.3 2.3M2.3-2.3-2.3 2.3'};
const eyeOf = ({x,y,white = '',pupil,line = INK}) => '<g transform="translate(' + x + ' ' + y + ')"><g class="lid">' + white + '<g class="pupil">' + pupil + '</g></g>'
  + '<g class="mood" fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="' + (line === INK ? '#fff' : INK) + '" stroke-width="3.6"/><path stroke="' + line + '" stroke-width="2"/></g></g>';
// The head has the 32 units of the icon. Its foot stays in place when it stretches.
function draw({look:{hat},bare,outline,isPicture,eyes,nose,noseShape,hatShape}) {
  const cloth = share => costume(`color-mix(in srgb,${hat} ${share}%,${INK})`);
  const dark = cloth(34);
  const head = outline ? `<path class="outline" transform="scale(2)" d="${outline}"/>` : '';
  return '<svg aria-hidden="true" viewBox="-80 -6 144 158"><g class="behind"></g>' + circusBall() + limb('far',dark,5.6,glove) + limb('right',dark,8.4,shoe) + limb('left',dark,8.4,shoe)
    + limb('near',cloth(62),5.6,glove) + '<g class="head"><g class="squash"><image href="' + bare.replaceAll('&','&amp;').replaceAll('"','&quot;') + '" width="32" height="32"' + (isPicture ? ' preserveAspectRatio="xMidYMid slice" style="clip-path:inset(0 round 7px)"' : '') + '/>' + head
    + '<ellipse class="mouth" cx="' + nose[0] + '" fill="#7d1531" stroke="#fff" stroke-width=".8"/>' + eyes.map(eyeOf).join('') + '<g class="nose">' + noseShape + '</g></g></g><g class="hat">' + hatShape + '</g>'
    + '<g class="extra"></g></svg>';
}
// What is around the clown. at: seconds in this state.
const extras = {
  think:at => [0,1,2].map(i => {const t = (at / 1.8 + i / 3) % 1;return '<circle cx="' + (31 + 9 * t + 2 * sin(t * 7)) + '" cy="' + (36 - 36 * t) + '" r="' + (1.8 + 2.4 * t) + '" fill="currentColor" opacity="' + sin(PI * t) * .7 + '"/>'}).join(''),
  ask:at => '<g transform="translate(45 ' + (17 + 1.5 * sin(at * 5) * (1 - part(at,1.8,2.4))) + ')"><path d="M-14-13H14Q18-13 18-9V7Q18 11 14 11H-4L-13 18-11 11H-14Q-18 11-18 7V-9Q-18-13-14-13Z" fill="var(--accent)"/><path d="M-4-4.5Q-4-8.5 0-8.5T4-4.5Q4-2 0-.5V2" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cy="6.6" r="1.7" fill="#fff"/></g>',
  glad:(at,{trim,nose,hat}) => at > 2.08 ? '' : Array.from({length:12},(_,i) => {
    const t = at % 1.04,side = (i - 5.5) * 9,fall = 22 - 62 * t + 92 * t * t + i % 3 * 6;
    return '<rect x="-2" y="-1.3" width="4" height="2.6" rx=".6" fill="' + [trim,nose,hat,'#1aaea9'][i % 4] + '" opacity="' + part(t,0,.08) * (1 - part(t,.75,1.04)) + '" transform="translate(' + side * (.35 + t * .8) + ' ' + fall + ') rotate(' + (at * 400 + i * 70) + ')"/>';
  }).join(''),
  fail:(at,{trim}) => [0,1,2].map(i => {const a = at * 2.6 + i * TAU / 3;return '<path transform="translate(' + (14 + 23 * cos(a)) + ' ' + (87 + 5 * sin(a)) + ') scale(' + (1 + .25 * sin(a)) + ')" d="M0-4 1.2-1.2 4 0 1.2 1.2 0 4-1.2 1.2-4 0-1.2-1.2Z" fill="' + trim + '"/>'}).join(''),
  juggle:(at,{trim,nose}) => [0,1,2].map(i => {
    const t = (at / .9 + i * 2 / 3) % 2,back = t >= 1,s = t % 1,x = mix(-23,25,back ? 1 - s : s);
    return '<circle cx="' + x + '" cy="' + (51 - 4 * 56 * s * (1 - s)) + '" r="5" fill="' + [trim,nose,'#1aaea9'][i] + '" stroke="#fff" stroke-width=".8"/>';
  }).join('')
};
function joint(from, to, upper, lower, bend) {
  const dx = to[0] - from[0],dy = to[1] - from[1],length = min(hypot(dx,dy),upper + lower - .01);
  const angle = atan2(dy,dx) - bend * acos((upper ** 2 + length ** 2 - lower ** 2) / (2 * upper * length));
  return [from[0] + upper * cos(angle),from[1] + upper * sin(angle)];
}


/** clock(): seconds, for a check that draws at a time of its own. */
function createClownFigure({clock = () => performance.now() / 1000} = {}) {
  const view = document.createElement('div'),motion = createMotion();
  view.className = 'clown-figure';
  view.hidden = true;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let face,nodes,eyes,state = 'rest',frame,timer,last = 0,blinkAt = -9,isOnScreen = false,frames = 0;
  const put = (node, name, value) => node.setAttribute(name,value);

  function paint(pose) {
    frames++;
    const {x,y,tilt,air,off:[offX,offY,offTurn,away,spin]} = pose,a = (tilt - 6) / DEGREES,turn = (u,v) => [x + u * cos(a) - v * sin(a),y + u * sin(a) + v * cos(a)];
    // Without air the ball lies on the ground as a flat skin.
    put(nodes.ball,'transform','translate(' + pose.ball + ' ' + GROUND + ') scale(' + (1 + .3 * (1 - air)) + ' ' + air + ') translate(0 ' + -BALL.radius + ')');
    put(nodes.stripes,'transform','rotate(' + pose.roll + ')');
    put(nodes.head,'transform','translate(' + x + ' ' + y + ') rotate(' + tilt + ')');
    const hip = [x - 5,y + 7];
    for (const side of ['left','right']) {
      const [fx,fy,ft] = pose[side],ankle = [fx + 8 * sin(ft / DEGREES),fy - 8 * cos(ft / DEGREES)],knee = joint(hip,ankle,THIGH,SHIN,1);
      put(nodes[side].children[0],'d','M' + hip + 'L' + knee + 'L' + ankle);
      put(nodes[side].children[1],'transform','translate(' + fx + ' ' + fy + ') rotate(' + ft + ')');
    }
    for (const side of ['near','far']) {
      const shoulder = side === 'near' ? turn(-10,2) : turn(8,5),[hx,hy,ht] = pose[side];
      const long = hypot(hx - shoulder[0],hy - shoulder[1]) || 1,fit = min(1,(2 * ARM - .1) / long),hand = [mix(shoulder[0],hx,fit),mix(shoulder[1],hy,fit)];
      put(nodes[side].children[0],'d','M' + shoulder + 'L' + joint(shoulder,hand,ARM,ARM,-1) + 'L' + hand);
      put(nodes[side].children[1],'transform','translate(' + hand + ') rotate(' + ht + ')');
    }
    const age = clock() - blinkAt,lid = age < BLINK ? max(.08,abs(age - BLINK / 2) * 10) : 1;
    // A breath follows each blink, so the clown is alive without a drawing that always runs.
    const breath = age > BLINK && age < BLINK + BREATH ? .028 * sin(PI * (age - BLINK) / BREATH) ** 2 : 0,s = pose.stretch + breath;
    put(nodes.squash,'transform','translate(0 11) scale(' + HEAD + ') scale(' + 1 / s + ' ' + s + ') translate(-16 -32)');
    // An eye closes, and opens again in the shape of the feeling.
    const mood = pose.show.glad > pose.show.fail ? 'glad' : 'fail',feeling = max(pose.show.glad,pose.show.fail),shut = min(1,abs(1 - 2 * feeling)),isFelt = feeling > .5;
    for (const eye of eyes) {
      put(eye.lid,'transform','translate(' + pose.eyeX * (eye.isRound ? .3 : 1) + ' ' + pose.eyeY * (eye.isRound ? .3 : .6) + ') scale(' + max(1,pose.open) + ' ' + pose.open * lid * shut + ')');
      if (eye.isRound) put(eye.pupil,'transform','translate(' + pose.eyeX * .8 + ' ' + pose.eyeY * .7 + ')');
      put(eye.lid,'opacity',+!isFelt);
      put(eye.mood,'opacity',+isFelt);
      put(eye.mood,'transform','scale(1 ' + shut + ')');
      for (const line of eye.mood.children) put(line,'d',MOODS[mood]);
    }
    const talk = max(0,pose.mouth),{hat,nose:[u,v]} = face;
    put(nodes.mouth,'cy',v + 4.4 + 1.7 * talk);
    put(nodes.mouth,'rx',(2.6 + .7 * talk) * part(talk,.02,.1));
    put(nodes.mouth,'ry',(.7 + 2.5 * talk) * part(talk,.02,.1));
    put(nodes.nose,'transform','translate(' + u + ' ' + (v - 1.3 * talk) + ')');
    // On the head the hat follows its stretch. In the air and on the ground it has a place of its own.
    const [ox,oy,ot] = pose.hat,b = tilt / DEGREES,px = (hat.x + ox - 16) * HEAD / s,py = 11 + (hat.y + oy - 32) * HEAD * s;
    const on = [x + px * cos(b) - py * sin(b),y + px * sin(b) + py * cos(b)],size = HEAD * hat.size;
    put(nodes.hat,'transform','translate(' + mix(on[0],offX,away) + ' ' + mix(on[1],offY,away) + ') rotate(' + (mix(tilt + hat.turn + ot,offTurn,away) + spin) + ') scale(' + size + ')');
    // Confetti must not cover the face.
    let front = '',behind = '';
    for (const [name,share] of Object.entries(pose.show)) {
      if (share < .02) continue;
      const drawn = '<g opacity="' + share + '">' + extras[name](name === 'fail' ? pose.at : motion.clock(name),face.look) + '</g>';
      if (name === 'glad') behind += drawn;
      else front += drawn;
    }
    nodes.behind.innerHTML = behind;
    nodes.extra.innerHTML = front;
    view.dataset.pose = motion.doing();
  }
  function tick() {
    const now = clock(),dt = now - last,age = now - blinkAt;
    last = now;
    // The window was away. The clown is where he must be, and does not catch up.
    paint(dt > 1 && !motion.isStill() ? motion.place() : motion.step(min(dt,.05)));
    if (!motion.isStill() || age < BLINK) frame = requestAnimationFrame(tick);
    // A breath is so slow that 15 pictures in a second are enough.
    else if (age < BLINK + BREATH) timer = setTimeout(tick,66);
    else timer = setTimeout(blink,BLINK_EVERY * 1000 * (.7 + Math.random() * .6));
  }
  function blink() {
    // The eyes of a clown on the ground are crosses.
    if (state === 'fail') return;
    last = blinkAt = clock();
    motion.wave();
    run();
  }
  function run() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    if (!nodes || view.hidden || !isOnScreen) return;
    // One picture for each state: the clearest moment of its movement.
    if (reduced.matches) return paint(motion.place(state,state === 'glad' ? .26 : .3));
    tick();
  }
  /** Draw from now on. A still clown did not count the time. */
  function wake() {
    last = clock();
    run();
  }
  new IntersectionObserver(entries => {
    const was = isOnScreen;
    isOnScreen = entries.at(-1).isIntersecting;
    if (was === isOnScreen) return;
    motion.place(state);
    wake();
  }).observe(view);
  reduced.addEventListener('change',() => {motion.place(state);wake()});
  return {
    view,wake,
    /** next: a face in layers, from clowns/face. */
    dress(next) {
      face = next;
      view.innerHTML = draw(face);
      eyes = [...view.querySelectorAll('.lid')].map((lid,i) => ({lid,pupil:lid.querySelector('.pupil'),mood:lid.nextElementSibling,isRound:!!face.eyes[i].white}));
      nodes = Object.fromEntries(['ball','stripes','far','right','left','near','head','squash','nose','hat','mouth','extra','behind'].map(name => [name,view.querySelector('.' + name)]));
      wake();
    },
    /** The state of the chat. isAtOnce: without a way to it. */
    show(next, isAtOnce) {
      if (next === state && !isAtOnce) return;
      state = next;
      if (isAtOnce) motion.place(next);
      else motion.show(next);
      wake();
    },
    /** A movement of its own. */
    move(name) {
      if (reduced.matches || !motion.move(name)) return false;
      wake();
      return true;
    },
    frames:() => frames
  };
}
module.exports = Object.assign(createClownFigure,{moves,states});
