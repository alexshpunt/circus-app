// Two places in one chat. Turns stay in #chat in journal order, with their original controls and event handlers.
const place = require('reading-place');
const {isInline} = require('contents/places');
const key = 'circus.keep-reading';
const minimum = 361; // The same space as the chat beside the side panel.

function preference() {
  let keep = true;
  const enabled = () => {
    try {return localStorage.getItem(key) !== 'off'} catch {return keep}
  };
  const box = document.createElement('div');
  box.className = 'button-plate';
  box.innerHTML = '<button title="Keep the reading position">Keep place</button><button title="Go to the end of the chat">Jump to latest</button>';
  function paint() {
    box.firstChild.setAttribute('aria-pressed',enabled());
    box.lastChild.setAttribute('aria-pressed',!enabled());
  }
  box.onclick = ({target}) => {
    if (!target.matches('button')) return;
    keep = target === box.firstChild;
    try {localStorage.setItem(key,keep ? 'on' : 'off')} catch {}
    paint();
  };
  return {enabled,section:{title:'After a chat annotation',scope:'all chats',box,paint}};
}

module.exports = function reading({main,chat,jump,panels,zoom,atEnd,scrollToEnd,updateJump,running}) {
  const {enabled,section} = preference();
  const layer = document.createElement('div'),back = document.createElement('div');
  layer.className = 'reading-layer';
  layer.innerHTML = `<div id="readingGrip" role="separator" aria-label="Latest messages width" aria-orientation="vertical"
    tabindex="0" title="Drag to resize · Double-click to reset"></div>
    <div class="latest-head">Latest<button class="icon-button">${require('cross').cross}</button></div>`;
  const grip = layer.firstChild,head = layer.lastChild,close = head.lastChild;
  main.append(layer);
  back.className = 'reading-return';
  back.innerHTML = '<button class="jump" title="Return to the text you were reading">Back to reading</button>';
  jump.after(back);
  const dock = jump.parentElement;
  let latest,first,width,wide = false,onLatest = false,restoreReading,restoreLatest;
  const active = () => first !== undefined;
  const reading = () => active() && (wide || !onLatest);

  // The slot puts the new turns in a separate scrollport without moving any DOM nodes or reloading an embedded page.
  function makeColumn() {
    const root = chat.attachShadow({mode:'open'});
    root.innerHTML = `<slot></slot><div role="region" aria-label="Latest messages" tabindex="0"><slot name="latest"></slot></div>
      <style>
        div {box-sizing:border-box;position:absolute;grid-area:2/1/3/2;inset:var(--latest-head) 0 0 auto;width:var(--latest-width);
          padding:0 var(--chat-inset) var(--dock-space);scroll-padding-bottom:var(--dock-space);overflow:auto;
          mask-image:linear-gradient(to bottom,black calc(100% - var(--cutoff) - var(--cutoff-fade,0px)),transparent calc(100% - var(--cutoff))),linear-gradient(to left,black 10px,transparent 10px);
          scrollbar-width:thin;scrollbar-gutter:stable;overscroll-behavior:contain}
        div[hidden] {display:none}
      </style>`;
    latest = root.querySelector('div');
    latest.onscroll = () => {
      if (!wide || !latest.clientHeight) return;
      if (atEnd(latest)) restoreLatest = undefined;
      else if (latest.scrollTop < latest.followTop || restoreLatest) restoreLatest = place(chat,latest);
      latest.followTop = latest.scrollTop;
    };
    new ResizeObserver(follow).observe(latest);
  }
  function follow() {
    if (wide && !restoreLatest && latest.clientHeight) scrollToEnd(latest);
  }
  function assign(row) {
    const right = wide && row.number >= first;
    if (right === (row.slot === 'latest')) return;
    if (right) row.slot = 'latest';
    else row.removeAttribute('slot');
  }
  function showColumn(show) {
    if (wide === show) return;
    wide = show;
    if (!latest) makeColumn();
    latest.hidden = !wide;
    main.classList.toggle('reading-wide',wide);
    for (const row of chat.children) assign(row);
    if (wide) layer.append(jump);
    else dock.insertBefore(jump,back);
  }
  function resume(column) {
    if (restoreLatest) restoreLatest(column);
    else scrollToEnd(column);
    column.followTop = column.scrollTop;
  }
  function fit() {
    const space = layer.clientWidth;
    if (!active() || !space || !chat.clientHeight) return;
    const max = space - minimum;
    const size = Math.round(Math.max(minimum,Math.min(max,width ?? space * 0.4)));
    // Only the project layout has a grid track independent of Activity and the side panel.
    showColumn(!!panels && max >= minimum);
    if (wide) {
      main.style.setProperty('--latest-width',size + 'px');
      grip.setAttribute('aria-valuemin',minimum);
      grip.setAttribute('aria-valuemax',max);
      grip.setAttribute('aria-valuenow',size);
      grip.setAttribute('aria-valuetext',size + ' pixels');
      resume(latest);
    }
    back.classList.toggle('show',!wide && onLatest);
    chat.follow = !reading() && !restoreLatest;
    chat.isHeld = reading();
    if (reading()) restoreReading(chat);
    else resume(chat);
    chat.followTop = chat.scrollTop;
    updateJump();
  }
  new ResizeObserver(fit).observe(layer);
  require('panels/column-grip')(grip,{zoom,resize(size) {width = size;fit()},reset() {width = undefined;fit()}});

  function start(marks,places) {
    if (active() || !chat.clientHeight || atEnd(chat) || !enabled()) return;
    const mark = marks.findLast(mark => mark.turn && !mark.side || isInline(mark));
    if (!mark) return;
    const range = mark.turn && places.rangeOf(mark,chat);
    const block = range?.startContainer?.parentElement?.closest('p,li,pre,summary,.bubble');
    restoreReading = place(chat,chat,block);
    first = chat.lastElementChild.number + 1;
    fit();
  }
  function finish(stayAtEnd) {
    showColumn(false);
    first = undefined;
    onLatest = false;
    back.classList.remove('show');
    chat.follow = stayAtEnd;
    chat.isHeld = !stayAtEnd;
    if (stayAtEnd) scrollToEnd(chat);
    else restoreReading(chat);
    restoreReading = restoreLatest = undefined;
    chat.followTop = chat.scrollTop;
    updateJump();
  }
  function toLatest() {
    if (wide) return finish(true);
    onLatest = true;
    restoreLatest = undefined;
    fit();
  }
  back.firstChild.onclick = () => {
    onLatest = false;
    fit();
  };
  close.onclick = () => finish(!wide);

  // On a transition to one column show the one that the user last worked in.
  const inLatest = event => wide && event.composedPath().includes(latest);
  function choose(event) {
    if (!wide) return;
    if (inLatest(event) || dock.contains(event.target)) onLatest = true;
    else if (chat.contains(event.target)) onLatest = false;
  }
  // Sending a comment can focus the composer without the reader choosing it.
  for (const name of ['wheel','pointerdown','keydown','input']) main.addEventListener(name,choose,{passive:true});
  function scrolled() {
    if (!active()) return;
    if (reading()) {
      if (!chat.isHeld && atEnd(chat)) return finish(true);
      chat.follow = false;
      if (chat.scrollTop !== chat.followTop) {
        restoreReading = place(chat);
        chat.followTop = chat.scrollTop;
      }
    } else restoreLatest = atEnd(chat) ? undefined : place(chat);
  }
  function paint() {
    const returning = active() && !wide && onLatest;
    const holder = returning ? back : head;
    if (close.parentElement !== holder) holder.append(close);
    const title = returning ? 'Stay at the end' : 'Close latest messages and keep reading';
    if (close.title !== title) {
      close.title = title;
      close.setAttribute('aria-label',title);
    }
    const label = reading() && !wide && running() ? 'Jump to latest · Working…' : 'Jump to latest';
    if (jump.textContent !== label) jump.textContent = label;
    jump.classList.toggle('show',reading() || !active() && chat.follow === false && !atEnd(chat));
  }
  return {section,start,active,reading,assign,follow,paint,scrolled,inLatest,toLatest};
};
