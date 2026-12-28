// The interface `circus` that an extension gets. Each call that adds something also writes down how to take it back,
// so an extension can go off at any time. The errors of its functions come to guard().
const createTabs = require('extensions/tabs');

const EVENTS = ['entries','draft','terminals'];

/**
 * own: {extension, views, listeners, undo}, what a running extension has added.
 * host: what the chat gives, see createExtensions(). showView(own, place, draw), blocks, draft, followWindow(own, run): from the same place.
 * parts: the services that need the whole chat: {panel, webPages, links, settings, pages, comments, fileKinds, messageParts, passwords, databases, isSample, addAnnotator}.
 */
module.exports = function createApi(own,{host,parts,guard,showView,blocks,draft,followWindow}) {
  const {name} = own.extension,{chat,kit,repaint} = host;
  const {panel,webPages,links,settings,pages,comments,fileKinds,messageParts,passwords,databases,isSample,addAnnotator} = parts;
  let kinds = 0,views = 0,hasComments = false;
  const undo = take => {own.undo.push(take)};
  const guardAll = options => Object.fromEntries(Object.entries(options)
    .map(([key,value]) => [key,typeof value === 'function' ? guard(value) : value]));

  function addTabs(options) {
    const plain = comments.addPlain({name:options.name + ' tab',open:guard(options.open),isNeeded:() => !hasComments});
    undo(plain.remove);
    const tabs = createTabs({id:'docExtension-' + name + (kinds++ ? '-kind' + kinds : ''),panel,guard,cover:plain.coverTab},options);
    undo(tabs.remove);
    return tabs;
  }

  return {
    /** Shows what draw(box) puts into the box. The user can comment on its text. Returns {update()}, which draws again. */
    addView(place, draw) {
      const {frame,box,update} = showView(own,place,draw),title = `${own.extension.title} view${views++ ? ' ' + views : ''}`;
      const plain = comments.addPlain({name:title,open() {},isNeeded:() => !hasComments});
      undo(plain.remove);
      plain.coverView({root:frame,box,name:title,room:frame.closest('.workspace')});
      return {update};
    },
    /**
     * Draws the code blocks of this language in the answers of the agent. draw(box, {info, source, before, reply})
     * runs again in the same box when the reply changes. info: the words after the language. before: the text of the
     * answer above the block. reply: the next message of the user, absent while there is none.
     */
    addBlock(language, draw) {
      blocks.add(own,language,draw);
      repaint();
    },
    /**
     * Adds the tab of the extension to the side panel, one for each extension. The user can comment on what it shows.
     * An extension that calls addComments() before takes care of that itself, for all its tabs. open() runs when the user
     * asks for the tab. Returns {box, open(), close(), rename(label), isOpen(), isCurrent()}.
     */
    addTab:options => addTabs(options).create(),
    /**
     * Adds a kind of tabs to the side panel, with one row in the page of a new tab. open() runs when the user chooses it.
     * before: the name of the view that the row stands before, by default the last one.
     * Returns {create({label, again})}, which gives a tab as addTab does. again() opens a closed one anew.
     * takeOut({area, selector, nameOf(part), open(part)}) lets the user drag parts of a view, such as the names in a
     * list, to any place of the side panel. open(part) opens a tab for the part.
     */
    addTabs(options) {
      const {create,takeOut} = addTabs(options);
      return {create,takeOut};
    },
    /** Adds a page to Settings. paint() runs when it shows. Returns {open()}. */
    addSettings({name:label,icon,box,paint}) {
      const id = `${name}-${label.toLowerCase()}`;
      undo(settings.add({id,group:'App',name:label,icon,box,paint:guard(paint),known:() => true}));
      return {open:() => settings.open(id)};
    },
    /**
     * Adds the page of the extension. It takes the place of all chats of the window, as Settings does. open() of the
     * window half opens it, and its rows are in the sidebar. rows(), choose(id), takeEscape(): see window-pages/index.js.
     * Returns {view, head, open(id), close(), isOpen(), update()}. update() draws the rows again.
     */
    addPage({title,rows,choose,takeEscape}) {
      const show = guard(choose),{remove,open,...page} = pages.add({id:'page-' + name,title,rows:guard(rows),choose:show,takeEscape:guard(takeEscape)});
      undo(remove);
      own.page = {...page,open(id) {
        show(id);
        // An error in choose() took the page away.
        if (!own.error) open();
      }};
      return own.page;
    },
    /** Calls run(value) with the value that the half in the window gave with toChats(), now or when it comes. */
    fromWindow:run => followWindow(own,guard(run)),
    /** Adds CSS to the chat. */
    addStyles(text) {
      const style = Object.assign(document.createElement('style'),{textContent:text});
      document.head.append(style);
      undo(() => style.remove());
    },
    /** A press on a web link in the chat opens it with open(url). */
    openLinks(open) {
      undo(links.opensInside(guard(open)));
    },
    /**
     * The comments of the user on the views of the extension, one call for each extension. They go with the message.
     * open(document) shows a document and returns its tab {root, notes}. knows(mark) tells whether the document of a
     * comment belongs to the extension. Without documents of its own the extension needs neither. For the result see
     * comments.js.
     */
    addComments(options) {
      hasComments = true;
      const added = comments.add({name,guard,guardAll},options);
      undo(added.remove);
      return added.comments;
    },
    /**
     * Puts comments over all contents of Circus. Only one extension can do this. For create(core) see contents/annotators.js.
     * When the extension goes off, the comments that the user did not send go to the message field as text.
     */
    addAnnotator(create) {
      const stop = addAnnotator(guard(create));
      undo(() => {own.texts.push(stop())});
    },
    /**
     * Adds something to the next message of the user: {has(), take()}. The message goes with it, also without a text of the
     * user. take() gives {text} when the message goes. More of a part is in message-parts.js. Returns {update()}: has()
     * changed.
     */
    addMessagePart(part) {
      const {update,remove} = messageParts.add(guardAll(part));
      undo(remove);
      return {update};
    },
    /**
     * Adds a view for a kind of file, in Files and in each view that shows files. matches(path) says which files it takes.
     * draw(box, {path, blob}) draws the content, and again after a change of the file. The user can select its text and
     * draw on it. parts: a selector of the elements that can also get a comment, such as the cells of a table. An element
     * names its place with data-scope, and with data-quote its content.
     */
    addFileKind({matches,draw:show,parts}) {
      const fail = guard(error => {throw error});
      undo(fileKinds.addKind({matches:guard(matches),draw:async (...values) => {
        try { await show(...values); } catch (error) { fail(error); }
      },parts}));
    },
    /**
     * Real web pages, only in the Windows app and null elsewhere. connect(element, options) shows a page over the
     * element, see web-pages/index.js. openOutside(url) opens an address in the browser of the system.
     */
    webPages:webPages && {
      openOutside:webPages.openOutside,
      connect(place, options) {
        const page = webPages.connect(place,guardAll(options));
        undo(page.close);
        return page;
      }
    },
    /**
     * The saved passwords: ask(op, data). The answers have sites and usernames, never a password. But a script of the
     * extension in a page can read what was filled in there. Null in an app without them.
     */
    passwords,
    /**
     * A SQLite database of the extension on this computer, one for all chats and windows. run([{sql, values}]) runs the
     * statements together, all or none, and resolves with the rows of each one: [[{column: value}]]. It outlives a
     * restart, an update and the switch of the extension. It is not encrypted. Null outside the Windows app.
     */
    database:databases && {run:statements => databases.ask('run',{extension:name,statements})},
    /** The window shows samples and no real work. */
    isSample,
    /** What the user has not sent. It is kept with the draft of the message, also over a restart. */
    draft:{
      get:() => draft.get(own),
      /** text: goes to the message field when the user turns the extension off. */
      set:(value, text = '') => draft.set(own,value,text)
    },
    /** The elements of Circus. Use them, so that the extension looks and works as the rest. */
    kit,
    /** Calls run(event) for each key that the user presses in the chat and that nothing took. */
    onKey(run) {
      const listen = guard(run),take = event => {
        // The window passes on the keys of the sidebar as events of its own.
        if (event.isTrusted && !event.defaultPrevented) listen(event);
      };
      document.addEventListener('keydown',take);
      undo(() => document.removeEventListener('keydown',take));
    },
    /** Calls run() after the event. "entries": the half in the agent stored more in the session. "draft": the draft is back after a restart. "terminals": those of the agent changed. */
    on(event, run) {
      if (!EVENTS.includes(event)) throw new Error(`There is no event "${event}". Events: ${EVENTS.join(', ')}`);
      own.listeners.push({event,run});
    },
    chat:{
      /** The ID of the chat, as the half in the window knows it. Undefined in a page with one chat. */
      get id() {return chat.id},
      /** The folder of the project on the machine of the chat, such as ~/shop. The user can change it before the first message. */
      get folder() {return chat.folder()},
      /** A chat without a real agent. */
      isDemo:chat.isDemo,
      /** Returns the data that the half in the agent stored in the session under this type. */
      entries:chat.entries,
      /** Gives data to the half in the agent. Resolves when it is there, and starts an agent that sleeps. */
      send:(type, data) => chat.send(name,type,data),
      /** Sends a message of the user in Markdown, also to an agent without a half of the extension. Fails when it did not arrive. */
      write:chat.write,
      /** Returns {data, mimeType} of an attached picture, as an agent takes it. */
      readPicture:chat.readPicture,
      /**
       * What the agent runs in the background. list() returns those that run first, and then the ended ones: [{id, name,
       * command, program, machine, call, began, end, exit, isRunning, canStop}]. program: what runs in it now. machine:
       * empty for the one of the agent. call: the step that started it. The times are those of kit.clock. exit: absent
       * when somebody stopped it. output(id) resolves with the end of its output, and stop(id) when the agent took it.
       */
      terminals:chat.terminals,
      /** Goes to a step in the chat. Returns false when the chat has not loaded it. */
      showStep:chat.showStep
    }
  };
};
