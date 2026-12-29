// Connects the extensions to one chat: the built-in ones and those of the machine. All that an extension adds through
// its API is written down under its name, so that the chat can take it back when the user turns the extension off or
// when it fails.
const createApi = require('extensions/api');
const createFields = require('extensions/fields');
const {errorHtml,styles} = require('extensions/views');
const createBlocks = require('extensions/blocks');
const createFooters = require('extensions/footers');
const createAnswerEntries = require('extensions/answer-entries');

// A reference to an attachment as a value of its own, not a text of the user with this word.
const FILE = /"attachment:[\w-]+"/;

/**
 * builtIn: [{name, title, source}], see bundle.mjs. list: the extensions of the machine, see real/extensions.mjs.
 * isOn: whether the user left one on. places: {name: the element that gets the views}.
 * chat: {isDemo, entries(type), entriesOf(type) with their id and time, addEntry(type, data), send(name, type, data), write(text), tell(from, text), readPicture(file)}.
 * command(words): runs a command of hc.
 * kit: the elements of Circus for extensions. repaint: draws all answers again. follow: keeps the end of the chat in sight after its height changed.
 * toMessage: puts a text into the message field. changed: the user typed in a view.
 */
module.exports = function createExtensions(host) {
  const {builtIn,isOn,places,errors,repaint,toMessage,changed,openSettings} = host;
  document.head.append(Object.assign(document.createElement('style'),{textContent:styles}));
  const running = new Map(),fields = createFields(),blocks = createBlocks({fail}),footers = createFooters({fail});
  const answerEntries = createAnswerEntries({fail,entries:host.chat.entriesOf,follow:host.follow});
  // Unsent answers of extensions: {name: {value, text}}.
  let kept = {};
  // What the rest of the chat gives, see api.js. Nothing starts before it is there.
  let parts;
  // The other half of the extensions, next to the sidebar. It comes after the chat. Without a sidebar there is none.
  let windowHalves;
  const isRunning = own => running.get(own.extension.name) === own && !own.error;
  const list = () => [...builtIn,...host.list().filter(({name}) => !builtIn.some(own => own.name === name))];

  /** Returns [[name of the extension, box]] of all views. */
  const boxes = () => [...running.values()].flatMap(({extension,views}) => views.map(box => [extension.name,box]));

  function showView(own, place, draw) {
    if (!places[place]) throw new Error(`There is no place "${place}". Places: ${Object.keys(places).join(', ')}`);
    const frame = document.createElement('div'),box = document.createElement('div');
    frame.className = 'extension-frame';
    box.className = 'extension-view';
    box.addEventListener('input',changed);
    frame.append(box);
    places[place].append(frame);
    own.views.push(box);
    function update() {
      if (!own.views.includes(box)) return;
      const next = box.cloneNode();
      draw(next);
      fields.swap(own.extension.name,box,next);
    }
    update();
    return {frame,box,update};
  }
  /** Calls run(value) for each value from the half in the window, see window.js. */
  function followWindow(own, run) {
    own.follows.push(run);
    if (windowHalves) meet(own,run);
  }
  function meet(own, run) {
    const leave = windowHalves.follow(own.extension.name,{run,failed:error => fail(own,error)});
    own.undo.push(leave);
    // The window outlives its chats.
    window.addEventListener('pagehide',leave);
  }
  const draft = {
    get:({extension}) => kept[extension.name]?.value,
    set(own, value, text) {
      // A message can still be on its way when the extension goes off. Its text is in the message field then.
      if (!isRunning(own)) return;
      kept[own.extension.name] = {value,text};
      changed();
    }
  };

  // A text that the user typed and did not send goes to the message.
  function takeBack(own) {
    const {name} = own.extension,typed = [...fields.take(own.views),kept[name]?.text];
    delete kept[name];
    own.listeners = [];
    for (const box of own.views.splice(0)) box.parentElement.remove();
    for (const undo of own.undo.splice(0).reverse()) undo();
    if (blocks.remove(own)) repaint();
    const texts = [...typed,...own.texts.splice(0)].filter(Boolean);
    if (texts.length) toMessage(texts.join('\n\n'));
  }
  function fail(own, error) {
    if (!isRunning(own)) return;
    console.error(error);
    own.error = error;
    takeBack(own);
    paintErrors();
  }
  function paintErrors() {
    const failed = [...running.values()].filter(({error}) => error);
    errors.innerHTML = failed.map(({extension,error}) => errorHtml(extension.title,error?.message ?? String(error))).join('');
  }
  errors.addEventListener('click',event => {
    if (event.target.closest('[data-settings]')) openSettings();
  });

  function start(extension) {
    const own = {extension,views:[],listeners:[],follows:[],undo:[],texts:[]};
    running.set(extension.name,own);
    // An error of the extension must not stop the work of the chat that called it.
    const guard = run => run && ((...values) => {
      try { return run(...values); } catch (error) { fail(own,error); }
    });
    const connect = () => createApi(own,{host,parts,guard,showView,blocks,footers,answerEntries,draft,followWindow});
    if (extension.source) guard(() => {
      new Function('circus',`${extension.source}\n//# sourceURL=/extensions/${extension.name}/index.js`)(connect());
    })();
    else load(own,connect).catch(error => fail(own,error));
  }
  async function load(own, connect) {
    const {problem,scripts} = own.extension;
    if (problem) throw new Error(problem);
    for (const script of scripts) {
      const {default:run} = await import(new URL(script,document.baseURI).href);
      // The user turned it off meanwhile.
      if (!isRunning(own)) return;
      await run(connect());
    }
  }
  function stop(own) {
    running.delete(own.extension.name);
    takeBack(own);
    paintErrors();
  }

  // An error in a button of a view reaches nobody else.
  function findOwner(text) {
    return [...running.values()].find(({extension}) => text?.includes(`/extensions/${extension.name}/`));
  }
  function watchErrors({filename,error = filename,reason = error}) {
    const own = findOwner(filename || reason?.stack);
    if (own) fail(own,reason);
  }
  window.addEventListener('error',watchErrors);
  window.addEventListener('unhandledrejection',watchErrors);

  function emit(event) {
    if (event === 'entries' && answerEntries.hasNew()) repaint();
    for (const own of [...running.values()]) {
      for (const listener of [...own.listeners]) {
        if (listener.event !== event) continue;
        try { listener.run(); } catch (error) { fail(own,error); }
      }
    }
  }
  /** Starts and stops extensions after a change of the list or of the switches. */
  function sync() {
    if (!parts) return;
    for (const extension of list()) {
      const own = running.get(extension.name),on = isOn(extension.name);
      if (on && !own) start(extension);
      if (!on && own) stop(own);
    }
  }

  return {
    blocks,footers,answerEntries,emit,list,sync,
    /** Gives the parts of the chat that extensions use, and starts the extensions. */
    begin(given) {
      parts = given;
      sync();
    },
    /** halves: see window.js. */
    meetWindow(halves) {
      windowHalves = halves;
      for (const own of [...running.values()]) for (const run of own.follows) if (isRunning(own)) meet(own,run);
    },
    /** id: goes to choose() of the page. keepFocus: the focus stays where it is. */
    openPage:(name, id, keepFocus) => running.get(name)?.page?.open(id,keepFocus),
    /** What the comments of the message need from the views of extensions. */
    reviews:() => parts?.comments.reviews() ?? [],
    /** What the user typed and chose and did not send, for restore() after a start of the window. */
    snapshot:() => ({fields:fields.snapshot(boxes()),kept,hasFiles:FILE.test(JSON.stringify(kept))}),
    restore(saved) {
      kept = {...saved?.kept};
      fields.restore(saved?.fields,boxes());
      emit('draft');
    }
  };
};
