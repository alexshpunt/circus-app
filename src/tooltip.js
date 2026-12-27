// Shows the title of a button soon after the pointer comes to rest on it. The one of the system comes late and is easy to miss.
// The title stays the source: it moves out only while this tooltip shows, so that there are never two.
const WAIT = 400;
// The next button of a row answers at once.
const WARM = 500;
const GAP = 4,EDGE = 4;

// The window around the chats has a document of its own, so it starts its own tooltips. Its home has the styles.
module.exports = function startTooltips({page = window,home = page.document.body} = {}) {
  const {document} = page;
  const tip = document.createElement('div');
  tip.className = 'tooltip';
  tip.popover = 'manual';
  tip.setAttribute('aria-hidden','true');
  let button = null,text = '',named = false,timer,watch,closed = -Infinity,spot = '';

  function place() {
    const scale = tip.currentCSSZoom || 1;
    const at = button.getBoundingClientRect(),box = tip.getBoundingClientRect();
    const below = at.bottom + GAP;
    // A real web page lies over everything of the app, so nothing can show in its place.
    const site = [...document.querySelectorAll('.site-place')].some(page => {
      const {left,right,top,bottom,width} = page.getBoundingClientRect();
      return width && at.right > left && at.left < right && below < bottom && below + box.height > top;
    });
    const above = site || below + box.height > page.innerHeight - EDGE;
    const left = Math.max(EDGE,Math.min(at.left + (at.width - box.width) / 2,page.innerWidth - box.width - EDGE));
    tip.style.left = left / scale + 'px';
    tip.style.top = (above ? Math.max(EDGE,at.top - GAP - box.height) : below) / scale + 'px';
  }
  function show() {
    text = button.title;
    if (!text || !button.isConnected) return;
    // An icon button can have its name for a screen reader only in the title.
    named = !button.hasAttribute('aria-label') && !button.textContent.trim();
    if (named) button.setAttribute('aria-label',text);
    button.title = '';
    tip.textContent = text;
    if (!tip.isConnected) home.append(tip);
    tip.showPopover();
    place();
    // A list can draw its rows again under the pointer. Then the button is gone without any event.
    watch = setInterval(() => {if (!button?.isConnected) leave()},200);
  }
  function hide() {
    clearTimeout(timer);
    clearInterval(watch);
    if (tip.isConnected && tip.matches(':popover-open')) {
      tip.hidePopover();
      closed = performance.now();
      // The app can give a new title in the meantime.
      button.title ||= text;
      if (named) button.removeAttribute('aria-label');
    }
  }
  function leave() {
    hide();
    button = null;
  }
  function follow(event) {
    // Only the hand starts a tooltip, not a list that moves under a pointer at rest.
    const at = event.screenX + ',' + event.screenY,moved = at !== spot;
    spot = at;
    const next = event.pointerType !== 'touch' && event.composedPath().find(element => element.matches?.('button')) || null;
    if (next === button) return;
    leave();
    if (!moved || !next?.title || event.buttons) return;
    button = next;
    if (performance.now() - closed < WARM) show();
    else timer = setTimeout(show,WAIT);
  }
  // After the button under the pointer was replaced, the browser sends only moves.
  for (const event of ['pointerover','pointermove']) document.addEventListener(event,follow,{capture:true,passive:true});
  document.documentElement.addEventListener('pointerleave',leave);
  // After a press the tooltip stays away until the pointer comes back.
  function press() {
    hide();
    closed = -Infinity;
  }
  for (const event of ['pointerdown','keydown','wheel']) document.addEventListener(event,press,{capture:true,passive:true});
  page.addEventListener('blur',leave);
};
