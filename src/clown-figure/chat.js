// The clown of this chat as a moving figure: where it stands, and what it does by the state of the chat.
//
// place: 'margin' is the free space beside the text, and 'field' is on the message field, for a window without such a space.
const createClownFigure = require('clown-figure/figure');
const {faceOf} = require('clowns/face');
const GLAD_MS = 2600,HOLD_MS = 800,OPENING_MS = 1200,GAP = 24,MIN = 96,MAX = 168;
const BUSY = ['think','work','talk'];

/** parts: {main, chat, stack}. look(): {color, icon}, or nothing when no clown is in this chat. isOn(): the choice of the user. changed(): the dock has another height. */
module.exports = function createClownChat({parts:{main,chat,stack},look,isOn,changed}) {
  const figure = createClownFigure(),{view} = figure;
  let dressed,wasWorking = false,gladUntil = 0,held,shown = 'rest',wanted = 'rest',openedAt = 0,turn,last;
  const speaking = new Set();
  function settle(state) {
    if (performance.now() - openedAt < OPENING_MS) {
      clearTimeout(held);
      wanted = shown = state;
      return figure.show(state,true);
    }
    if (state === wanted) return;
    wanted = state;
    clearTimeout(held);
    const show = () => {
      shown = wanted;
      figure.show(shown);
    };
    // Thoughts, steps and words follow each other fast. The figure goes to the next one only when it lasts.
    if (BUSY.includes(state) && BUSY.includes(shown)) held = setTimeout(show,HOLD_MS);
    else show();
  }
  function stateOf({turn,isRunning,isFailed}) {
    if (isFailed || turn?.fault) return 'fail';
    if (speaking.size) return 'talk';
    if (turn?.waits) return 'ask';
    if (isRunning) return turn?.tools.some(call => call.live) ? 'work' : turn?.streaming ? 'talk' : 'think';
    if (wasWorking && turn?.notice !== 'Stopped.') {
      gladUntil = performance.now() + GLAD_MS;
      setTimeout(() => paint(),GLAD_MS + 20);
    }
    return performance.now() < gladUntil ? 'glad' : 'rest';
  }
  /** The free space between the text and the edge of the chat. */
  function margin() {
    const edge = main.getBoundingClientRect(),zoom = edge.width / main.offsetWidth || 1,right = chat.getBoundingClientRect().left + chat.clientWidth * zoom;
    return {free:(right - stack.getBoundingClientRect().right) / zoom - GAP,right:(edge.right - right) / zoom + GAP / 2};
  }
  function stand() {
    if (view.hidden) return;
    const {free,right} = margin(),was = view.dataset.place,place = free < MIN ? 'field' : 'margin';
    view.dataset.place = place;
    view.style.cssText = place === 'margin' ? '--size:' + Math.min(MAX,free) + 'px;right:' + right + 'px' : '';
    if (place === 'field') {if (view.nextElementSibling !== stack) stack.before(view)}
    else if (view.parentNode !== main) main.append(view);
    if (was !== place) changed();
  }
  /** now: {turn, isRunning, isFailed, isHome}, or nothing to paint the last one again. */
  function paint(now = last) {
    if (!now) return;
    last = now;
    const clothes = isOn() && !now.isHome && look(),was = view.hidden;
    view.hidden = !clothes;
    if (clothes) {
      if (was) openedAt = performance.now();
      const key = clothes.color + clothes.icon;
      if (dressed !== key) {
        dressed = key;
        figure.dress(faceOf(clothes));
      }
      if (turn !== now.turn) {
        turn = now.turn;
        gladUntil = 0;
      }
      const state = stateOf(now);
      wasWorking = !!now.isRunning && !now.turn?.waits;
      settle(state);
    }
    if (was !== view.hidden) {
      figure.wake();
      changed();
    }
    stand();
  }
  // A spoken message plays in its row of the chat. These events do not bubble.
  const hear = event => {
    if (!event.target.closest?.('.spoken')) return;
    if (event.type === 'playing') speaking.add(event.target);
    else speaking.delete(event.target);
    paint();
  };
  for (const name of ['playing','pause','ended','emptied']) chat.addEventListener(name,hear,true);
  new ResizeObserver(stand).observe(main);
  new ResizeObserver(stand).observe(stack);
  /** move(name): the agent wants a movement of its own. */
  return {view,paint,move(name) {if (!view.hidden) figure.move(name)}};
};
