// Shows where a link leads and the title of a button soon after the pointer comes to rest on it. The one of the system comes late and is easy to miss.
// The title stays the source: it moves out only while this tooltip shows, so that there are never two.
const {whereTo} = require('links/where');
const WAIT = 400;
// The next button of a row answers at once.
const WARM = 500;
const GAP = 4,EDGE = 4;

// The links of a draft are text.
const isLink = element => !!element.matches?.('a[href]') && !element.isContentEditable;

// A button can show more than its title. It answers the event `tooltip`: `detail.content` is the element to show, and next to
// `detail.beside` it covers nothing of that element. The title stays for a screen reader.

// The window around the chats has a document of its own, so it starts its own tooltips. Its home has the styles.
module.exports = function startTooltips({page = window,home = page.document.body} = {}) {
  const {document} = page;
  const tip = document.createElement('div');
  tip.className = 'tooltip';
  tip.popover = 'manual';
  tip.setAttribute('aria-hidden','true');
  // button: also a link, or the frame that has the link `inFrame`.
  let button = null,text = '',named = false,timer,watch,closed = -Infinity,spot = '',pointer = {},inFrame = null,beside = null;

  function place() {
    const scale = tip.currentCSSZoom || 1;
    const at = areaOf(),box = tip.getBoundingClientRect();
    const side = beside && beside.getBoundingClientRect().right + GAP;
    if (beside && side + box.width <= page.innerWidth - EDGE) {
      tip.style.left = side / scale + 'px';
      tip.style.top = Math.max(EDGE,Math.min(at.top,page.innerHeight - box.height - EDGE)) / scale + 'px';
      return;
    }
    const below = at.bottom + GAP;
    // A real web page lies over everything of the app. A tooltip in its place needs a hole in it, so it goes above the button.
    const site = [...document.querySelectorAll('.site-place')].some(page => {
      const {left,right,top,bottom,width} = page.getBoundingClientRect();
      return width && at.right > left && at.left < right && below < bottom && below + box.height > top;
    });
    const above = site || below + box.height > page.innerHeight - EDGE;
    const left = Math.max(EDGE,Math.min(at.left + (at.width - box.width) / 2,page.innerWidth - box.width - EDGE));
    tip.style.left = left / scale + 'px';
    tip.style.top = (above ? Math.max(EDGE,at.top - GAP - box.height) : below) / scale + 'px';
  }
  // In a page with a frame of its own, the frame tells where the link is (live-page/frame.js).
  function areaOf() {
    if (inFrame) {
      const {left,top} = button.getBoundingClientRect(),zoom = button.currentCSSZoom || 1,{box} = inFrame;
      return new DOMRect(left + box.left * zoom,top + box.top * zoom,box.width * zoom,box.height * zoom);
    }
    const lines = isLink(button) ? [...button.getClientRects()] : [];
    return lines.find(({top,bottom,left,right}) => pointer.y >= top && pointer.y <= bottom && pointer.x >= left && pointer.x <= right) ?? button.getBoundingClientRect();
  }
  function open(...content) {
    tip.replaceChildren(...content);
    if (!tip.isConnected) home.append(tip);
    tip.showPopover();
    place();
    // A list can draw its rows again under the pointer. Then the button is gone without any event.
    watch = setInterval(() => {
      if (!button?.isConnected) leave();
      else if (text && button.title) renew();
    },200);
  }
  function openAddress(href) {
    const [before,main,after] = whereTo(href,button);
    open(before,Object.assign(document.createElement('strong'),{textContent:main}),after);
  }
  // The app gives a new title while this one shows, such as for the next step of an agent.
  function renew() {
    text = button.title;
    button.title = '';
    if (named) button.setAttribute('aria-label',text);
    tip.replaceChildren(contentOf());
    place();
  }
  function contentOf() {
    const detail = {content:text,beside:null};
    button.dispatchEvent(new page.CustomEvent('tooltip',{bubbles:true,composed:true,detail}));
    ({beside} = detail);
    return detail.content;
  }
  function show() {
    if (!button.isConnected) return;
    if (inFrame) return openAddress(inFrame.href);
    if (isLink(button)) return openAddress(button.getAttribute('href'));
    text = button.title;
    if (!text) return;
    // An icon button can have its name for a screen reader only in the title.
    named = !button.hasAttribute('aria-label') && !button.textContent.trim();
    if (named) button.setAttribute('aria-label',text);
    button.title = '';
    open(contentOf());
  }
  function hide() {
    clearTimeout(timer);
    clearInterval(watch);
    if (tip.isConnected && tip.matches(':popover-open')) {
      tip.hidePopover();
      closed = performance.now();
      // The app can give a new title in the meantime.
      if (text) button.title ||= text;
      if (named) button.removeAttribute('aria-label');
    }
  }
  function leave() {
    hide();
    button = inFrame = beside = null;
    text = '';
    named = false;
  }
  function follow(event) {
    // Only the hand starts a tooltip, not a list that moves under a pointer at rest.
    const at = event.screenX + ',' + event.screenY,moved = at !== spot;
    spot = at;
    const next = event.pointerType !== 'touch' && event.composedPath().find(element => element.matches?.('button') || isLink(element)) || null;
    pointer = {x:event.clientX,y:event.clientY};
    if (next === button) return;
    leave();
    if (!moved || !next || event.buttons) return;
    // The writer of a link can give it a title, which could name another place than its address.
    if (isLink(next)) for (const element of [next,...next.querySelectorAll('[title]')]) element.removeAttribute('title');
    else if (!next.title) return;
    begin(next);
  }
  function begin(next,isUrgent) {
    button = next;
    if (isUrgent || performance.now() - closed < WARM) show();
    else timer = setTimeout(show,WAIT);
  }
  // After the button under the pointer was replaced, the browser sends only moves.
  for (const event of ['pointerover','pointermove']) document.addEventListener(event,follow,{capture:true,passive:true});
  document.documentElement.addEventListener('pointerleave',leave);
  // link: {href, box, isUrgent}, or nothing when the pointer left the link in this frame.
  document.addEventListener('frame-link',({target,detail:link}) => {
    if (button === target || link) leave();
    if (!link) return;
    inFrame = link;
    begin(target,link.isUrgent);
  });
  // After a press the tooltip stays away until the pointer comes back.
  function press() {
    hide();
    closed = -Infinity;
  }
  for (const event of ['pointerdown','keydown','wheel']) document.addEventListener(event,press,{capture:true,passive:true});
  page.addEventListener('blur',leave);
};
