// What a window gives to the extensions: buttons next to the name of the app, and the chats of the sidebar without the
// archive. See extensions/window.js.
const NEWS = 1000;
const chatWatchers = new Set(),changedChats = new Set(),changedPlaces = new Set();
const placeKey = ({agent,session,machine}) => JSON.stringify([agent,session,machine ?? '']);
let newsTimer, listed = new Set();

// These come many times in a second while an agent works, and they say nothing new: no message and no entry.
const STEPS = new Set(['tool_call','tool_call_update','agent_thought_chunk','agent_thought','usage_update','token_usage','terminal_update']);
const saysNothing = ({method,params} = {}) => method === '_app.circus/status' || STEPS.has(params?.update?.sessionUpdate);
// An agent that writes tells about itself many times in a second.
function tellSoon() {
  if (!chatWatchers.size) return;
  newsTimer ??= setTimeout(() => {
    newsTimer = undefined;
    const ids = topics(state.root).filter(item => {
      const place = changedPlaces.size && shell.sessionOf(item);
      return changedChats.has(item.id) || place && changedPlaces.has(placeKey(place));
    }).map(({id}) => id);
    const gone = [...changedChats].some(id => !ids.includes(id));
    changedChats.clear();
    changedPlaces.clear();
    if (ids.length || gone) for (const run of [...chatWatchers]) run(ids);
  },NEWS);
}
function chatChanged({id}) {
  changedChats.add(id);
  tellSoon();
}
// A chat came to the sidebar, or left it for the archive.
function listChats() {
  const ids = new Set(topics(state.root).map(({id}) => id)),moved = [...ids.symmetricDifference(listed)];
  listed = ids;
  for (const id of moved) chatChanged({id});
}

// The messages of a chat of the samples. Its history is in the page.
function sampleMessages(item) {
  return (shell.historyOf(item) ?? []).flatMap(({user,t,responses = []}) => [
    ...user ? [{from_user:true,text:user,time:t}] : [],
    ...responses.map(({text,rt}) => ({from_user:false,text,time:rt}))
  ]);
}
// run(found) runs for each machine, so one that is slow holds up nobody else. After a failure its chats count as changed.
const TRY_AGAIN = 30000;
function findBlocks(language, run, ids, type) {
  const chats = topics(state.root).filter(({id}) => !ids || ids.includes(id)).map(item => ({item,place:shell.sessionOf(item)}));
  const samples = chats.filter(({place}) => !place).map(({item}) => ({chat:item.id,messages:sampleMessages(item),entries:[]}));
  if (samples.length) run(samples);
  for (const [machine,own] of Map.groupBy(chats.filter(({place}) => place && shell.agents),({place}) => place.machine)) {
    findOn(machine,own).then(run,error => {
      console.warn('The messages of a machine did not come:',error);
      setTimeout(() => own.forEach(({item}) => chatChanged(item)),TRY_AGAIN);
    });
  }
  async function findOn(machine, own) {
    const link = shell.agents.on(machine);
    await link.opened;
    const found = await link.blocks(language,own.map(({place:{agent,session}}) => ({agent,session})),type);
    return own.map(({item,place:{agent,session}}) => {
      // A watcher from before this version tells no entries.
      const {messages = [],entries = []} = found.find(chat => chat.agent === agent && chat.session === session) ?? {};
      return {chat:item.id,messages,entries:entries.map(({data}) => data)};
    });
  }
}

// Chats whose session opened or failed to open. Before that a message would come in front of the history.
const openedChats = new Set(),openWaiters = new Map();
function chatOpened({id}) {
  openedChats.add(id);
  openWaiters.get(id)?.resolve();
  openWaiters.delete(id);
}
// open(): makes the page of the chat, if there is none.
async function openChat(id, open) {
  const item = get(id);
  if (!item || item.gone) throw new Error('This chat is not there any more.');
  if (!shell.frame(id)) openedChats.delete(id);
  open(item);
  if (openedChats.has(id)) return;
  if (!openWaiters.has(id)) openWaiters.set(id,Promise.withResolvers());
  await openWaiters.get(id).promise;
}
async function writeToChat(id, text, choice) {
  await openChat(id,() => shell.open(id));
  await shell.frame(id).contentWindow.demo.write(text,choice);
}

/** icon: see action-icons.js. */
function addHeadButton({name,icon,press}) {
  const button = document.createElement('button');
  Object.assign(button,{type:'button',className:'icon-button head-count',title:name,onclick:press});
  button.innerHTML = `${actionIcon(icon)}<span></span>`;
  button.setAttribute('aria-label',name);
  head.querySelector('.back').before(button);
  return {
    /** count: 0 shows no number. tone: "calls", "urgent" or nothing. */
    update({count,title = name,tone,hidden = false}) {
      button.hidden = hidden;
      // Without a number it is a button with an icon as all others.
      button.className = `${count ? 'head-name' : 'icon-button'} head-count`;
      button.querySelector('span').textContent = count || '';
      button.title = title;
      button.setAttribute('aria-label',title);
      if (tone) button.dataset.tone = tone;
      else delete button.dataset.tone;
    },
    remove:() => button.remove()
  };
}

const entryWatchers = new Set(),menuRows = new Set();
// The rows of extensions in the menu of a chat.
const extensionRows = item => [...menuRows].map(draw => draw(item.id)).filter(Boolean)
  .map(({name,icon,run}) => ({name,icon:libraryMark(icon) ?? actionIcon(icon),run}));
const samePlace = (item, place) => {
  const own = shell.sessionOf(item);
  return own && placeKey(own) === placeKey(place);
};
function takeEntries({entries,...place}) {
  if (!entryWatchers.size) return;
  const item = topics(state.root).find(item => samePlace(item,place));
  if (!item) return;
  for (const {id,customType,timestamp,data} of entries) for (const {type,run} of [...entryWatchers]) {
    if (type === customType) run({chat:item.id,id,time:Date.parse(timestamp),data});
  }
}
async function addEntry(id, type, data) {
  const place = get(id) && shell.sessionOf(get(id));
  if (!place) throw new Error('This chat has no history yet.');
  const link = shell.agents.on(place.machine);
  await link.opened;
  await link.addEntry(place.agent,place.session,type,data);
}

function connectExtensions(switches) {
  shell.agents?.watchEntries(takeEntries);
  shell.agents?.watchSessions(place => {
    if (!chatWatchers.size || saysNothing(place.message)) return;
    changedPlaces.add(placeKey(place));
    tellSoon();
  });
  const builtIn = require('extensions/built-in'),packages = () => shell.agents?.extensions() ?? [];
  const {createCatalogue,ownSettings} = require('settings/catalogue');
  const settings = createCatalogue({own:() => ownSettings({sidebar:{keepsClosed,setKeepsClosed,helperLook,setHelperLook,projectLook,setProjectLook,clownFigure,setClownFigure,asks,setAsks,canNotify,notifies,setNotifies,sounds,setSounds,tellsFinished,setTellsFinished},
    source:shell.agents,textWidth:workspace.textWidth,switches,extensions:() => [...builtIn,...packages().filter(({name}) => !builtIn.some(own => own.name === name))]}),
  // A page of the settings can be open.
  changed() {for (const frame of shell.frames()) frame.contentWindow.demo?.paintSettings?.()}});
  settings.add(workspace.themes.settings);
  return require('extensions/window')({builtIn,packages,switches,settings,agents:shell.agents,
    locks:require('machine-locks')({own:navigator.locks,service:shell.locks}),addButton:addHeadButton,
    openPage:(name, id) => chat().demo.openPage(name,id),addList:createList,
    chats:{
      list:() => topics(state.root).map(({id}) => id),
      projects:() => descendants(state.root).filter(({type,parked}) => type === 'group' && !parked)
        .map(project => ({id:project.id,name:project.name,chats:topics(project).map(({id}) => id),place:project.path ? {machine:shell.agents?.machineOf(machineOf(project)),folder:project.path} : undefined})),
      startIn(id) {
        startChat(get(id) ?? state.root);
        return state.selected.id;
      },
      describe(id) {
        const item = get(id),{machine,folder} = item && shell.sessionOf(item) || {};
        return item && {name:item.name,icon:chatIcon(item),place:folder && {machine,folder}};
      },
      findBlocks,write:writeToChat,callUser,addEntry,mark:markActivity,
      isShown:id => state.selected?.id === id || workspace.shown(id),
      onEntry(type, run) {
        const watcher = {type,run};
        entryWatchers.add(watcher);
        return () => entryWatchers.delete(watcher);
      },
      addMenuRow(draw) {
        menuRows.add(draw);
        return () => menuRows.delete(draw);
      },
      open:id => openChat(id,requestTopic),
      watch(run) {
        chatWatchers.add(run);
        return () => chatWatchers.delete(run);
      }
    }});
}
