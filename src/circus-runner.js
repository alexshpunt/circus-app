// The clown from the side: he runs in place and spins the ball under his feet.
const { play, circusBall, glove, shoe, costume, suit } = require('circus');
const { sin, cos, PI, asin, acos, atan2, hypot, min } = Math;
const DEGREES = 180 / PI;
const TAU = 2 * PI;

const BALL = { radius: 35, center: 113 };
// One step cycle of both legs, in seconds.
const CYCLE = .64;
// The part of the cycle in which a foot stands on the ball. Below a half, both feet are in the air between the steps.
const STANCE = .42;
// A foot lands and leaves at this angle from the top of the ball.
const REACH = .4;
// The planted foot and the ball under it move together.
const SPIN = 2 * REACH / (STANCE * CYCLE);
const LEAN = 9;
const THIGH = 14, SHIN = 14, UPPER_ARM = 10.5, FOREARM = 10.5;

const leg = side => `<g class="${side} leg">
  <path class="trousers" fill="none" stroke="${suit}" stroke-width="8.4" stroke-linecap="round" stroke-linejoin="round"/>${shoe}
</g>`;
const arm = (side, color) => `<g class="${side} arm">
  <path class="sleeve" fill="none" stroke="${color}" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/>${glove}
</g>`;

const drawRunner = () => `<svg class="performance" aria-hidden="true" viewBox="-122 0 244 160">
  ${circusBall()}
  ${arm('far', suit)}${leg('far')}${leg('near')}
  <g class="tent">
    <path fill="${suit}" d="M-1 19Q13 14 15 7V2H17V7Q18 13 28 17L26 21 25 28Q15 31 3 28L4.5 22Z"/>
    <path class="flag" fill="#f74230"/>
    <path fill="#fff4d9" d="M18 14Q20 17 24 18C28 19 29 26 25 29Q20 32 16 28C13 25 14 19 18 14"/>
    <ellipse class="eye" cx="23" rx="1" ry="1.65" fill="#282049"/>
    <path d="M20.5 27Q22.5 29.3 25 28" fill="none" stroke="#282049" stroke-width="1.1" stroke-linecap="round"/>
    <circle cx="28" cy="24" r="3.5" fill="#ef382d"/>
  </g>
  ${arm('near', costume('#40366e'))}
</svg>`;

const move = (node, value) => node.setAttribute('transform', value);
const mix = (from, to, t) => from + (to - from) * t;
const smooth = t => t * t * (3 - 2 * t);

// Where the sole of a foot is, and how it is turned. phase: 0 to 1, from one landing to the next.
function footAt(phase) {
  const planted = phase < STANCE;
  const t = planted ? phase / STANCE : (phase - STANCE) / (1 - STANCE);
  const angle = planted ? mix(REACH, -REACH, t) : mix(-REACH, REACH, smooth(t));
  // The heel goes up behind first, then the knee brings the foot forward.
  const lift = planted ? 0 : 13 * sin(PI * t ** .8);
  const pitch = planted ? 0 : 62 * sin(PI * min(1, t * 1.25)) - 14 * sin(PI * t ** 3);
  const distance = BALL.radius + lift - .75;
  return { x: distance * sin(angle), y: BALL.center - distance * cos(angle), turn: angle * DEGREES + pitch };
}

// The joint between two bones. bend: 1 for a knee, -1 for an elbow.
function joint(from, to, upper, lower, bend) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const length = min(hypot(dx, dy), upper + lower - .01);
  const inside = acos((upper ** 2 + length ** 2 - lower ** 2) / (2 * upper * length));
  const angle = atan2(dy, dx) - bend * inside;
  return { x: from.x + upper * cos(angle), y: from.y + upper * sin(angle) };
}

function runnerPainter(stage) {
  const part = name => stage.querySelector('.' + name);
  const ball = part('ball'), stripes = part('stripes'), tent = part('tent'), flag = part('flag'), eye = part('eye');
  move(ball, `translate(0 ${BALL.center})`);

  const limb = selector => part(selector).children;
  function paintLeg([trousers, boot], phase, hip) {
    const foot = footAt(phase % 1);
    const turn = foot.turn / DEGREES;
    const ankle = { x: foot.x + 8 * sin(turn), y: foot.y - 8 * cos(turn) };
    const knee = joint(hip, ankle, THIGH, SHIN, 1);
    trousers.setAttribute('d', `M${hip.x} ${hip.y}L${knee.x} ${knee.y} ${ankle.x} ${ankle.y}`);
    move(boot, `translate(${foot.x} ${foot.y}) rotate(${foot.turn})`);
  }
  function paintArm([sleeve, hand], phase, shoulder, rest) {
    const swing = cos(TAU * phase);
    // Angles from straight down, forward is positive.
    const upper = rest + .8 * swing;
    const lower = upper + 1.15 + .05 * swing;
    const elbow = { x: shoulder.x + UPPER_ARM * sin(upper), y: shoulder.y + UPPER_ARM * cos(upper) };
    const wrist = { x: elbow.x + FOREARM * sin(lower), y: elbow.y + FOREARM * cos(lower) };
    sleeve.setAttribute('d', `M${shoulder.x} ${shoulder.y}L${elbow.x} ${elbow.y} ${wrist.x} ${wrist.y}`);
    move(hand, `translate(${wrist.x} ${wrist.y}) rotate(${90 - lower * DEGREES})`);
  }
  const legs = { near: limb('near.leg'), far: limb('far.leg') };
  const arms = { near: limb('near.arm'), far: limb('far.arm') };

  return function paint(time) {
    const phase = time / CYCLE;
    // The body is lowest in the middle of each stand and highest between the steps.
    const nose = 43 + 1.8 * cos(2 * TAU * (phase - STANCE / 2));
    move(stripes, `rotate(${-SPIN * time * DEGREES})`);
    move(tent, `translate(0 ${nose}) rotate(${LEAN}) scale(1.71) translate(-16 -24)`);
    const hip = { x: -5, y: nose + 7 }, shoulder = { x: -10, y: nose + 2 };
    paintLeg(legs.near, phase, hip);
    paintLeg(legs.far, phase + .5, hip);
    // Each arm swings with the leg of the other side. The near one stays behind, so that it does not cover the face.
    paintArm(arms.near, phase + .5, shoulder, -.75);
    paintArm(arms.far, phase, { x: shoulder.x + 18, y: shoulder.y + 3 }, -.2);
    const flap = sin(14 * time) + .5 * sin(2 * TAU * phase);
    flag.setAttribute('d', `M17 1Q12 ${4 - flap} 5 ${2 + flap * 1.6}L9 ${7 + flap} 17 6Z`);
    const blink = Math.max(.08, min(1, Math.abs((time % 3.4) - 2.3) * 13));
    move(eye, `translate(0 20.4) scale(1 ${blink})`);
  };
}

exports.mount = holder => play(holder, drawRunner, runnerPainter);
