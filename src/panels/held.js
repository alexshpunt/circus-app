// A tab that goes along when the user goes from it to another chat. The side panel of that chat then shows this tab, held, with
// the state and the width that it had. The own panel of the chat waits behind it and stays as it was. The tab ends when the
// user closes it, or when its chat leaves the screen. What the user opens next to it belongs to the chat: it joins the own panel.
const layout = require('workspace/layout');
const pin = require('themes/glyphs').withGlyph('<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 1.2h4M4.6 1.2v3.2L2.8 6.6h6.4L7.4 4.4V1.2M6 6.6v4.2"/></svg>','pin');

/**
 * tiles, tabs: see saved-layout.js. look(): the look of the panel. show(look): draws the panel with this look.
 * close(key): takes a tab away. width(): of the panel, in px. isCompact(): the panel takes the place of the chat.
 * travel(guest, open): goes to another chat with the guest, see workspace/index.js.
 */
module.exports = function createHeld({tiles,tabs,look,show,close,width,isCompact,travel}) {
  document.head.append(Object.assign(document.createElement('style'),{textContent:css}));
  // The views that can go along: {key, take(isLeaving), put(state, isHome), open()} by their name.
  const views = new Map();
  // by: the name of the held view, and view: itself. own: the panel behind it as {space, look, tab, state}.
  // tab: how the view opens again after a restart, if it is a tab of the own panel too.
  let held;

  const ownKeys = () => held.own.space ? layout.chats(held.own.space) : [];
  /** The own panel with all that the user opened next to the held tab. */
  function merged() {
    const {own,view} = held,all = new Map(tabs),opened = tiles.order().filter(key => key !== view.key && key !== 'docNew');
    let space = structuredClone(own.space);
    for (const key of opened) {
      if (!space) space = layout.single(key);
      else if (!layout.paneOf(space,key)) layout.insert(space,key,{pane:layout.paneOf(space,space.active)});
    }
    const last = opened.includes(tiles.active()) ? tiles.active() : opened.at(-1);
    if (last) space.active = layout.paneOf(space,last).active = last;
    if (own.tab) all.set(view.key,{...all.get(view.key),comesBack:own.tab});
    else all.delete(view.key);
    return {space,look:last ? {...own.look,open:true} : own.look,tabs:all};
  }
  function mark(isHeld) {
    const {tab,button,label} = tabs.get(held.view.key),dismiss = tab.querySelector('.dismiss');
    button.querySelector('.held-mark')?.remove();
    if (isHeld) button.insertAdjacentHTML('beforeend',`<span class="held-mark">${pin}</span>`);
    button.title = isHeld ? label + ' stays here while you go from chat to chat with its buttons' : label;
    dismiss.title = isHeld ? 'Close ' + label + ' and show the panel of this chat' : 'Close ' + label;
    dismiss.setAttribute('aria-label',dismiss.title);
  }
  // Some views take the focus when they open.
  function quietly(run) {
    const focused = document.activeElement;
    run();
    if (document.activeElement === focused) return;
    if (focused === document.body) document.activeElement.blur();
    else focused.focus({preventScroll:true});
  }
  /** guest: {by, home, state, look}. home: the chat where the view is an own tab. A view that this window does not have does not come along. */
  function hold({by,home,state,look:wanted}) {
    release();
    const view = views.get(by);
    if (!view) return;
    const before = view.take(),known = tiles.order().includes(view.key),back = tabs.get(view.key)?.comesBack,then = known && back.state?.();
    held = {by,home,view,own:{look:look(),state:before,tab:known && {...back,state:() => then},space:tiles.swap()}};
    quietly(() => {
      view.put(state);
      view.open();
      mark(true);
      show(wanted);
    });
  }
  /** The view is back in the chat that it came from, and is an own tab there again. */
  function comeHome({by,state}) {
    release();
    const view = views.get(by);
    if (view) quietly(() => {
      view.put(state,true);
      view.open();
      show({...look(),open:true,expanded:false});
    });
  }
  /** The own panel is back. */
  function release() {
    if (!held) return;
    const {view,own} = held,{space,look:next} = merged();
    mark(false);
    if (own.tab) tabs.get(view.key).comesBack = own.tab;
    tiles.swap(space);
    held = undefined;
    for (const key of [view.key,'docNew']) if (tabs.has(key) && !tiles.order().includes(key)) close(key);
    show(next);
    view.put(own.state);
  }
  const guestOf = () => ({by:held.by,home:held.home,state:held.view.take(),look:look()});
  return {
    hold,comeHome,release,
    /** Says that a view can go along. take(isLeaving) gives its state as plain data, and put(state, isHome) sets it. */
    offer(by, view) {
      views.set(by,view);
    },
    isHeld:key => held?.view.key === key,
    /** A tab behind the held one. */
    isBehind:key => !!held && ownKeys().includes(key),
    /** The view of a tab is gone, so the own panel does not have it either. */
    forget(key) {
      if (!held?.own.space) return;
      layout.remove(held.own.space,key);
      if (!ownKeys().length) held.own.space = undefined;
    },
    /** The own panel, for the storage. */
    own:() => held ? merged() : {space:tiles.snapshot(),look:look(),tabs},
    snapshot:() => held && guestOf(),
    /** The own panel changes behind the held tab. */
    behind(run) {
      if (!held) return run();
      const guest = guestOf();
      release();
      run();
      hold(guest);
    },
    /** Goes to another chat with this view, except when the panel would cover that chat. */
    takeAlong(by, open) {
      if (isCompact()) return open();
      travel({by,home:held?.by === by ? held.home : undefined,state:views.get(by).take(true),look:{open:true,expanded:false,userWidth:width()}},open);
    }
  };
};
const css = `
.tab .held-mark {display:block;flex:none;margin-left:-1px;color:var(--ink-secondary)}
.tab .held-mark svg {width:12px;height:12px}
`;
