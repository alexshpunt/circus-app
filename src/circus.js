// windows/icon.py reads the two paths and the nose above logo for the Windows icon.
const mark = `<path fill="#282049" d="M1 18Q14 14 15 7V2H17V7Q18 14 31 18L28 21 30 29H24Q17 23 16 13Q15 23 8 29H2L4 21Z"/>
  <path fill="#f74230" d="M15 1Q20 4 26 2L22 7 15 6Z"/>`;
const noseMark = '<circle cx="16" cy="24" r="3.5" fill="#ef382d"/>';
// Cloth lies against the page. Eyes and the outline of a glove lie against cream.
const costume = color => `light-dark(${color},color-mix(in srgb,${color} 35%,white))`;
const suit = costume('#282049');
const logo = require('themes/glyphs').withGlyph(`<svg viewBox="0 0 32 32" aria-hidden="true"
    style="color:${costume(require('edition').tent)}">
  <g class="circus-tent" style="display:var(--circus-tent,inline)">${mark.replace('#282049','currentColor')}${noseMark}</g>
  <g class="minimal-tent" style="display:var(--minimal-tent,none)">
    <path fill="currentColor" d="M1 29L15 8V2H17V8L31 29H23L16 15L9 29Z"/>
    <path fill="currentColor" d="M15 1L26 4L15 7Z"/>
    ${noseMark.replace('#ef382d','currentColor')}
  </g>
</svg>`,'tent');
exports.logo = logo;
// Two quiet faces: one greets the user and one keeps watch during work.
function minimalFace(busy) {
  const eyes = busy ? 'M10 15h2m4 0h2m4 0h.1' : 'M11 13v3m10-3v3m-8 4q3 3 6 0';
  return `<svg class="minimal-face" aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="var(--main-tone,currentColor)" stroke-width="2" stroke-linecap="round">
    <rect x="3" y="7" width="26" height="20" rx="8" fill="var(--face-fill,none)"/><path d="M16 7V3m-2 0h4"/><path d="${eyes}"/></svg>`;
}
// A tent and a clown of letters. The cursor blinks as in a console.
const tentText = String.raw`      |>
      /\
     /  \
    / || \
   /  ||  \
  /___||___\
`.trimEnd();
const clownText = String.raw`   .---.
  ( o o )
 o(  *  )o
   '-v-'`;
const terminalFace = busy => `<pre class="terminal-face minimal-face" aria-hidden="true">${busy ? clownText : tentText}</pre>`;
// The name is no button, so it is flat, and it moves the window like the rest of the header.
exports.brand = `<span class="circus-brand">${logo}<span>${require('edition').name}</span></span>`;

function circusBall() {
  const colors = ['#fa4333', '#ffe497', '#1aaea9', '#ffc533', '#f9583a', '#ffe497', '#4875d6', '#ffc533'];
  // Meridians meet a little off center. Only the panels rotate, not the light.
  const panels = colors.map((fill, i) => {
    const edge = angle => {
      const a = angle * Math.PI / 4;
      return [35 * Math.cos(a), 35 * Math.sin(a)];
    };
    const [x, y] = edge(i), [u, v] = edge(i + 1);
    return `<path fill="${fill}" stroke="${fill}" stroke-width=".45"
      d="M-9 -8 Q${x * .66} ${y * .66} ${x} ${y} A35 35 0 0 1 ${u} ${v} Q${u * .66} ${v * .66} -9 -8"/>`;
  }).join('');
  return `<defs>
    <radialGradient id="ballLight" cx=".32" cy=".24" r=".79">
      <stop stop-color="#fff" stop-opacity=".21"/>
      <stop offset=".54" stop-color="#fff" stop-opacity="0"/>
      <stop offset=".86" stop-color="#421745" stop-opacity=".13"/>
      <stop offset="1" stop-color="#421745" stop-opacity=".25"/>
    </radialGradient>
    <radialGradient id="floorShadow">
      <stop stop-color="#4c2941" stop-opacity=".23"/>
      <stop offset="1" stop-color="#4c2941" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <g class="ball">
    <ellipse cy="36" rx="39" ry="5" fill="url(#floorShadow)"/>
    <g class="stripes">${panels}
      <circle cx="-9" cy="-8" r="6.4" fill="#fff5d5"/>
      <circle cx="-9" cy="-8" r="3.6" fill="#f94332"/>
    </g>
    <circle r="35.2" fill="url(#ballLight)"/>
  </g>`;
}

const glove = `<g class="glove">
  <path d="M-3 -3 Q-5 -9 -1 -8 L2 -5 Q9 -9 9 -5 Q12 -3 9 0 Q10 3 6 4 Q2 6 -3 3Z"
    fill="#fff7df" stroke="#282049" stroke-width="1.6" stroke-linejoin="round"/>
  <rect x="-5" y="-4.8" width="4.3" height="9.6" rx="1.7" fill="#ffb823"/>
</g>`;
const shoe = `<g class="shoe">
  <path d="M-4 -9 L3 -9 L4 -6 C10 -13 17 -8 15 -2 Q14 0 8 0 H-3 Q-6 0 -4 -9" fill="#ed3528"/>
  <path d="M-4 -2 Q4 -1 15 -3 Q16 -.5 12 0 H-3 Q-5 0 -4 -2" fill="#9c2341"/>
  <path d="M8 -7 Q10 -8 12 -7" fill="none" stroke="#ffafa0" stroke-width="1.5" stroke-linecap="round"/>
  <rect x="-5" y="-11" width="9.5" height="3.8" rx="1.5" fill="#ffbf31"/>
</g>`;

function clownLimbs(side) {
  return `<g class="limbs" transform="scale(${side} 1)">
    <path class="sleeve" fill="none" stroke="${suit}" stroke-width="5.6" stroke-linecap="round"/>
    ${glove}
    <path class="trousers" fill="${suit}"/>
    ${shoe}
  </g>`;
}

function circusStage() {
  return `<button type="button" class="hop" aria-label="Make the clown jump" aria-disabled="true">
  <svg class="performance" aria-hidden="true" viewBox="-122 0 244 160">
    ${circusBall()}
    <g class="rider">
      ${clownLimbs(-1)}${clownLimbs(1)}
      <g class="tent">${mark.replace('#282049',suit)}
        <g class="face">
          <path fill="#fff4d9" d="M16 13 Q17 16 21 17 C26 18 26 26 20 29 Q16 32 12 29 C6 26 6 18 11 17 Q15 16 16 13"/>
          <g class="eyes" fill="#282049">
            <ellipse cx="12.6" rx="1" ry="1.65"/>
            <ellipse cx="19.4" rx="1" ry="1.65"/>
          </g>
          <path d="M13.5 27 Q16 29.8 18.5 27" fill="none" stroke="#282049" stroke-width="1.1" stroke-linecap="round"/>
        </g>
        ${noseMark}
      </g>
    </g>
  </svg></button>`;
}

function circusPainter(button, start) {
  const stage = button.querySelector('.performance');
  const { sin, cos, PI, max, min, asin, sqrt } = Math;
  const degrees = 180 / PI;
  const radius = 35, center = 113, landing = 1.15;
  const flight = .5;
  let hopAt = -Infinity, height = 0;
  button.onmousedown = event => event.preventDefault();
  button.onclick = () => {
    if (button.ariaDisabled === 'true') return;
    button.ariaDisabled = 'true';
    hopAt = (performance.now() - start) / 1000;
    // The flag can rise above the drawing, but not into the window caption.
    const dock = button.closest('.dockwrap');
    const matrix = stage.getScreenCTM();
    const room = dock ? (matrix.f - dock.getBoundingClientRect().top) / matrix.d : 32;
    height = min(32, max(0, room) + 6);
  };
  const part = name => stage.querySelector('.' + name);
  const ball = part('ball'), stripes = part('stripes'), rider = part('rider');
  const tent = part('tent'), canopy = tent.children[0], flag = tent.children[1], face = part('face'), eyes = part('eyes');
  const move = (node, value) => node.setAttribute('transform', value);
  const path = (node, value) => node.setAttribute('d', value);
  const progress = (t, a, b) => min(1, max(0, (t - a) / (b - a)));
  const smooth = t => t * t * (3 - 2 * t);

  function limbs(group, i) {
    const side = i ? 1 : -1;
    const [sleeve, hand, leg, boot] = group.children;
    return ({ phase, stride, spread, lean, hip, nose, jump, hop }) => {
      move(group, `translate(0 ${nose}) scale(${side * spread} ${spread}) translate(0 ${-nose})`);
      const step = phase + i * PI;
      const lift = max(0, -cos(step)) * stride + hop;
      const x = 9 + side * 5.6 * sin(step) * stride;
      // Keep the planted sole tangent to the ball even when the shoulders bounce.
      const tuck = 68 * (1 - jump) - 40 * sin(PI * jump);
      const y = center - sqrt(radius ** 2 - x ** 2) + .75 - 10 * lift + tuck;
      const tilt = asin(x / radius) * degrees - 33 * lift - 20 * (1 - spread);
      const knee = 17 + side * lean + 4 * lift;
      const waist = 14 + side * lean;
      path(leg, `M${waist - 5} ${hip - 5} Q${knee - 5} ${y - 14} ${x - 4} ${y - 8}
        L${x + 4} ${y - 7} Q${knee + 10} ${y - 10} ${waist + 6} ${hip - 5}Z`);
      move(boot, `translate(${x} ${y}) rotate(${tilt})`);
      const reach = 20 + spread * 17 + side * lean;
      const wave = side * 7 * sin(phase + .7) * stride;
      const wrist = nose + 7 - spread * 12 + wave - 9 * (1 - stride) - 6 * hop;
      path(sleeve, `M${waist} ${nose - 1} Q${reach - 10} ${nose + 9 + wave} ${reach} ${wrist}`);
      move(hand, `translate(${reach} ${wrist}) rotate(${wave * 3 - 20})`);
    };
  }
  const sides = Array.from(stage.querySelectorAll('.limbs'), limbs);

  return function paint(time) {
    const elapsed = max(0, time - landing);
    const jump = progress(time, .49, landing);
    const spread = smooth(progress(time, .52, .87));
    const age = time - hopAt;
    const t = progress(age, 0, flight);
    const hop = 4 * t * (1 - t);
    if (time >= landing && age >= flight && button.ariaDisabled === 'true') button.ariaDisabled = 'false';
    const stride = smooth(progress(time, landing, landing + .19)) * (1 - hop);
    const squash = sin(PI * progress(time, .31, .55));
    const rebound = sin(PI * progress(min(elapsed, age - flight), 0, .18));
    const travel = 48 * sin(elapsed * 1.16);
    const roll = travel - (1 - jump) * (37 + 121 * (1 - jump));
    const phase = PI * travel / 15;
    const lean = stride * (2.7 * sin(phase) - travel / 16);
    const nose = 119 - 68 * jump - 32 * sin(PI * jump) + 2 * squash + 4 * rebound
      - 2.4 * cos(phase) ** 2 * stride;
    const scale = 1.5 + .21 * spread;
    const stretch = 1 - .21 * squash - .13 * rebound;
    ball.setAttribute('opacity', smooth(progress(jump, 0, .28)));
    move(ball, `translate(${roll} ${center})`);
    move(stripes, `rotate(${roll / radius * degrees})`);
    move(rider, `translate(${travel} ${-height * hop})`);
    for (const draw of sides) draw({ phase, stride, spread, lean, hip: nose + 6, nose, jump, hop });
    move(tent, `translate(${lean} ${nose}) rotate(${lean * 1.5}) scale(${scale / stretch} ${scale * stretch}) translate(-16 -24)`);
    const flap = (sin(12 * time) + .55 * sin(phase)) * spread;
    const hem = 29 - 4.5 * spread;
    path(canopy, `M1 18Q14 14 15 7V2H17V7Q18 14 31 18L28 21 ${30 - 2 * spread} ${hem}H24Q17 23 16 13Q15 23 8 ${hem}H${2 + 2 * spread}L4 21Z`);
    path(flag, `M15 1 Q20 ${4 - flap} 26 ${2 + flap * 1.6} L22 ${7 + flap} 15 6Z`);
    move(face, `translate(16 24) scale(${spread}) translate(-16 -24)`);
    const blink = max(.08, min(1, Math.abs((time % 3.4) - 2.3) * 13));
    move(eyes, `translate(${.62 * cos(elapsed * 1.16)} 20.2) scale(1 ${blink})`);
  };
}

// A scene that always runs takes half of the pictures of the screen. Each one costs as much as the whole window has in it, and the eye
// sees no difference in a clown that walks.
const PAUSE = 24;
/** Draws the next picture of a scene. Returns what stops it. */
function nextPicture(draw) {
  let frame;
  const timer = setTimeout(() => {frame = requestAnimationFrame(draw);},PAUSE);
  return () => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
  };
}

// Plays a scene while its holder is on the screen. With reduced motion the tent stands still.
function play(holder, draw, createPainter) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false, stop = () => {};
  function update() {
    stop();
    if (document.documentElement.dataset.mascots === 'Terminal') {
      holder.innerHTML = terminalFace(draw !== circusStage);
      return;
    }
    if (document.documentElement.dataset.mascots === 'Minimal') {
      holder.innerHTML = minimalFace(draw !== circusStage);
      return;
    }
    if (!visible || reduced.matches) {
      holder.innerHTML = reduced.matches ? logo : '';
      return;
    }
    holder.innerHTML = draw();
    const start = performance.now();
    const paint = createPainter(holder.firstElementChild, start);
    function frame(now) {
      paint(Math.max(0, now - start) / 1000);
      stop = nextPicture(frame);
    }
    frame(start);
  }

  // Switching chats hides the whole session frame. Sending a message hides just the greeting.
  // While the page is busy, several changes come at once. Only the last one is true now.
  new IntersectionObserver(entries => {
    visible = entries.at(-1).isIntersecting;
    update();
  }).observe(holder);
  new MutationObserver(update).observe(document.documentElement,{attributeFilter:['data-mascots']});
  reduced.addEventListener('change', update);
}

exports.mount = holder => play(holder, circusStage, circusPainter);
Object.assign(exports, { play, nextPicture, circusBall, glove, shoe, costume, suit });
