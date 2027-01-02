// The tabs of an extension in the side panel, and its row in the page of a new tab.

/**
 * id: the extension, with a number for each kind of its tabs. panel: the side panel, absent in a layout without it.
 * cover(tab): gives a tab the comments of Circus when it opens for the first time, see comments.js.
 * open(): the user chose the row. Without it there is no row. before: the view that the row stands before.
 * makesNew: each press on the row makes something new. more(): more rows below it. Both as in addTabs() in api.js.
 * contents(), openThing(id): what the search of the panel finds instead of the text of these tabs, see addTabs() in api.js.
 * reopen(state, label): opens a tab again after a restart. Without it the tabs do not come back. Returns {create(), update(), takeOut(), remove()}.
 */
module.exports = function createTabs({id,panel,guard,cover},{name,icon,before,makesNew,open,more,reopen,contents,openThing}) {
  // The extension still builds its tabs when the first page shows.
  let isBuilt = !more;
  if (more) queueMicrotask(() => {
    isBuilt = true;
    panel?.paintOffers();
  });
  const rowsBelow = more && guard(more);
  const takeOffer = open && panel?.offer({name,icon,before,makesNew,open:guard(open),more:more && (() => isBuilt ? rowsBelow() : [])});
  const takeReturn = reopen && panel?.returns(id,guard(reopen));
  const roots = [];
  const takeContents = contents && panel?.addToSearch({name,owns:key => roots.some(root => root.id === key),read:guard(contents),openThing:openThing && guard(openThing)});

  function createFrame() {
    const frame = document.createElement('section');
    frame.className = 'review-frame';
    frame.tabIndex = -1;
    frame.setAttribute('aria-label',name);
    return frame;
  }
  /**
   * again() opens a closed tab anew, when its view itself cannot come back. goTo(id) shows the thing of a comment, see shows() of
   * addTab() in api.js. state(): plain data for reopen(). bar: stands above the box, and the comments put their buttons at its end.
   * For the other options see addTabs() in api.js.
   */
  function create({label = name,again,goTo,state,bar,before,isBarBelow,thing:only,ends,closed,focus} = {}) {
    const index = roots.length,box = createFrame();
    let root = box,isStarted = false,comments,thing = only;
    root.id = id + (index ? '-' + (index + 1) : '');
    roots.push(root);
    const isOpen = () => !!document.getElementById('tab-' + root.id);
    // The extension keeps its box. The comments put a frame around it.
    function start() {
      isStarted = true;
      const frame = createFrame();
      comments = cover({root:frame,box,bar,before,isBarBelow,name:`${name} tab${index && !only ? ' ' + (index + 1) : ''}`,open:show,thing,isOnly:!!only,goTo:goTo && guard(goTo)});
      if (!comments) return bar && (isBarBelow ? box.append(bar) : box.prepend(bar));
      frame.id = box.id;
      box.removeAttribute('id');
      box.classList.replace('review-frame','tab-content');
      root = roots[index] = frame;
    }
    function show() {
      if (!isStarted) start();
      if (!root.isConnected) document.getElementById('documents').append(root);
      panel.openReview(root,'',label,icon,again && guard(again),reopen && {by:id,state:state && guard(state)},
        {ends:ends && guard(ends),closed:closed && guard(closed),focus:focus && guard(focus)});
    }
    return {
      box,isOpen,open:show,
      /** The tab is in the panel, also behind a tab that came along from another chat. */
      isKept:() => !!panel?.has(root.id),
      isCurrent:() => panel?.currentPane() === root.id,
      shows(next) {
        thing = next;
        comments?.shows(thing);
      },
      close() {
        if (isOpen()) panel.closeTab(root.id);
      },
      /** The tab goes for good, and the user cannot bring it back. The focus stays. */
      remove() {
        panel?.takeView(root.id);
        root.remove();
      },
      rename(next) {
        label = next;
        panel?.nameTab(root.id,next);
      }
    };
  }
  return {
    create,
    /** more() gives something else now. */
    update:() => panel?.paintOffers(),
    /** open(part) opens a tab, which is then the current one. */
    takeOut({area,selector,nameOf,open:give}) {
      panel?.takeOut({area,selector,nameOf:guard(nameOf),open(part) {
        guard(give)(part);
        return panel.currentPane();
      }});
    },
    /** A place for a drag of another view: {hint(x, y), clearHint(), join(part, target)}. open(part) as in takeOut(). */
    landing:give => panel?.landing(part => {
      guard(give)(part);
      return panel.currentPane();
    }),
    remove() {
      takeOffer?.();
      takeReturn?.();
      takeContents?.();
      for (const root of roots) {
        panel?.takeView(root.id);
        root.remove();
      }
    }
  };
};
