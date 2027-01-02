// Drawing on any view. The first mark takes a picture of the visible part, and the agent gets this picture with the marks.
// The marks lie over the live content and scroll with it. A new mark uses a picture that already shows its place,
// as long as the content there is the same. So several marks on one screen share one picture.
// A mark leaves the view when it is sent. The list shows it on its picture.
const {contentOf,sameContent,hasFrame,visibleBox,overlap,still,cross} = require('./core');
// What is this near to a mark belongs to it.
const AROUND = 24;
const photos = new Map();
let serial = 0;

function photoOf(shot) {
  if (!photos.has(shot.id)) {
    const photo = new Image();
    photo.src = shot.url;
    photos.set(shot.id,photo);
  }
  return photos.get(shot.id);
}

// The picture for the agent, with the marks of one message on it.
function pictureOf(markedPicture,marks) {
  const {artifact,anchor:{shot}} = marks[0];
  return {name:shot.name || artifact.split('/').at(-1) + ' view.png',url:markedPicture(photoOf(shot),marks)};
}

module.exports = ({reviewPicture,pictureToolbar,markedPicture,textIcon}) => ({
  picture:marks => pictureOf(markedPicture,marks),
  // `current` gives the document in the view: {name, page, places?, image?, real?}. `places.surface()` is what scrolls, if it is not the page.
  // `real` gives the picture, the content and the visible box of a web page (live-page/sheet.js).
  // A document with an `image` has its own marks. `before` is the button after the pen, which opens the tools.
  // `into` is a bar of annotations. It has the tools always, and a press on one starts the drawing.
  create({root,current,before,into,notes,started = () => {}}) {
    const listening = new AbortController();
    const pen = {tool:'pen',look:{ink:'red',width:'medium',dash:'solid'}};
    const entries = [], done = [], undone = [], {signal} = listening;
    let drawing = false, stepping = false, commented = false, last, revealed, waiting;
    const button = document.createElement('button');
    button.className = 'draw-view';
    // The tools have a pen too. So the button is a cross while they are open.
    button.innerHTML = `<span>${textIcon('draw-pen')}</span><span>${cross}</span>`;
    const target = () => current()?.image || own;
    const tools = pictureToolbar({tool:name => into ? choose(name) : target().pickTool(name),line:(look,pick) => target().setLine(look,pick),step:name => target().step(name)});
    const counter = root.querySelector('.review-count'),toolOf = name => tools.bar.querySelector(`[data-tool=${name}]`);
    const names = new Map([...tools.bar.querySelectorAll('[data-tool]')].map(tool => [tool,tool.title]));
    if (into) {
      tools.bar.className = 'picture-bar in-row';
      counter.before(tools.bar);
    } else {
      before.before(button);
      root.querySelector('.review-head').append(tools.bar);
    }

    const surfaceOf = (host,part) => host.places?.surface?.(part) || host.page;
    const boxOf = host => host.real?.box() || visibleBox(surfaceOf(host));
    const contentAt = (host,shot) => host.real ? host.real.contentOf(shot) : contentOf(surfaceOf(host,shot.part),shot.box);
    const plain = () => {const host = current();return host && !host.image ? host : null};
    const onPage = event => {const host = plain();return !!host && surfaceOf(host).contains(event.target)};

    function showLook(look = {tool:pen.tool,...pen.look}) {
      if (current()?.image) return;
      const chosen = into && !drawing ? '' : look.tool;
      tools.update({...look,tool:chosen},{undo:done.length,redo:undone.length});
      if (into) for (const [tool,name] of names) tool.title = tool.dataset.tool === chosen ? 'Stop drawing (Esc)' : name;
    }
    // One history for the view: each step belongs to the picture where it happened.
    function track(entry,{undo}) {
      if (!stepping) {
        if (undo > entry.steps) {
          done.push(entry);
          undone.length = 0;
        }
        for (let extra = done.filter(each => each === entry).length - undo; extra > 0; extra--) done.splice(done.indexOf(entry),1);
      }
      entry.steps = undo;
    }

    const latest = () => last && entries.includes(last) && last.doc.host === current() && last.doc.scroller === surfaceOf(current()) ? last : null;

    // The layer of one picture: transparent, at the place that the picture shows.
    function open(host,shot) {
      const page = document.createElement('div'), scroller = surfaceOf(host,shot.part), {x,y,width,height} = shot.box;
      page.className = 'snapshot';
      page.dataset.shot = shot.id;
      page.tabIndex = -1;
      Object.assign(page.style,{left:x + 'px',top:y + 'px',width:width + 'px',height:height + 'px'});
      const scale = Math.min(2,Math.max(1,devicePixelRatio));
      const doc = {name:host.name,label:host.label,host,shot,page,scroller,pen,picture:shot.url || '',size:shot.size ??= {width:width * scale,height:height * scale},handOver:stroke => handOver(entry,stroke)};
      const entry = {doc,steps:0};
      entry.image = doc.image = reviewPicture(doc,{...notes().review,tools:{update(look,counts) {track(entry,counts);showLook(entry === last ? look : undefined)}}});
      page.querySelector('img').alt = '';
      scroller.append(page);
      entries.push(entry);
      entry.image.refresh();
      watch(scroller);
      return entry;
    }
    function photograph(entry) {
      const {host,shot,scroller,page} = entry.doc;
      if (shot.url || !scroller.isConnected) return;
      shot.url = host.real ? host.real.picture() : still(scroller,shot.box);
      page.querySelector('img').src = shot.url;
      photoOf(shot);
    }
    function take(host) {
      const box = boxOf(host);
      // A picture without marks and without steps to return is of no use any more.
      for (const entry of [...entries]) if (!marksOf(entry).length && !done.includes(entry) && !undone.includes(entry)) forget(entry);
      const shot = {id:`${Date.now()}-${++serial}`,box,part:host.places?.part?.()};
      shot.content = contentAt(host,shot);
      const entry = open(host,shot);
      // First the line under the pointer, then the picture.
      requestAnimationFrame(() => photograph(entry));
      return entry;
    }
    function forget(entry) {
      entry.doc.page.remove();
      entries.splice(entries.indexOf(entry),1);
    }
    const marksOf = entry => notes().annotations.filter(note => note.doc === entry.doc);
    const isSent = note => !!note.mark?.sent;
    const isDone = entry => {const marks = marksOf(entry);return !!marks.length && marks.every(isSent)};
    // Nothing outside of a frame sees its changes. So a new mark over one shares only the picture that the user sees now.
    const isCurrent = ({doc:{shot,host}}) => !hasFrame(shot.content) || !!shot.url && shot.url === host.real?.picture();
    const same = (entry,area) => sameContent(entry.doc.shot.content,contentAt(entry.doc.host,entry.doc.shot),area);
    function pictureAt(event) {
      const host = plain(), scroller = surfaceOf(host);
      const box = scroller.getBoundingClientRect(), zoom = box.width / scroller.offsetWidth || 1;
      const point = {x:(event.clientX - box.left) / zoom + scroller.scrollLeft,y:(event.clientY - box.top) / zoom + scroller.scrollTop,width:1,height:1};
      return entries.findLast(entry => entry.doc.host === host && entry.doc.scroller === scroller && overlap(point,entry.doc.shot.box) && !isDone(entry) && same(entry) && isCurrent(entry)) || take(host);
    }
    // A drawing that goes past its picture gets a new one, which shows all of it.
    function handOver(entry,stroke) {
      const {shot:{box},host} = entry.doc, view = boxOf(host);
      if (!stroke.points.some(point => point.some(n => n < 0 || n > 1)) || view.x === box.x && view.y === box.y) return false;
      const next = last = take(host);
      stroke.points = stroke.points.map(([x,y]) => [(x * box.width + box.x - view.x) / view.width,(y * box.height + box.y - view.y) / view.height]
        .map(n => Math.min(1,Math.max(0,n))));
      photograph(next);
      next.image.draw(stroke);
      return true;
    }

    // Marks in the draft stay in view while the content under them is the same. A comment on old content and a sent one show their picture instead.
    function areaOf(entry,marks) {
      const points = marks.flatMap(note => [...(note.strokes || (note.stroke ? [note.stroke] : [])).flatMap(stroke => stroke.points),...(note.pin ? [[note.x,note.y]] : [])]);
      if (!points.length) return null;
      const {width,height} = entry.doc.shot.box, xs = points.map(([x]) => x * width), ys = points.map(([,y]) => y * height);
      const [left,top] = [Math.min(...xs) - AROUND,Math.min(...ys) - AROUND];
      return {x:left,y:top,width:Math.max(...xs) + AROUND - left,height:Math.max(...ys) + AROUND - top};
    }
    function check() {
      waiting = null;
      const host = plain(), open = notes().active();
      // With the end of its comment, an old picture goes away again.
      if (commented && !open) revealed = null;
      commented = !!revealed && open?.doc === revealed.doc;
      for (const entry of entries) {
        const {doc} = entry, {page,scroller} = doc;
        if (root.hidden || !scroller.clientHeight) continue;
        if (doc.host !== host) {
          // The page shows another document now.
          if (host?.page === doc.host.page) page.classList.add('gone');
          continue;
        }
        // A page that was drawn again has lost its layers.
        if (page.parentNode !== scroller) scroller.append(page);
        const wanted = [open,revealed].find(note => note?.doc === doc), marks = new Set(marksOf(entry).filter(note => !isSent(note)));
        if (wanted) marks.add(wanted);
        const fits = !(wanted ? isSent(wanted) : isDone(entry)) && same(entry,areaOf(entry,[...marks]));
        page.classList.toggle('gone',!fits && !wanted);
        page.classList.toggle('still',!fits && !!wanted);
      }
    }
    const checkSoon = () => {if (entries.length) waiting ??= requestAnimationFrame(check)};
    const watched = new WeakSet(), sizes = new ResizeObserver(checkSoon);
    const changes = new MutationObserver(records => {
      if (records.some(({target}) => !(target.closest ? target : target.parentElement)?.closest('.snapshot'))) checkSoon();
    });
    function watch(scroller) {
      if (watched.has(scroller)) return;
      watched.add(scroller);
      sizes.observe(scroller);
      changes.observe(scroller,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['open','hidden']});
    }

    function setDrawing(value) {
      drawing = value && !!plain();
      if (drawing) {
        started();
        notes().close();
        getSelection().removeAllRanges();
      }
      show();
      if (!drawing) checkSoon();
    }
    // A press on the tool in use stops the drawing.
    function choose(name) {
      if (drawing && toolOf(name).getAttribute('aria-checked') === 'true') return setDrawing(false);
      if (!drawing) setDrawing(true);
      own.pickTool(name);
    }
    function markSurface() {
      const surface = drawing && plain() && surfaceOf(plain());
      for (const element of root.querySelectorAll('.drawing')) if (element !== surface) {
        element.classList.remove('drawing');
        element.style.translate = '';
      }
      if (surface) surface.classList.add('drawing');
    }
    // After another document came into the view.
    function show() {
      const doc = current(), host = plain();
      button.hidden = !host;
      const active = drawing && !!host;
      button.title = active ? 'Stop drawing (Esc)' : 'Draw on the view';
      button.setAttribute('aria-label',active ? 'Stop drawing' : 'Draw on the view');
      button.children[0].hidden = active;
      button.children[1].hidden = !active;
      markSurface();
      if (into) {
        for (const tool of names.keys()) tool.disabled = !host;
        tools.show(true,active,active);
      } else {
        tools.bar.classList.toggle('over',active);
        tools.show(active || !!doc?.hasPen,active || !!doc?.image);
      }
      // A document that has its own tools, such as a sound, has no bar for Undo.
      if (tools.steps.parentElement !== (tools.bar.hidden ? counter.parentElement : tools.bar)) tools.bar.hidden ? counter.before(tools.steps) : tools.bar.firstElementChild.after(tools.steps);
      if (host || into) showLook();
      checkSoon();
    }
    button.onclick = () => setDrawing(!drawing);

    root.addEventListener('pointerdown',event => {
      if (!event.target.closest('.review-thread')) revealed = null;
      if (!drawing || event.button || !onPage(event) || event.target.closest('.snapshot')) return;
      const scroller = surfaceOf(plain()), box = scroller.getBoundingClientRect(), zoom = box.width / scroller.offsetWidth || 1;
      if (event.clientX > box.left + scroller.clientWidth * zoom || event.clientY > box.top + scroller.clientHeight * zoom) return;
      event.stopImmediatePropagation();
      last = pictureAt(event);
      last.doc.page.onpointerdown(event);
    },{capture:true,signal});
    root.addEventListener('pointerup',() => {if (last && entries.includes(last)) photograph(last)},{capture:true,signal});
    root.addEventListener('click',event => {
      if (!drawing || !onPage(event) || event.target.closest('.snapshot button')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },{capture:true,signal});
    // The tools lie over the top of the view, or over its end with a bar below it. In a wide annotation bar none of them does. There,
    // one more turn of the wheel brings that part out.
    root.addEventListener('wheel',event => {
      if (!drawing || event.ctrlKey || !event.deltaY || !onPage(event)) return;
      const cover = into ? tools.lines : tools.bar;
      if (getComputedStyle(cover).position !== 'absolute') return;
      const surface = surfaceOf(plain()),isMoved = !!surface.style.translate,isBelow = root.classList.contains('bar-below');
      const goesOut = isBelow ? event.deltaY > 0 : event.deltaY < 0;
      const room = isBelow ? surface.scrollHeight - surface.clientHeight - surface.scrollTop : surface.scrollTop;
      if (goesOut === isMoved || goesOut && room > 1) return;
      surface.style.translate = goesOut ? `0 ${isBelow ? -cover.offsetHeight : cover.offsetHeight}px` : '';
      event.preventDefault();
      event.stopPropagation();
    },{capture:true,passive:false,signal});
    const typing = event => event.target.closest('input,textarea,[contenteditable],.review-thread');
    root.addEventListener('keydown',event => {
      const command = (event.ctrlKey || event.metaKey) && !event.altKey;
      if (!drawing || typing(event) || !command || !['KeyZ','KeyY'].includes(event.code)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      own.step(event.shiftKey || event.code === 'KeyY' ? 'redo' : 'undo');
    },{capture:true,signal});
    root.addEventListener('keydown',event => {
      if (!drawing || event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
      const tool = {KeyP:'pen',KeyA:'arrow',KeyR:'box',KeyO:'oval'}[event.code];
      if (event.key === 'Escape') {
        const from = into ? toolOf(pen.tool) : button;
        setDrawing(false);
        from.focus({preventScroll:true});
      } else if (tool && !typing(event)) own.pickTool(tool);
      else return;
      event.preventDefault();
      event.stopPropagation();
    },{signal});

    const own = {
      tools,show,stop:() => setDrawing(false),
      /** Takes the pen and all drawings off the view. */
      remove() {
        setDrawing(false);
        listening.abort();
        sizes.disconnect();
        changes.disconnect();
        cancelAnimationFrame(waiting);
        for (const entry of [...entries]) forget(entry);
        for (const part of [button,tools.bar,tools.steps]) part.remove();
      },
      pickTool(name) {
        pen.tool = name;
        latest()?.image.pickTool(name);
        showLook();
      },
      setLine(look,pick) {
        if (latest()) return last.image.setLine(look,pick);
        Object.assign(pen.look,look);
        showLook();
      },
      step(name) {
        const [from,to] = name === 'undo' ? [done,undone] : [undone,done], entry = from.pop();
        if (!entry) return;
        last = entry;
        stepping = true;
        entry.image.step(name);
        stepping = false;
        to.push(entry);
        const {scroller,shot,page} = entry.doc;
        if (!overlap(visibleBox(scroller),shot.box)) page.scrollIntoView({block:'nearest'});
        showLook();
        checkSoon();
      },
      refresh() {
        for (const entry of [...entries]) entry.image.refresh();
        markSurface();
        checkSoon();
      },
      // The list and the draft bring a mark into view, also when the content has changed since.
      reach(note) {
        if (!note.doc.shot) return;
        revealed = note;
        check();
      },
      /** The message takes the picture of a mark at once, so the picture has to be loaded before. */
      load:photoOf,
      restore(host,mark) {
        const {shot} = mark.anchor, entry = entries.find(({doc}) => doc.shot.id === shot.id) || open(host,shot);
        photoOf(shot);
        return entry.doc.places.find(mark);
      }
    };
    return own;
  }
});
