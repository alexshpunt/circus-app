// The layout of a side panel as plain data, so that a chat has the same tabs in the same places after a restart.
// A view itself cannot be stored. Its tab says who opens it again and with which data: {by, state()}. A tab without
// them does not come back.
const layout = require('workspace/layout');

/**
 * tiles: the panes, see tiles.js. tabs: {key: {label, comesBack}} as a Map. current(): the key of the tab in use.
 * look(): {open, expanded, userWidth, small, userSmall} of the panel, see panels.js. show(look): draws the panel after its tabs are there.
 * close(key): takes a tab away. held: the tab that came along from another chat, see held.js. The layout is that of the own panel behind it.
 */
module.exports = function createSavedLayout({tiles,tabs,current,look,show,close,held}) {
  const openers = new Map();
  // saved: what the chat came with. names: its keys and those of the opened tabs. built: the panes right after that.
  let saved, started = false, names = new Map(), built;

  const panes = () => JSON.stringify(held.own().space ?? null);
  const describe = ({label,comesBack:{by,state}}) => ({by,label,state:state?.()});
  const missing = () => Object.keys(saved?.tabs ?? {}).filter(key => !names.has(key));

  /** Returns the key of the new tab, or nothing when its view is not there. */
  function openAgain({by,label,state}) {
    const open = openers.get(by);
    if (!open) return;
    open(state ?? {},label);
    const key = current();
    // An extension can fail here. Then another tab is still the one in use.
    if (tabs.get(key)?.comesBack?.by === by && ![...names.values()].includes(key)) return key;
  }
  function openMissing() {
    for (const key of missing()) {
      const opened = openAgain(saved.tabs[key]);
      if (opened) names.set(key,opened);
    }
  }
  function build() {
    // Some views take the focus when they open.
    const focused = document.activeElement;
    // Late tabs come to a panel that can have another width by now.
    const next = names.size ? look() : saved.look;
    openMissing();
    const wanted = new Set(names.values());
    for (const key of [...tabs.keys()]) if (!wanted.has(key)) close(key);
    const space = structuredClone(saved.space), nameOf = key => names.get(key) ?? 'missing ' + key;
    if (wanted.size) {
      for (const pane of layout.panes(space.root)) Object.assign(pane,{tabs:pane.tabs.map(nameOf),active:nameOf(pane.active)});
      space.active = nameOf(space.active);
      tiles.restore(layout.revive(space,key => wanted.has(key)));
    }
    show({...next,open:next.open && wanted.size > 0});
    built = panes();
    if (document.activeElement === focused) return;
    if (focused === document.body) document.activeElement.blur();
    else focused.focus({preventScroll:true});
  }
  // An extension of the machine loads after the panel is there.
  function arrive() {
    if (panes() === built) return build();
    // The user already changed the panel, so the late tabs only join it.
    const before = current(), now = look();
    openMissing();
    if (tabs.has(before)) tiles.show(before);
    show(now);
  }
  return {
    /** Says how the tabs with this `by` open again: open(state, label). Returns the way back. */
    returns(by, open) {
      openers.set(by,open);
      // The extension still builds its views.
      if (started) setTimeout(() => {
        if (missing().some(key => openers.has(saved.tabs[key].by))) held.behind(arrive);
      });
      return () => openers.delete(by);
    },
    restore(value) {
      started = true;
      saved = value;
      if (saved?.space) build();
      if (saved?.held) held.hold(saved.held);
    },
    snapshot() {
      if (!started) return saved;
      const own = held.own(),guest = held.snapshot(),withGuest = guest && {held:guest};
      // A tab whose extension is not there keeps its place until the user changes the panel.
      if (missing().length && panes() === built) {
        const all = Object.entries(saved.tabs).map(([key,old]) => [key,names.has(key) ? describe(own.tabs.get(names.get(key))) : old]);
        return {look:names.size ? own.look : saved.look,space:saved.space,tabs:Object.fromEntries(all),...withGuest};
      }
      const kept = [...own.tabs].filter(([,{comesBack}]) => comesBack);
      return {look:own.look,space:own.space,tabs:Object.fromEntries(kept.map(([key,tab]) => [key,describe(tab)])),...withGuest};
    }
  };
};
