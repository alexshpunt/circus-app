// Runs inside a web page (source.js). In a site of the Windows app it has a world of its own: the scripts of the site
// cannot see it, call it or answer in its name. In the frame of an HTML file it has not.
// It finds what the user marks and tells where that lies. The comments, the menus and the drawing are in the app.
// The page can still write any text into itself. So the app takes all that comes from here as plain text.
const {isSelecting} = require('contents/text');
const createAnchors = require('live-page/anchors'),createLayer = require('live-page/layer');
const createFind = require('live-page/find');
const {contentOf} = require('snapshots/content'),still = require('snapshots/still');

/** send(message) gives the app what is new. Returns {take(message), begin()}. */
module.exports = function startInside({send}) {
  const SOON = 120; // ms between two looks at a page that changes
  const LONGEST = 1500; // characters of a quoted element
  const LINES = 60; // lines of a selection with a frame of their own
  const anchors = createAnchors(),layer = createLayer();
  // The script starts before the page has its first element.
  const root = () => document.documentElement;
  const page = () => document.scrollingElement || root();
  let mode = '',notes = [],looks = {},boxes = [],open;
  // The user pressed on the page after the comment opened. So the selection is a new one, and a late close leaves it.
  let isPressed = false;
  let pointed = null,waiting = 0,told = {};
  const found = new Map();

  const viewOf = () => ({x:scrollX,y:scrollY,width:innerWidth,height:innerHeight,full:[page().scrollWidth,page().scrollHeight]});
  const onPage = ({left,top,width,height}) => ({x:left + scrollX,y:top + scrollY,width,height});
  // The lines of a selected text. The range itself also gives the box of each link in it, a second time.
  function linesOf(range) {
    const within = range.commonAncestorContainer,walker = document.createTreeWalker(within,NodeFilter.SHOW_TEXT),lines = [];
    for (let node = within.nodeType === Node.TEXT_NODE ? within : walker.nextNode(); node && lines.length < LINES; node = walker.nextNode()) {
      if (!range.intersectsNode(node)) continue;
      const part = document.createRange();
      part.setStart(node,node === range.startContainer ? range.startOffset : 0);
      part.setEnd(node,node === range.endContainer ? range.endOffset : node.length);
      lines.push(...part.getClientRects());
    }
    return lines;
  }
  const rectsOf = place => (place instanceof Range ? linesOf(place) : [place.getBoundingClientRect()])
    .filter(({width,height}) => width && height).slice(0,LINES).map(onPage);
  // Sends only what is new.
  function tell(name,value) {
    const text = JSON.stringify(value);
    if (told[name] === text) return;
    told[name] = text;
    send({[name]:value});
  }

  function placeOf(note) {
    const old = found.get(note.id);
    if (old && (old instanceof Range ? !old.collapsed && old.startContainer.isConnected && old.toString() === note.place.words : old.isConnected)) return old;
    const place = anchors.find(note.place);
    found.set(note.id,place);
    return place;
  }
  function paint() {
    const places = Object.fromEntries(notes.map(note => {
      const place = placeOf(note);
      return [note.id,place && rectsOf(place)];
    }));
    layer.raise();
    layer.fit();
    layer.mark(notes.map(note => ({css:looks[note.look + (note.place.element ? '' : 'Words')],rects:places[note.id] ?? []})));
    tell('places',places);
  }
  const isWhole = () => document.readyState !== 'loading';
  function look() {
    waiting = 0;
    paint();
    if (isWhole() && notes.length) tell('whole',true);
    tell('view',viewOf());
    tell('contents',Object.fromEntries(boxes.map(({id,box}) => [id,contentOf(root(),box)])));
  }
  const lookSoon = () => {if (notes.length || boxes.length || mode) waiting ||= setTimeout(look,SOON)};
  const changes = new MutationObserver(records => {if (records.some(({target}) => target !== layer.host)) lookSoon()});
  // A page without comments has no work from here.
  function follow() {
    changes.disconnect();
    if (notes.length || boxes.length) changes.observe(document,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','style','hidden','open']});
  }

  // The page stays where it is for a place whose start the user sees.
  function isInView(place,element) {
    const rect = [...place.getClientRects()].find(({width,height}) => width && height);
    return !!rect && document.elementsFromPoint(rect.left + Math.min(20,rect.width / 2),rect.top + Math.min(20,rect.height / 2)).includes(element);
  }
  // What a quote says about an element without a text.
  function wordsOf(element) {
    const text = (element.innerText ?? '').trim();
    if (text) return text.length > LONGEST ? text.slice(0,LONGEST).trimEnd() + '…' : text;
    const name = element.getAttribute('aria-label') || element.alt || element.title || element.placeholder || '';
    const kind = {img:'Image',svg:'Icon',video:'Video',canvas:'Canvas',iframe:'Frame',input:'Field',textarea:'Field',select:'List',button:'Button',a:'Link'}[element.localName] || 'Element';
    // A signed address is long, private and soon out of date.
    const source = (element.currentSrc || element.src || '').split(/[?#]/)[0];
    return [kind,name && '“' + name + '”',/^https?:/.test(source) && source].filter(Boolean).join(' ');
  }
  function headingAt(element) {
    const before = [...document.querySelectorAll('h1,h2,h3')].filter(title => title === element || title.contains(element) || title.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING);
    return (before.at(-1)?.innerText ?? '').trim().replace(/\s+/g,' ').slice(0,120);
  }
  // The element that the user means: a whole icon, and a paragraph instead of a bold word in it.
  function elementAt(x,y) {
    let element = null;
    for (let tree = document; tree; tree = element.shadowRoot) {
      const next = tree.elementsFromPoint(x,y).find(each => each !== layer.host && each.getRootNode() === tree);
      if (!next || next === element) break;
      element = next;
    }
    if (!element) return null;
    element = element.ownerSVGElement ? element.closest('svg:not(svg svg)') || element : element;
    while (element.parentElement && element.matches('b,strong,i,em,u,s,small,sub,sup,mark,span,br,wbr,code,font') && !element.matches('pre code') &&
      getComputedStyle(element).display === 'inline' && element.parentElement !== document.body) element = element.parentElement;
    return element === root() ? document.body : element;
  }
  function point(element) {
    pointed = element;
    layer.point(looks.hover,element && onPage(element.getBoundingClientRect()));
  }
  function choose(element) {
    if (element) send({chosen:{place:anchors.placeOf(element),quote:wordsOf(element),scope:headingAt(element),rects:rectsOf(element)}});
  }
  const isTyping = node => (node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement)?.closest('input,textarea,[contenteditable]:not([contenteditable=false])');
  function selected() {
    const selection = getSelection(),quote = selection.toString().trim();
    if (mode || selection.isCollapsed || !quote || isTyping(document.activeElement) || isTyping(selection.anchorNode)) return;
    const range = selection.getRangeAt(0);
    send({chosen:{place:anchors.textPlaceOf(range),quote,scope:headingAt(range.startContainer.parentElement || root()),rects:rectsOf(range)}});
  }

  // These come first, because the script starts before the page.
  const on = (names,take) => {for (const name of names) window.addEventListener(name,take,{capture:true,passive:false})};
  const swallow = event => {event.preventDefault();event.stopImmediatePropagation()};
  let last = null;
  on(['pointermove'],event => {
    if (mode !== 'pick') return;
    event.stopImmediatePropagation();
    last = [event.clientX,event.clientY];
    point(elementAt(...last));
  });
  on(['pointerout'],event => {if (mode === 'pick' && !event.relatedTarget) point(last = null)});
  on(['pointerdown'],event => {
    isPressed = true;
    send({pressed:true});
    if (mode) swallow(event);
  });
  on(['pointerup'],event => {
    if (mode) {
      swallow(event);
      if (mode === 'pick' && !event.button) choose(elementAt(event.clientX,event.clientY));
    } else if (!event.button) requestAnimationFrame(selected);
  });
  on(['mousedown','mouseup','dblclick','auxclick','contextmenu','touchstart','touchend'],event => {if (mode) swallow(event)});
  on(['click'],event => {
    if (mode) return swallow(event);
    if (event.button || !event.isTrusted) return;
    const number = layer.numberAt(event.clientX,event.clientY);
    if (number) {
      swallow(event);
      return send({number});
    }
    if (!getSelection().isCollapsed || event.target.closest?.('a[href],button,input,textarea,select,label,summary,[role=button]')) return;
    const x = event.clientX + scrollX,y = event.clientY + scrollY;
    const inside = rect => x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
    // A comment on a whole section gives way to one on a word in it.
    const hits = notes.filter(note => found.get(note.id) && rectsOf(found.get(note.id)).some(inside));
    const area = note => rectsOf(found.get(note.id)).reduce((sum,{width,height}) => sum + width * height,0);
    if (hits.length) send({opened:hits.sort((a,b) => area(a) - area(b))[0].id});
  });
  // The shield also takes the wheel, which belongs to the list under the pointer.
  function scroll(x,y,left,top) {
    for (let element = elementAt(x,y); element && element !== document.body; element = element.parentElement || element.getRootNode().host) {
      const {overflowX,overflowY} = getComputedStyle(element),rolls = value => /auto|scroll/.test(value);
      const before = [element.scrollLeft,element.scrollTop];
      if (rolls(overflowY) || rolls(overflowX)) element.scrollBy({left:rolls(overflowX) ? left : 0,top:rolls(overflowY) ? top : 0,behavior:'instant'});
      if (element.scrollLeft !== before[0] || element.scrollTop !== before[1]) return;
    }
    window.scrollBy({left,top,behavior:'instant'});
  }
  on(['wheel'],event => {
    if (!mode || event.ctrlKey) return;
    swallow(event);
    const line = event.deltaMode ? 40 : 1;
    scroll(event.clientX,event.clientY,event.deltaX * line,event.deltaY * line);
  });
  on(['focusin'],event => {if (mode === 'pick' && event.target !== layer.host) point(event.composedPath()[0])});
  on(['keydown'],event => {
    if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    if (mode === 'pick' && ['Enter',' '].includes(event.key)) {
      swallow(event);
      choose(pointed);
    } else if ((mode || open) && event.key === 'Escape' || open && event.key === 'Enter' && !isTyping(document.activeElement)) {
      swallow(event);
      send({key:event.key});
    }
  });
  on(['keyup'],event => {if (isSelecting(event)) selected()});
  on(['scroll'],({target}) => requestAnimationFrame(() => {
    tell('view',viewOf());
    if (target === document) {
      if (mode === 'pick' && last) point(elementAt(...last));
    } else if (notes.length) paint();
    lookSoon();
  }));
  on(['resize'],() => tell('view',viewOf()));
  on(['resize','load','transitionend','animationend','toggle'],lookSoon);

  // The drawing works on a picture of the page. The picture has no marks: the app draws its own.
  function settle(number) {
    let done = false;
    const answer = () => {
      if (done) return;
      done = true;
      const view = viewOf();
      send({settled:{number,view,content:contentOf(root(),view)}});
    };
    requestAnimationFrame(() => requestAnimationFrame(answer));
    // A page that is out of view gets no frames.
    setTimeout(answer,200);
  }
  // The user can mark what is on the screen, so this does not wait for the rest of the page: one script that hangs
  // can hold that for minutes.
  let greeted = false;
  function hello() {
    greeted = true;
    told = {};
    send({hello:true,view:viewOf()});
    if (isWhole()) send({loaded:true});
  }
  const start = new MutationObserver(() => {
    if (!document.body) return;
    start.disconnect();
    if (!greeted) hello();
  });
  addEventListener('DOMContentLoaded',() => {
    start.disconnect();
    if (!greeted) return hello();
    look();
    send({loaded:true});
  });
  function begin() {
    greeted = false;
    if (document.body || isWhole()) hello();
    else start.observe(document,{childList:true,subtree:true});
  }

  const find = createFind({send});
  function take(message) {
    if (message.find) find(message.find);
    if (message.looks) looks = message.looks;
    if (message.mode !== undefined) {
      mode = message.mode;
      layer.raise();
      layer.fit();
      layer.shield.hidden = !mode;
      layer.show(mode !== 'draw');
      if (mode) getSelection().removeAllRanges();
      if (mode !== 'pick') point(last = null);
    }
    if (message.notes) {
      const had = open;
      notes = message.notes;
      delete told.places;
      delete told.whole;
      open = notes.find(({look}) => look === 'current')?.id;
      if (open && open !== had) isPressed = false;
      for (const id of found.keys()) if (!notes.some(note => note.id === id)) found.delete(id);
      if (had && !open && !isPressed && !isTyping(document.activeElement)) getSelection().removeAllRanges();
    }
    if (message.boxes) {
      boxes = message.boxes;
      delete told.contents;
    }
    if (message.drawings) layer.draw(message.drawings);
    if (message.notes || message.boxes) {
      follow();
      look();
    }
    if (message.reveal) {
      const place = found.get(message.reveal),element = place instanceof Range ? place.startContainer.parentElement : place;
      if (element && !isInView(place,element)) element.scrollIntoView({block:'center',inline:'nearest'});
    }
    if (message.scrollTo) window.scrollTo({left:message.scrollTo[0],top:message.scrollTo[1],behavior:'instant'});
    if (message.scroll) scroll(...message.scroll);
    if (message.settle) settle(message.settle);
    // Only a page without a window of its own has to draw itself.
    if (message.picture) send({picture:{number:message.picture,url:still(root(),viewOf())}});
  }
  return {take,begin};
};
