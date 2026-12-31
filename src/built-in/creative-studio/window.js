// The half in the window: the row in the menu of a chat, and the works in the folders of all chats.
const {icons} = require('./icons.js');
const samples = require('./samples.js');

module.exports = function startStudio({openServer,toChats,chats}) {
  const viewers = new Map();
  let works = samples?.answer ?? {home:'',places:{},files:[]},asked,source,error,target;

  // The viewers run on this computer, so they show only what is here.
  const folderOf = place => place && !place.machine ? place.folder : undefined;
  const chatFolder = chat => samples ? samples.folder : folderOf(chats.describe(chat)?.place);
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

  const store = {
    get files() {return works.files},
    /** The answer can take a while: at the first start Circus downloads the studio. */
    get isReading() {return !!source && !works.isComplete && !error},
    /** Why the works are not there. */
    get error() {return error},
    /** The way of the studio to write a path: from the home folder. */
    shorten:path => works.home && path.startsWith(works.home + '/') ? '~' + path.slice(works.home.length) : path,
    /** The works in the folder of a chat, at any depth. at: the path of the main script from this folder. */
    worksOf(chat) {
      const top = works.places[chatFolder(chat)];
      return top === undefined ? [] : works.files.filter(({path}) => path.startsWith(top + '/')).map(work => ({...work,at:work.path.slice(top.length + 1)}));
    },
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
    /** Whether the user wants to see the works of this chat now. */
    takeTarget(chat) {
      if (target !== chat) return false;
      target = undefined;
      return true;
    }
  };
  chats.addMenuRow(chat => store.worksOf(chat).length && {name:'Work in Creative Studio',icon:icons.studio,async run() {
    target = chat;
    await chats.open(chat);
    toChats(store);
  }});
  chats.watch(follow);
  follow();
  toChats(store);
}
