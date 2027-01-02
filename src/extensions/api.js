// The interface `circus` that an extension gets. Each call that adds something also writes down how to take it back,
// so an extension can go off at any time. The errors of its functions come to guard().
const createTabs = require('extensions/tabs');
const connectPage = require('extensions/page-comments');

const EVENTS = ['entries','draft','terminals','recording','conversation','answers','commands'];

/**
 * own: {extension, views, listeners, undo}, what a running extension has added.
 * host: what the chat gives, see createExtensions(). showView(own, place, draw), blocks, footers, answerEntries, draft, followWindow(own, run): from the same place.
 * parts: the services that need the whole chat: {panel, webPages, links, settings, chatOptions, pages, comments, fileKinds, messageParts, messageTools, passwords, transcription, agents, profiles, databases, isSample, addAnnotator, menuRows, shownFiles}.
 */
module.exports = function createApi(own,{host,parts,guard,showView,blocks,footers,answerEntries,draft,followWindow}) {
  const {name} = own.extension,{chat,kit,repaint} = host;
  const {panel,webPages,links,settings,chatOptions,pages,comments,fileKinds,messageParts,messageTools,passwords,transcription,agents,profiles,databases,isSample,addAnnotator,menuRows,shownFiles,fileFilters} = parts;
  // The comments that the extension asked for, and those on the web page of a tab: {tab: {comments, name, connected(page)}}.
  let kinds = 0,views = 0,ownComments;
  const pageComments = new WeakMap();
  const undo = take => {own.undo.push(take)};
  const guardAll = options => Object.fromEntries(Object.entries(options)
    .map(([key,value]) => [key,typeof value === 'function' ? guard(value) : value]));

  function addTabs(options) {
    const plain = comments.addPlain({name:options.name + ' tab',
      open:guard(options.openThing ? ({thing}) => options.openThing(thing?.id) : options.open ?? (() => {}))});
    undo(plain.remove);
    const tabs = createTabs({id:'docExtension-' + name + (kinds++ ? '-kind' + kinds : ''),panel,guard,cover:plain.coverTab},options);
    undo(tabs.remove);
    return tabs;
  }
  /** A comment on the web page of this tab opens it, also after a restart. */
  function keepPageComments(tab,{name:title,open}) {
    const name = title + ' page';
    let last;
    const added = comments.add({name:`${own.extension.name} page`,guard,guardAll},{knows:mark => mark.artifact === name,open() {
      open();
      return last;
    }});
    undo(added.remove);
    pageComments.set(tab,{comments:added.comments,name,connected(page) {last = page}});
  }
  function connectWithComments(place,options) {
    const kept = pageComments.get(options.comments.tab) ?? {comments:ownComments};
    if (!kept.comments) throw new Error('Comments on a page in a tab of addTabs() need addComments({open, knows}) first');
    const page = connectPage({webPages,isDemo:chat.isDemo,...kept},place,{...guardAll(options),comments:guardAll(options.comments)});
    kept.connected?.(page);
    return page;
  }

  return {
    /** Shows what draw(box) puts into the box. The user can comment on its text. Returns {update()}, which draws again. */
    addView(place, draw) {
      const {frame,box,update} = showView(own,place,draw),title = `${own.extension.title} view${views++ ? ' ' + views : ''}`;
      const plain = comments.addPlain({name:title,open() {}});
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
     * Adds something next to the buttons below each message. draw(box, {ids, isUser, text, last, firstId, lastId}) runs again in the same box
     * when the message changes. ids: those of the message, or of all texts in the answer in their order. They stay the
     * same after a restart. isUser: the user wrote it. last: the words on which the agent stopped since the message of the user,
     * without what it said between its steps. firstId, lastId: of the first and the latest of these texts. All are missing while the agent
     * still works. Returns {update()}, which draws all of them again.
     */
    addMessageFooter(draw) {
      const {update,remove} = footers.add(own,draw);
      undo(remove);
      return {update};
    },
    /**
     * Draws each entry of this type in the text of the answer, at the time when it came. draw(box, {id, time, data}) runs
     * once for a place, and again after update() of the result. The box is empty at first and keeps what is in it.
     * shows(entry): whether the entry has a place now. Without it each entry has one.
     */
    addToAnswers(type, draw, {shows} = {}) {
      const {update,remove} = answerEntries.add(own,type,draw,shows);
      undo(() => {
        remove();
        repaint();
      });
      repaint();
      return {update() {
        if (answerEntries.hasNew()) repaint();
        update();
      }};
    },
    /**
     * Runs a command that the core half of the extension added to circus, on this computer: the words after circus. Resolves
     * with its JSON, and fails with its message. Needs no agent, but a real chat.
     */
    command:host.command,
    /**
     * Adds the tab of the extension to the side panel, one for each extension. The user can comment on what it shows,
     * except where the extension has comments of its own: in the root of an addContent() and in the box of an addFiles(). If
     * the whole box is such a root, call addContent() before the tab opens for the first time.
     * open() runs when the user asks for the tab, and after a restart for a tab that was open. Returns {box, open(), close(), rename(label), isOpen(), isCurrent(), shows(thing)}.
     * A tab that shows several things in turn, such as one of many terminals, calls shows({id, name}) each time before it
     * draws one, and shows() for the content without a thing, such as the list. A comment then stays with its thing, and
     * the agent reads its name. id: a text that stays the same after a restart. open(id) runs when the user goes to such a
     * comment, with undefined for the list. The content can come later. bar: as in addTabs().
     */
    addTab(options) {
      const {create} = addTabs({...options,reopen:() => options.open()}),tab = create({goTo:options.open,bar:options.bar});
      if (webPages) keepPageComments(tab,options);
      return tab;
    },
    /**
     * Adds a kind of tabs to the side panel, with one row in the page of a new tab. open() runs when the user chooses it.
     * Without open() there is no row, for tabs that only the extension opens.
     * before: the name of the view that the row stands before, by default the last one.
     * makesNew: each press on the row makes something new, such as a terminal. Then the row never opens by itself.
     * more(): more rows below it, read each time the page shows and after update() of the result: [{name, icon, facts, open()}]. A row with
     * menu(anchor, take) in place of open() opens a menu, and take(open) runs the choice, so that the new tab takes the place of the page.
     * Returns {create({label, again, goTo, state, bar}), update()}. create() gives a tab as addTab does, and also remove(): the tab goes
     * for good, and the user cannot open it again. again() opens a closed one anew. A tab that calls shows() needs goTo(id):
     * it shows the thing of a comment, as open(id) of addTab() does.
     * state() gives plain data of the tab, and reopen(state, label) opens a tab with it after a restart of Circus.
     * Without reopen() these tabs do not come back.
     * bar: an element with the names or buttons of the tab. Circus puts it above the box, and the buttons of the comments
     * stand at its end. Without it they have a bar of their own.
     * before: the button of the bar that stands after those of the comments. isBarBelow: the bar stands below the box.
     * thing {id, name}: the tab has only this thing, see shows(). A press on one of its comments then opens it with openThing(id).
     * ends(): true while the thing of the tab ends with it. Then × says End, and a closed tab does not come back. closed(): the user closed
     * the tab. focus(): puts the cursor into the content, when the user goes to the tab with the mouse or with Ctrl+Tab.
     * The tab also has isKept(): it is in the panel, also while nothing shows it.
     * contents(): what the search of the side panel (Ctrl+Shift+F) finds, also while no tab is open. Without it the search
     * reads the text of each open tab. It gives, also later, a list of {name, note, icon, lines(), open(), group, href}.
     * openThing(id), with contents(): opens one of them that the sidebar names, such as a terminal. It returns true, or false when it is not there.
     * lines(): the texts in it, or a promise of them. open(): shows it. group {name, icon}: a thing of the chat that is no
     * tab of its own. href: a link, in place of open(). addTab() takes contents() too.
     * takeOut({area, selector, nameOf(part), open(part)}) lets the user drag parts of a view, such as the names in a
     * list, to any place of the side panel. open(part) opens a tab for the part.
     */
    addTabs(options) {
      const {create,update,takeOut,landing} = addTabs(options);
      return {create,update,takeOut,landing};
    },
    /**
     * Adds a page to Settings. paint() runs when it shows and after a change of the settings. fromHost: the page opens only
     * when the agent host answers. Returns {open()}.
     */
    addSettings({name:label,icon,box,paint,fromHost}) {
      const id = `${name}-${label.toLowerCase()}`;
      undo(settings.add({id,group:'App',name:label,icon,box,paint:guard(paint),...(!fromHost && {known:() => true})}));
      return {open:() => settings.open(id)};
    },
    /**
     * Adds a section to the settings of this chat, under the three dots of the chat. It holds only what differs in this
     * chat, so its first value is that of Settings. box: an element. paint() runs before the user sees it. Returns
     * {place()}: the box has another height. A page without chats has no such settings.
     */
    addChatSettings({title,box,paint}) {
      if (chatOptions) undo(chatOptions.add({title,scope:'this chat',box,paint:guard(paint)}));
      return {place:() => chatOptions?.place()};
    },
    /**
     * Adds the page of the extension. It takes the place of all chats of the window, as Settings does. With besidePanel it
     * takes only the place of the chat, and the side panel stays. openPage() of the window half opens it, and its
     * rows are in the sidebar. rows(), choose(id), takeEscape(): see window-pages/index.js.
     * Returns {view, head, open(id), close(), isOpen(), update(), search()}. update() draws the
     * rows again, and search() puts the cursor into the field over them.
     */
    addPage({title,rows,choose,takeEscape,opened,closed,besidePanel,landing}) {
      const show = guard(choose);
      const {remove,open,...page} = pages.add({id:'page-' + name,title,rows:guard(rows),choose:show,takeEscape:guard(takeEscape),opened:guard(opened ?? (() => {})),closed:guard(closed ?? (() => {})),besidePanel,landing});
      undo(remove);
      own.page = {...page,open(id) {
        show(id);
        // An error in choose() took the page away.
        if (!own.error) open();
      }};
      return own.page;
    },
    /**
     * Calls run(value) with the value that the half in the window gave with toChats(), now or when it comes. run can
     * return a function that takes its work back: it runs before the next value and when the extension goes off.
     */
    fromWindow(run) {
      let back;
      const takeBack = () => {
        const last = back;
        back = undefined;
        if (typeof last === 'function') last();
      };
      undo(takeBack);
      // The window outlives its chats.
      window.addEventListener('pagehide',takeBack);
      followWindow(own,guard(value => {
        takeBack();
        back = run(value);
      }));
    },
    /** Gives the side panel all the room that the chat can spare, and the width from before back. */
    stretchPanel:on => panel?.stretch(on),
    /** Adds buttons to the top of the card with the settings of this chat, for what the extension does in it. draw() returns [{name, run}] each time the card opens. */
    addMenuRows(draw) {
      const own = guard(draw);
      menuRows.chat.add(own);
      undo(() => menuRows.chat.delete(own));
    },
    /** Adds a row to the menu of a file: in Files, and of a link or a path in the chat. draw(path) returns {name, icon, run}, or nothing. icon: HTML. */
    addFileMenuRow(draw) {
      const own = guard(draw);
      menuRows.file.add(own);
      undo(() => menuRows.file.delete(own));
    },
    /** Fills the group Artifacts of Files. list() returns the paths of the files, the newest first. Files asks again and again while the user sees it. */
    addArtifacts(list) {
      const own = guard(list);
      shownFiles.add(own);
      undo(() => shownFiles.delete(own));
    },
    /**
     * Adds a filter to Files: a button next to its search shows only these files, in their folders. The tree also gives them
     * a look of their own. name: such as Assets. icon: SVG of the button. files() returns [{path, name, kind, icon, place}].
     * path: as in the tree of the project. name: in place of the file name. kind: words behind it, such as Sound. icon: SVG.
     * place: the path where the filter shows it, by default its own. note(): what the empty list says. Returns {update(),
     * show()}. update(): files() gives something else now. show() opens Files with this filter in a wide panel.
     */
    addFileFilter({name,icon,files,note = () => 'No files'}) {
      const {update,show,remove} = fileFilters.add({name,icon,files:guard(files),note:guard(note)});
      undo(remove);
      return {update,show};
    },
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
     * For web addresses that are no links of the page, such as those in a terminal. open(url, outside) opens one as a press on its
     * link does, with `outside` in the browser of the system. menu(url, {anchor, point}) opens the menu of the right button.
     * files: the same for the files that such a text names. files.find([name, …]) resolves with the first one that is there, or with
     * nothing. A name is a path as an agent writes it, also with a line, and begins in the folder of the chat. files.open(file)
     * opens it as a press on its link does, and files.menu(file, {anchor, point}) opens its menu.
     */
    links:{open:links.open,menu:links.menu,files:links.files},
    /**
     * Comments that the extension takes care of itself, one call for each extension: on a content without text and
     * elements, on files, and for a place of its own, such as an answer. Tabs, views, blocks and web pages have comments
     * without it. The comments go with the message.
     * open(document) shows a document and returns its tab {root, notes}. knows(mark) tells whether the document of a
     * comment belongs to the extension. picture(marks) gives the picture of these comments for the agent, {name, url}, see
     * kit.markedPicture. Without documents of its own the extension needs none of them. For the result see comments.js.
     */
    addComments(options) {
      const added = comments.add({name,guard,guardAll},options);
      undo(added.remove);
      ownComments = added.comments;
      return ownComments;
    },
    /**
     * Adds a button to the popup over a text that the user selected. icon: markup, such as kit.textIcon() gives.
     * run(words) gets the selected words.
     */
    addSelectionAction({name,icon,run}) { undo(require('selection-actions').add({name,icon,run:guard(run)})); },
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
     * user, or with `rides: true` only next to something else. take() gives {text} when the message goes. More of a part is in message-parts.js. Returns {update()}: has()
     * changed.
     */
    addMessagePart(part) {
      const {update,remove} = messageParts.add(guardAll(part));
      undo(remove);
      return {update};
    },
    /** The message field. The user sees each change before it goes. */
    message:{
      /**
       * Adds a button to the left of the microphone, in the message field and in each kit.answerField(). icon: a name for
       * kit.textIcon. press(button, field) can open kit.menu({anchor:button}). field: {insert(text), attach(files)} of the
       * field with this button, as below. A kit.textField() has no attach(), and textTitle is the title there.
       */
      addButton({icon,title,textTitle,press}) { undo(messageTools.addButton({icon,title,textTitle,press:guard(press)})); },
      /** Puts a text at the cursor. */
      insert:messageTools.insert,
      /** Puts files of any type on the shelf, as a drop of them does. */
      attach:messageTools.attach,
      /** The files of a kit.answerField() as Markdown, for a message. */
      writeFiles:messageTools.writeFiles,
      /**
       * Ends a recording in a field before its content goes to the agent. The recording is in the files of the field then.
       * Resolves with false when it got lost: the field says why, and nothing may go.
       */
      finishRecording:messageTools.finishRecording,
      /** Whether the user records, or talks in a conversation and does not want to hear anybody now. */
      isRecording:messageTools.isRecording,
      /** Whether the user talks with the agent in a voice conversation. All that the user marks goes to the agent at once then. */
      isTalking:messageTools.isTalking
    },
    /** Shows the microphone in the message field, for an agent that hears recordings. */
    addVoiceMessages() { undo(messageTools.addVoice()); },
    /**
     * Speaks for the agent in a conversation without buttons, which the user can start only while isOn(). level(): how loud
     * the agent sounds now, from 0 to 1, or undefined while it is silent. talk(isTalking): a conversation began or ended.
     * yield(isUserSpeaking): the user speaks now or paused only shortly, so no answer may begin. overtake(): new words of the user
     * went to the agent, so answers that did not begin yet came too early. drop(): the user answered, so nobody wants to hear the rest. Returns {update(), remove()}: isOn() changed.
     */
    addSpeaker(speaker) {
      const remove = messageTools.addSpeaker(guardAll(speaker));
      undo(remove);
      return {update:messageTools.update,remove};
    },
    /**
     * Adds a view for a kind of file, in Files and in each view that shows files. matches(path) says which files it takes.
     * draw(box, {path, blob}) draws the content, and again after a change of the file. The user can select its text and
     * draw on it. parts: a selector of the elements that can also get a comment, such as the cells of a table. An element
     * names its place with data-scope, and with data-quote its content.
     * picks:false: the content sets marks of its own, as a picture does, and the user selects no elements in it. Then draw
     * also gets `review`, the comments of the file: {doc} and the parts of `review` in contents/index.js. It returns
     * {places, refresh()}: places of contents/places.js, and refresh() draws the marks again. Such a content follows the
     * changes of its file by itself, so nothing draws it again.
     */
    addFileKind({matches,draw:show,parts,picks}) {
      const fail = guard(error => {throw error});
      undo(fileKinds.addKind({matches:guard(matches),draw:async (...values) => {
        try {
          const drawn = await show(...values);
          return drawn && {...drawn,refresh:guard(drawn.refresh)};
        } catch (error) { fail(error); }
      },parts,picks}));
    },
    /**
     * Real web pages, only in the Windows app and null elsewhere. connect(element, options) shows a page over the
     * element, see web-pages/index.js. openOutside(url) opens an address in the browser of the system.
     * With the option comments:{tab} the user can comment and draw on the page. tab: from addTab(), with the element in its
     * box. This puts a bar with the buttons above the page. More of `comments`, for a tab of addTabs() with pages of any address:
     * bar and stage, the own elements for the buttons and around the page. nameOf(state): the name of the document at this
     * address. A tab of addTab() has one for the whole tab by default. visit(name) goes to it. uncover() takes away what lies
     * over the page. The extension then needs addComments({open, knows}).
     * With `comments` the option `inside` takes the place of `script`: the text of a function inside(send) that runs in each
     * document of the page. send(value) goes to onMessage(value). What it sends before the page has loaded can be lost.
     */
    webPages:webPages && {
      openOutside:webPages.openOutside,
      connect(place, options) {
        const page = options.comments ? connectWithComments(place,options) : webPages.connect(place,guardAll(options));
        undo(page.close);
        return page;
      }
    },
    /**
     * The saved passwords: ask(op, data). The answers have sites and usernames, never a password. But a script of the
     * extension in a page can read what was filled in there. Null in an app without them.
     */
    passwords,
    /** Who turns voice messages into text, see speech/source.js. forChat: only in this chat, see speech/chat-source.js. Null when the app has no service for it. */
    transcription,
    /**
     * The agents of this computer: list() returns [{id, name}], icon(id) the HTML of its icon. For modelName(agent, model)
     * and the menus pickModel() and pickLevel() see settings/agent-menus.js.
     */
    agents:{
      ...agents,
      pickModel:options => agents.pickModel(guardAll(options)),
      pickLevel:options => agents.pickLevel(guardAll(options))
    },
    /** The kinds of helpers that the user described: list() and save(profiles), see settings/profiles.js. */
    profiles,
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
    /** Calls run() after the event. "entries": somebody stored more in the session. "draft": the draft is back after a restart. "terminals": those of the agent or of the user changed. "recording": the microphone went on or off, see message.isRecording(). "conversation": a voice conversation began or ended, see message.isTalking(). "answers": the chat drew an answer again, also while the agent writes it. */
    on(event, run) {
      if (!EVENTS.includes(event)) throw new Error(`There is no event "${event}". Events: ${EVENTS.join(', ')}`);
      own.listeners.push({event,run});
    },
    chat:{
      /** The ID of the chat, as the half in the window knows it. Undefined in a page with one chat. */
      get id() {return chat.id},
      /** The folder of the project on the machine of the chat, such as ~/shop. The user can change it before the first message. */
      get folder() {return chat.folder()},
      /** The ID of the agent in the chat, for agents.icon(). The user can change it before the first message. */
      get agent() {return chat.agent()},
      /** A chat without a real agent. */
      isDemo:chat.isDemo,
      /** Returns the data that this half, the core half or the half in the agent stored in the session under this type. */
      entries:chat.entries,
      /**
       * Stores data in the history of the chat under a type. All windows get it with the event "entries", and it is
       * there again after a restart. Nothing can change or delete it, so let the last one count. It does not wake the agent.
       */
      addEntry:chat.addEntry,
      /** Gives data to the half in the agent. Resolves when it is there, and starts an agent that sleeps. */
      send:(type, data) => chat.send(name,type,data),
      /**
       * write(text, {stays, queued}) sends a message of the user in Markdown, also to an agent without a half of the extension.
       * Fails when it did not arrive. Then the chat goes to its end. stays: it keeps its place, for a user who is not ready
       * there. queued() runs when the agent works, so the message waits for it, perhaps for minutes.
       */
      write:chat.write,
      /**
       * Tells the agent something that the user did not write, and wakes it. The chat shows it as a step with the name
       * `from`, such as "Reaction". Fails when it did not arrive.
       */
      tell:chat.tell,
      /** Returns {data, mimeType} of an attached picture, as an agent takes it. */
      readPicture:chat.readPicture,
      /** Resolves with a file of the project as a Blob, or with null when it is not there. */
      readFile:chat.readFile,
      /**
       * What the agent runs in the background, and the terminals of the user. list() returns those that run first, and then
       * the ended ones: [{id, name, command, program, folder, machine, call, began, end, exit, isRunning, canStop, isOwn}]. program: what runs in it now.
       * folder: where that works, or nothing when nobody told it. machine:
       * empty for the one of the agent. call: the step that started it. The times are those of kit.clock. readOnly:
       * the agent runs it by itself, so nobody can type there. exit: absent when somebody stopped it. output(id) resolves
       * with the end of its output, and stop(id) when the agent took it.
       * kind: absent for a terminal, "call" for a tool call and "subagent" for a subagent in the background. Such work has an
       * outcome in place of exit: "completed", "failed" or "stopped".
       * isOwn: the user started it, and the agent does not hear of it. start(id) starts one more with this UUID, in the folder and
       * on the machine of the chat, and resolves when it is in the list. It is not there any more after its shell ended without a failure.
       * attach(id, screen) shows the terminal itself. screen: {cols, rows, clear(), show(output), size({cols, rows}),
       * lost(isLost), ended(reason)}. clear() runs before the screen with its history comes, also after a lost connection.
       * show(output) gets the bytes that the program prints. size(): the terminal has another size now, because another
       * window uses it. Returns {write(text, isAutomatic), resize(cols, rows), focus(isFocused), close()}. isAutomatic: an
       * answer of the screen to the program, and not the hand of the user. focus(): the screen has the focus now or lost it.
       * A program that wants to know it hears it from the core.
       */
      terminals:chat.terminals,
      /**
       * The shell commands that the agent writes or runs now, and that came letter by letter: [{id, time, command, isWhole}].
       * time: when it began. isWhole: false while the agent still writes, so the command can end anywhere. The event
       * "commands" tells of each change. An agent that gives only complete commands has none here.
       */
      commands:() => chat.commands().map(command => ({...command})),
      /** Goes to a step in the chat. Returns false when the chat has not loaded it. */
      showStep:chat.showStep,
      /** Goes to an element in the chat, such as a block: opens the work around it, puts it in the middle and lights it up. */
      showPlace:chat.showPlace,
      /**
       * Loads the next older part of the chat. Resolves with true when its blocks are there, and with false when the
       * chat has its start. Fails when the part did not come, and the chat itself tells why.
       */
      loadOlder:chat.loadOlder,
      /** The texts of the agent that the chat has loaded: [{id, text, time}] in their order. */
      answers:() => chat.answers().map(({id,text,time}) => ({id,text,time})),
      /**
       * Reads one part of the texts before those that the chat has loaded, and does not show it. before: from the last call.
       * Resolves with {answers, before}, without `before` at the start of the chat.
       */
      readOlderAnswers:async before => {
        const part = await chat.readOlderAnswers(before);
        return {answers:part.answers.map(({id,text,time}) => ({id,text,time})),before:part.before};
      },
      /** Goes to a text of the agent, also in a part that is not loaded. find(row): an element in its turn, by default the text itself. Resolves with whether the chat has it. */
      showAnswer:chat.showAnswer
    }
  };
};
