// Sees in one window which way the user takes, and shows the tip at that place.
const shortcuts = require('shortcuts');
const {tips:all,find} = require('tips/catalogue');
const {tipHtml,goneHtml,css} = require('tips/card');

const STAYS = 20000;
// The long ways are presses on these buttons.
const LONG = {
  comment:'.feedback-popup:not(.wide) .tool[data-act=comment]',
  record:'.feedback-popup:not(.wide) .tool[data-act=voice]',
  panel:'#actToggle,#closePane',
  model:'#modelChip'
};
const PEN = '[title="Draw on the view"]';
const isSeen = element => !!element?.checkVisibility() && element.getClientRects().length > 0;

/** tips: see index.js. openSettings(): shows all tips. canSteer(): the agent works, and a message reaches it during the work. isMenuOpen(): a menu is open. textIcon: see card.js. */
module.exports = function watchTips({tips,openSettings,canSteer,isMenuOpen,textIcon}) {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
  const stack = document.querySelector('.compose-stack');
  let box,tip,timer,looking;

  function close() {
    clearTimeout(timer);
    box?.remove();
    box = tip = undefined;
  }
  // The time runs only while the user is not at the tip.
  function leaveLater() {
    clearTimeout(timer);
    if (box?.matches('.at-button')) timer = setTimeout(() => {
      if (!box) return;
      if (box.matches(':hover,:focus-within')) leaveLater();
      else close();
    },STAYS);
  }
  function placeAt(anchor) {
    document.body.append(box);
    box.popover = 'manual';
    box.showPopover();
    const at = anchor.getBoundingClientRect(),{offsetWidth:width,offsetHeight:height} = box;
    const below = at.bottom + 6 + height < innerHeight - 8;
    box.style.left = Math.max(8,Math.min(at.left + at.width / 2 - width / 2,innerWidth - width - 8)) + 'px';
    box.style.top = (below ? at.bottom + 6 : at.top - height - 6) + 'px';
  }
  function place(anchor) {
    const popup = anchor?.closest('.feedback-popup');
    if (popup) {
      box.classList.add('in-window');
      popup.append(box);
    } else if (isSeen(anchor)) {
      box.classList.add('at-button');
      placeAt(anchor);
    } else {
      box.classList.add('above-field');
      stack.querySelector('.draft-shell').before(box);
    }
  }
  function show(id, anchor) {
    close();
    tip = find(id);
    box = document.createElement('div');
    box.className = 'tip';
    box.setAttribute('role','status');
    box.innerHTML = tipHtml(tip,textIcon);
    box.onclick = press;
    place(anchor);
    leaveLater();
  }
  function press(event) {
    const action = event.target.closest('[data-tip]')?.dataset.tip;
    if (!action) return;
    if (action === 'never') {
      tips.setOff(tip.id,true);
      box.innerHTML = goneHtml();
      box.querySelector('[data-tip=undo]').focus({preventScroll:true});
      return leaveLater();
    }
    if (action === 'undo') tips.setOff(tip.id,false);
    const field = box.closest('.feedback-popup')?.querySelector('textarea');
    close();
    if (action === 'all') {
      // As a press outside: the window of the comment closes and keeps what the user wrote.
      if (field) document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
      openSettings();
    }
    else if (field) field.focus({preventScroll:true});
    else window.demo?.focusDraft();
  }
  // A tip at a button would lie over the menu that the button just opened, so it waits for the end of it.
  function afterMenu(run) {
    if (!isMenuOpen()) return run();
    clearTimeout(timer);
    timer = setTimeout(() => afterMenu(run),150);
  }
  function slow(id, anchor) {
    // The window of the comment opens with this press.
    if (!tips.slow(id)) return;
    setTimeout(() => {
      // The button can be another one by now: the one that closes the panel makes room for the one that opens it.
      const now = LONG[id] && anchor && !isSeen(anchor) ? [...document.querySelectorAll(LONG[id].replace(':not(.wide)',''))].find(isSeen) : anchor;
      afterMenu(() => show(id,now));
    },60);
  }
  function used(id) {
    tips.used(id);
    if (tip?.id === id) close();
  }

  const stop = new AbortController(),options = {capture:true,signal:stop.signal};
  // The comment closes at a press outside of its window. A tip at another place is not such a press.
  window.addEventListener('pointerdown',event => {
    if (box?.contains(event.target)) {
      if (!box.matches('.in-window')) event.stopImmediatePropagation();
      return;
    }
    if (box?.matches('.at-button')) close();
    const gesture = event.button === 0 && event.target.closest?.('#chat,#activity') && shortcuts.click(event);
    if (['comment','record'].includes(gesture)) used(gesture);
  },options);
  window.addEventListener('click',event => {
    const {target} = event;
    if (box?.contains(target)) return;
    for (const [id,selector] of Object.entries(LONG)) {
      const button = target.closest?.(selector);
      if (button) slow(id,button);
    }
    if (target.closest?.(PEN)) used('draw');
    // A page that the user opens from an answer needs a moment. A picture has its tools and a hint in sight already.
    else if (target.closest?.('#chat a')) lookForPen();
  },options);
  // The page that stood there before has a pen too, and the new one brings its own. So the same pen must be there for two looks.
  function lookForPen(before, tries = 20) {
    clearTimeout(looking);
    looking = setTimeout(() => {
      const pen = [...document.querySelectorAll(PEN)].find(isSeen);
      if (pen && pen === before) slow('draw',pen);
      else if (tries > 1) lookForPen(pen,tries - 1);
    },450);
  }
  window.addEventListener('keydown',event => {
    const id = shortcuts.command(event),inField = !!event.target.closest?.('#input,#rich');
    if (id === 'send' && inField) {
      if (box?.matches('.above-field')) close();
      if (canSteer()) slow('follow');
    } else if (all.some(({keys}) => keys && keys === id)) used(id);
  },options);
  window.addEventListener('pagehide',() => stop.abort());
  window.addEventListener('storage',tips.changedElsewhere,{signal:stop.signal});
  window.addEventListener('pagehide',tips.watch(() => {if (!tips.isOn()) close()}));
  return {close};
};
