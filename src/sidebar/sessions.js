/** staysFolded: the user pressed the icon of the chat in a folded project. */
function requestTopic(item, staysFolded) {
  if (item.forking) return;
  if (state.selected === item) {
    const {pages} = chat().demo;
    if (!pages.keepsChat()) pages.close();
    // The search shows this chat, and the user takes it out of the archive.
    if (item.parked) {
      restoreChat(item.id);
      chat().demo.focusDraft();
    }
    if (overlayMode()) {
      showPanel(false);
      chat().demo.focusDraft();
    }
    return;
  }
  selectTopic(item,false,false,staysFolded);
}
// A press inside a chat selects it too, and then the focus stays where the user put it.
// onlyShow: a chat of the archive stays there until the user restores it or writes in it.
// staysFolded: a folded project shows its active chats, so a press on an icon or in the chat does not unfold the project.
function selectTopic(item, pressed, onlyShow, staysFolded = pressed && projectLook() === 'line') {
  if (item.parked && !onlyShow) operation('Restore');
  // A folded chat shows the icon of its helper, so it stays folded.
  if (!onlyShow) {
    if (!staysFolded && !isInPanel(item)) for (const p of ancestors(item)) if (p.type !== 'topic') p.expanded = true;
    reopenAround(item);
  }
  // Helpers that are in the archive with their owner come back with it.
  if (item.parked && !onlyShow) for (const chat of [item,...workersOf(item)]) chat.parked = false;
  if (state.undo?.item === state.selected && isFleeting(state.selected) && state.selected !== item) forgetMove();
  state.selected = item;
  render(pressed ? undefined : item);
  updateList();
  if (displayed === item && item.fresh) {
    item.fresh = false;
    restorePanel();
    chat().demo.focusDraft();
  }
  workspace.show(item.id);
}
// The user restores the chat or writes in it. The focus stays where it is.
function restoreChat(id) {
  const item = get(id);
  if (!item?.parked) return;
  operation('Restore');
  for (const each of [item,...workersOf(item)]) each.parked = false;
  if (item.closed) takeBack(item);
  reopenAround(item);
  render();
}
// Answer whether the row changed.
function readSession(info, item) {
  // An empty chat has no agent yet, but a clown has its own from the start.
  const {name,harness,launching} = item,own = isClown(item) ? harness : null;
  Object.assign(item,{name:info?.title || name,harness:info?.harness ?? own,launching:!!info?.launching});
  return name !== item.name || harness !== item.harness || !!launching !== item.launching;
}
// Answer whether the page must leave the focus alone.
function showSession(target, item, pressed) {
  const top = list.scrollTop, left = list.scrollLeft;
  const keyboard = root.activeElement?.matches(':focus-visible');
  readSession(target.demo.sessionInfo(),item);
  state.selected = displayed = item;
  if (overlayMode() && !startsOnList) showPanel(false);
  startsOnList = false;
  target.demo.showLook();
  if (!away) markRead(item);
  render();
  list.scrollTop = top;
  list.scrollLeft = left;
  const stay = !mount.hidden && keyboard && !item.fresh;
  if (stay) focusItem(item);
  else if (!pressed) target.demo.focusDraft();
  item.fresh = false;
  return stay || pressed;
}
function updateSession(session, item) {
  editParts(item);
  followDraft(item);
  if (!shell.isReal(item)) chatChanged(item);
  const info = session.demo.sessionInfo();
  // A new row is selected before its chat document finishes loading.
  if (session !== chat() || displayed !== state.selected) {
    // A launch goes on after the user left the chat.
    if (info && readSession(info,item)) render();
    return updateAgent(session,item);
  }
  const previous = item.harness,changed = readSession(info,item);
  if (previous !== item.harness) session.demo.showLook();
  const button = tree.querySelector('.current .primary');
  // The row is in a closed project, or the chat is a helper of a folded one.
  if (!button) {
    if (changed) render();
    return updateAgent(session,item);
  }
  if (previous !== item.harness) button.querySelector('.harness').outerHTML = chatIcon(item);
  const label = button.querySelector('.name');
  if (label.textContent !== item.name) label.textContent = item.name;
  if (changed) patchAgents();
  updateAgent(session,item);
}

// Store IDs instead of parent pointers so the native live preview can round-trip JSON.
function snapshot() {
  if (shell.agents) keepShared();
  function copy({parent,children,...item}) {
    // A reload would leave a fork without a session. A closed chat is only a result of the search.
    return {...item,children:children.filter(child => !child.forking && !(child.type === 'topic' && child.closed)).map(copy)};
  }
  return {root:copy(state.root),selected:state.selected.id,groups:workspace.snapshot(),
    // No state: it draws nothing.
    answered:state.answered,agents:true,serial,scroll:list.scrollTop,collapsed,onList:isPhone && !mount.hidden,width:mount.style.width};
}
function revive(saved) {
  serial = saved.serial;
  function link(parent) {
    for (const child of parent.children) {
      child.parent = parent;
      link(child);
    }
  }
  // Legacy trees shared a serial counter. Keep every chat ID and its saved session.
  const root = saved.root ?? node('root','top level',saved.spaces.flatMap(space => space.children));
  link(root);
  const selected = descendants(root).find(x => x.id === saved.selected);
  // Older trees had one archive for all chats.
  root.archiveOpen ??= saved.history;
  return {root,selected,answered:saved.answered ?? {}};
}
// A page asks for many chats at once, so the list serves until the end of its work.
let bySession;
const sessionKey = ({agent,session,machine}) => JSON.stringify([agent,session,machine]);
/** All sessions that the chat shows, the newest first: that of its agent, and those of the agents that it had before. */
const sessionsOf = chat => [...Map.groupBy([shell.sessionOf(chat),...shell.formerOf(chat).toReversed()].filter(Boolean),sessionKey).values()].map(([first]) => first);
/** The chat with this session of an agent, also in the archives. */
function withSession(session) {
  if (!bySession) {
    const chats = [...topics(state.root),...topics(state.root,true)];
    // A fork of a clown shows the same former sessions, so the clown comes after it.
    const former = [...chats.filter(chat => !isClown(chat)),...chats.filter(isClown)].flatMap(chat => shell.formerOf(chat).map(known => [known,chat]));
    const own = chats.map(chat => [shell.sessionOf(chat),chat]).filter(([known]) => known);
    bySession = new Map([...former,...own].map(([known,chat]) => [sessionKey(known),chat]));
    setTimeout(() => {bySession = undefined});
  }
  return bySession.get(sessionKey(session));
}
const {harnessIcon,setAgents} = require('agents/icon');
module.exports = function projects({initial,shell:frames,restore,harnesses,lastLaunch,extensionSwitches,folders:source,agents}) {
  shell = frames;
  folders = source;
  lastAnywhere = lastLaunch;
  workspace = require('workspace')({shell,chats:{
    describe(id) {
      const item = get(id),{classes,title} = topicState(item);
      return {name:item.name,icon:chatIcon(item),fill:chatTint(item.appearance?.color),classes,title,launcher:isLauncher(item) || item.launching};
    },
    /** What its tab shows under the pointer. */
    tip:id => isLauncher(get(id)) ? undefined : agentTip(get(id)),
    menu:(id,tabRows,tab) => tabBarMenu(get(id),tabRows,tab),
    // A chat of the archive has a tab only while the search shows it.
    select:(id,pressed) => selectTopic(get(id),pressed,get(id).parked),
    has:id => !!get(id) && !get(id).parked,
    // The chat of a new tab, in the project of the chat in use.
    fresh() {
      const chat = isUnused(state.selected) ? state.selected : launcher(projectOf(state.selected));
      chat.fresh = true;
      return chat.id;
    },
    sidebarHidden:() => mount.hidden,
    sidebarDocked:() => !mount.hidden && !overlayMode(),
    page:showPage,search:openSearch,
    changed:() => {if (state) patchAgents()}
  }});
  setAgents({harnesses});
  state = example(initial);
  // Backfill older live snapshots by stable sample ID, even after a move.
  const defaults = new Map(descendants(state.root).map(item => [item.id,item]));
  if (restore) {
    state = revive(restore);
    collapsed = restore.collapsed ?? false;
    startsOnList = isPhone && !!restore.onList;
    mount.style.width = restore.width ?? '';
    for (const item of descendants(state.root)) {
      const sample = defaults.get(item.id);
      if (item.type === 'group') {
        // Uncustomized projects from the plain-folder preview use the sample theme.
        if (!item.appearance?.custom) item.appearance = sample?.appearance ?? item.appearance;
      }
      if (item.type !== 'topic') continue;
      // The first chat was deleted, and its place has an empty chat since this start.
      if (item.gone && !initial.real && !initial.history) {
        // The list never takes the ID of a deleted row again.
        Object.assign(item,{gone:false,parked:false,name:'New chat',...(shell.agents && {id:newId()})});
        delete item.listed;
      }
      // Before the list was shared, a window kept only whether the last result was new to the user.
      if (item.done && !item.unread) item.read ??= item.done;
      // Older snapshots also stored the launcher selection on unstarted rows.
      const {session,draft} = restore.sessions?.[initial.id+':'+item.id] ?? {};
      const saved = session
        ?? (item.main && (initial.real || initial.history) ? initial : undefined);
      item.name = chatNameOf(item.name);
      for (const kept of [saved,item.stored]) if (kept?.title) kept.title = chatNameOf(kept.title);
      // Keep old Website conversations and annotation offsets on live reload.
      const pricing = sample?.history?.[0];
      if (pricing?.pricing && !item.history?.some(turn => turn.pricing)) {
        item.history = sample.history;
        if (saved?.history && !saved.history.some(turn => turn.pricing)) saved.history.push(pricing);
      }
      // The messages of a real agent are in its journal, so such a chat has a session instead of a history.
      const started = !item.view && ((saved ?? item).history?.length || (saved ?? item.stored)?.real || draft?.waits);
      item.harness = started
        ? saved?.state.harness ?? item.stored?.state.harness ?? item.harness ?? sample?.harness ?? 'pi'
        : isClown(item) ? item.harness : null;
      item.awake ??= true;
      // Work that ran in an opened chat stopped with the old window.
      const turn = (saved ?? item).history?.at(-1);
      item.agent = agentOf(turn);
    }
    if (!restore.agents) sampleAgents(state.root);
  }
  const main = descendants(state.root).find(x => x.main);
  if (!get(state.selected?.id)) state.selected = main;
  head.dataset.id = state.root.id;
  head.querySelector('.create').innerHTML = creationActions(state.root);
  root.addEventListener('keydown',event => {
    if (!dialog.open && event.key === 'Escape') {
      if (overlayMode() && !openList) togglePanel();
      else closeSections();
    }
    if (dialog.open || event.key === 'Escape') event.stopPropagation();
  });
  // Also a new chat without an agent keeps its place.
  const known = id => {
    const item = get(id);
    return item?.type === 'topic' && !item.parked && !item.gone;
  };
  workspace.restore(restore?.groups,known);
  attachPanel();
  attachMenus();
  attachSearch();
  const extensions = connectExtensions(extensionSwitches);
  if (shell.openFeedback) watchErrors(shell.page);
  if (shell.feedback) shell.feedback.changed = () => $('.feedback-diagnostics')?.sync();
  return {main,extensions,watchErrors,offerCrashReport,clowns:routineParts,lookOf,show:showSession,update:updateSession,snapshot,chat:id => get(id),
    loaded(item) {
      workspace.loaded(item.id);
      // Only the session of a real agent opens later.
      if (!shell.isReal(item)) sessionOpened(item);
      setTimeout(openNext);
    },
    opened:sessionOpened,
    helpers:showHelpers,
    done:showDone,
    // The chat that a helper works for. A fork has a source and no owner.
    ownerOf:chat => isHelper(chat) && !ownerOf(chat).gone ? ownerOf(chat) : null,
    originsOf,
    giveBack:chat => shell.giveBack(chat),
    fork:forkFrom,changeAgent,
    zoom:zoomPanel,
    toggle:togglePanel,
    tabs:workspace.tabs,
    // Whether this window is in front, and in the prototype also whether the time stands still.
    front(value) {
      away = !value;
      readChat();
    },
    pause(value) {
      paused = value;
      showAgents();
    },
    chats:() => topics(state.root),
    showsView,
    /** The names of the chats on this computer whose agent works, or can work already. */
    working:agent => topics(state.root).filter(chat => chat.harness === agent && !chat.agent?.login && workOf(chat) && !shell.agents?.machineOf(shell.sessionOf(chat)?.machine)).map(({name}) => name),
    // Where the chats of the user run on a machine. A helper is no choice of the user.
    folders:machine => topics(state.root).filter(chat => !isHelper(chat)).map(shell.sessionOf)
      .filter(session => session && (session.machine ?? folders.here) === machine).map(({folder}) => folder),
    // Also in the archives.
    find:test => [...topics(state.root),...topics(state.root,true)].find(test),
    withSession,sessionOf:chat => shell.sessionOf(chat),openStep,privateProjects,allProjects,chooseRecall,iconOf:markerOf,clownLook(id) {
      const clown = everyClown().find(item => item.clown === id),icon = knownIcon(clown?.appearance?.icon);
      return clown && (icon ? {icon:libraryIcons.get(icon) ?? icon,color:clown.appearance.color} : clownFaces.appearanceOf(clown.harness,clownFaces.looks[0]));
    },history:keptHistory,kept:keptProjects,
    /** The ID of a row in Circus Core. */
    sharedId:coreIdOf,around:projectsAround,
    asks,setAsks,keepsClosed,setKeepsClosed,canNotify,notifies,setNotifies,sounds,setSounds,tellsFinished,setTellsFinished,playNotification,helperLook,setHelperLook,projectLook,setProjectLook,clownFigure,setClownFigure,searchAll:openSearch,restore:restoreChat,
    launched:rememberLaunch,startOf,startFor,startWork,
    select:requestTopic,takePanel:workspace.takePanel,
    // A stored session of an agent gets its row next to the chat in use.
    add(stored) {
      const {harness,folder} = stored.state;
      selectTopic(attach(projectOf(state.selected),topic(stored.title,folder,{harness,stored})));
    },
    selected:() => state.selected,
    // The rows that all windows share, and each change of them.
    rows:currentRows,
    onOperation(watch) {
      watchOperation = watch;
    },
    start(reviewSample) {
      startOperations();
      if (shell.agents) {
        startSharing();
        shell.agents.watchShells(followTerminals);
        shell.agents.watchShellNotices(tellNotice);
      }
      startClowns(agents);
      const current = reviewSample
        ? topics(state.root).find(item => item.history?.[0]?.pricing) ?? main
        : state.selected;
      workspace.loaded(main.id);
      // Nobody pressed anything yet, so the focus belongs to the message field.
      selectTopic(current,true,current.parked);
      if (restore) list.scrollTop = restore.scroll;
      reconnectAll();
      startUnloading();
    }
  };
};
