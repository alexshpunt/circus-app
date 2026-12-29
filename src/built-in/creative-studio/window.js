// The half in the window: the button next to the Inbox, the row in the menu of a chat, the works of all projects of the
// sidebar, and what the chats remember.
const {icons} = require('./icons.js');

module.exports = function startStudio({addButton,openPage,openServer,toChats,chats,storage}) {
  const viewers = new Map();
  let works = {home:'',places:{},projects:{},files:[]},asked,source,error,target;

  const button = addButton({name:'Creative Studio',icon:icons.studio,press() {
    follow();
    openPage();
  }});
  button.update({title:'Creative Studio'});

  // The viewers run on this computer, so they show only what is here.
  const folderOf = place => place && !place.machine ? place.folder : undefined;
  const chatFolder = chat => folderOf(chats.describe(chat)?.place);
  /** Asks for the works again when the sidebar has other folders. */
  function follow() {
    const folders = [...new Set([...chats.projects().map(({place}) => folderOf(place)),...chats.list().map(chatFolder)])].filter(Boolean).sort();
    if (!openServer || !folders.length || JSON.stringify(folders) === asked) return;
    asked = JSON.stringify(folders);
    source?.close();
    source = readWorks(folders);
  }
  function readWorks(folders) {
    let events;
    const server = openServer('assets',(address, failed) => {
      events?.close();
      error = failed;
      if (failed) return toChats(store);
      events = new EventSource(address);
      // It comes back by itself after a break, but not after a refusal.
      events.onerror = () => {
        if (events.readyState !== EventSource.CLOSED) return;
        error = new Error('the program for the list does not answer.');
        toChats(store);
      };
      events.onmessage = ({data}) => {
        works = JSON.parse(data);
        toChats(store);
      };
    },folders);
    return {close() {
      events?.close();
      server.close();
    }};
  }

  /** Of these folders, the ones that lie nearest above a project of the studio. */
  function nearestAbove(folder, places) {
    const above = places.filter(place => `${folder}/`.startsWith(`${works.places[place]}/`)),length = place => works.places[place].length;
    const nearest = Math.max(...above.map(length));
    return above.filter(place => length(place) === nearest);
  }
  const showsWorks = folder => ({place}) => folderOf(place) && works.projects[place.folder] === folder;
  const projectWith = folder => chats.projects().find(showsWorks(folder));
  /** The project of the sidebar for a project of the studio: its own one, or the nearest one that has it in a subfolder. */
  function homeOf(folder) {
    const own = projectWith(folder);
    if (own) return own;
    const projects = chats.projects(),[nearest] = nearestAbove(folder,projects.map(({place}) => folderOf(place)).filter(Boolean));
    return nearest && projects.find(({place}) => folderOf(place) === nearest);
  }
  const describeAll = ids => ids.map(id => ({id,...chats.describe(id)}));
  const store = {
    get files() {return works.files},
    /** The answer can take a while: at the first start Circus downloads the studio. */
    get isReading() {return !!source && !works.isComplete && !error},
    /** Why the works are not there. */
    get error() {return error},
    /** The way of the studio to write a path: from the home folder. */
    shorten:path => works.home && path.startsWith(works.home + '/') ? '~' + path.slice(works.home.length) : path,
    layout:{get:() => storage.get('layout'),set:value => storage.set('layout',value)},
    /** The work that the user saw last in the studio of a project: {path, time}. */
    last:{get:folder => storage.get('last')?.[folder],set:(folder, path) => storage.set('last',{...storage.get('last'),[folder]:{path,time:Date.now()}})},
    /** Whether a chat works in the studio. */
    mode:{
      get:chat => !!storage.get('mode')?.includes(chat),
      set(chat, isOn) {
        const others = (storage.get('mode') ?? []).filter(id => id !== chat && chats.describe(id));
        storage.set('mode',isOn ? [...others,chat] : others);
      }
    },
    /** The folder of the project with works that a chat belongs to, or of the only one in the folder of the chat. */
    projectOf(chat) {
      const place = chatFolder(chat),own = works.projects[place],all = [...new Set(works.files.map(({folder}) => folder))];
      if (own) return all.find(folder => folder === own);
      const inside = place ? all.filter(folder => nearestAbove(folder,[place]).length) : [];
      return inside.length === 1 ? inside[0] : undefined;
    },
    /** A project in a subfolder has the way to it in its name. */
    nameOf(folder) {
      const home = homeOf(folder);
      if (!home) return folder.split('/').at(-1);
      return projectWith(folder) ? home.name : home.name + folder.slice(works.places[home.place.folder].length);
    },
    /** The folders of projects in the order of the sidebar, and then those that are in no project there. */
    inOrder(folders) {
      const projects = chats.projects(),places = new Map(folders.map(folder => [folder,projects.findIndex(({id}) => id === homeOf(folder)?.id)]));
      return [...places].sort(([,a],[,b]) => (a < 0) - (b < 0) || a - b).map(([folder]) => folder);
    },
    /** The chats of a project: [{id, name, icon}]. Without one, the chats of the nearest folder above that has some. */
    chatsIn(folder) {
      const all = chats.list(),own = all.filter(chat => works.projects[chatFolder(chat)] === folder);
      if (own.length) return describeAll(own);
      const places = nearestAbove(folder,all.map(chatFolder).filter(Boolean));
      return describeAll(all.filter(chat => places.includes(chatFolder(chat))));
    },
    /** {name, start}: start() makes a chat in the project of the sidebar and returns its ID. Nothing if no project has the folder. */
    starterOf(folder) {
      const project = homeOf(folder);
      return project && {name:project.name,start:() => chats.startIn(project.id)};
    },
    describe:chats.describe,
    write:chats.write,
    /** Runs the viewer of a folder while somebody needs it: run(address, error). Returns the end of this need. */
    needViewer(folder, run) {
      let own = viewers.get(folder);
      if (!own) {
        own = {runs:new Set()};
        viewers.set(folder,own);
        own.server = openServer('viewer',(...answer) => {
          own.answer = answer;
          for (const run of [...own.runs]) run(...answer);
        },[folder]);
      }
      own.runs.add(run);
      if (own.answer) run(...own.answer);
      return () => {
        if (!own.runs.delete(run) || own.runs.size) return;
        own.server.close();
        viewers.delete(folder);
      };
    },
    /** The chat works in the studio: on this work, or on the last one of its project. comments: go into its message. */
    async work(chat, path, comments = []) {
      target = {chat,path,comments};
      await chats.open(chat);
      toChats(store);
    },
    takeTarget(chat) {
      if (target?.chat !== chat) return;
      const own = target;
      target = undefined;
      return own;
    }
  };
  chats.addMenuRow(chat => store.projectOf(chat) && {name:'Work in Creative Studio',icon:icons.studio,run:() => store.work(chat)});
  chats.watch(follow);
  follow();
  toChats(store);
}
