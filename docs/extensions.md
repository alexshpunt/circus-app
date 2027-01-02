# Extensions

Everything in the window can change through extensions. This page has the calls that an extension gets and the design of the first ones. The interface is not stable yet: it grows with each real extension.

## Where extensions come from

- **Built-in** extensions are installed with Circus and are on by default.
- **Packages of Pi** can have a half for Circus. Circus reads the list of packages in the settings of Pi, `~/.pi/agent/settings.json`. The `circus` key in the `package.json` of a package names the scripts for the window, as the `pi` key does for Pi.

**Settings → Extensions** has one switch for each of them. Planned: extensions of one project, with a question about trust for its folder.

An extension runs in the page of the app and has full access to it. There is no sandbox. Install only extensions that you trust.

## The interface `circus`

A real extension must need a call before we add it. [api.js](../src/extensions/api.js) describes each one.

- `addView` shows a view in a place of the chat. `on` tells when the session has new entries or the draft is back.
- `chat.entries` reads what the half in the agent stored in the session, and `chat.send` gives it data.

The form of `ask_user` needs these calls:

- `addBlock` draws a type of code block in the answers of the agent in place. Without the extension it is an ordinary code block. The block gets the text above it and the next message of the user.
- `addTab` adds a tab to the side panel and a row to the page of a new tab. Its `bar` is the same as in `addTabs`. A tab that shows several things in turn names each one with `shows({id, name})`. Then a comment stays with its thing, and the agent reads the name. With `takeOut` the user drags a part of the tab to a place of the side panel, and it opens in a tab of its own. The tab opens again after a restart of Circus, with the same `open()`.
- `contents` of `addTab` and `addTabs` tells [the search of the side panel](./search.md#the-side-panel) what to find, also while no tab is open. Without it the search reads the text of the open tab. A view that draws only a part of its lines gives all of them with `kit.searchable`.
- `draft` keeps what the user has not sent, next to the draft of the message. Its text moves to the message field when the extension goes off.
- `chat.write` sends a message of the user, so an extension also works with an agent that has no half of it. It fails if the message did not arrive.
- `kit` has the elements of Circus: icons, [the marks of the agents](../src/agents/marks/README.md) with `kit.agentIcon(id)`, the answer field, the content split and Markdown. An extension uses them and draws no own versions. `kit.answer(text, place)` draws a text of the agent with its pictures, files and pages, and `kit.file(path)` one file. Plain Markdown stays with `kit.markdown`.

`kit.chevron()` is the sign of a button that opens a menu, `kit.cross` the cross of an icon button, `kit.fieldRow()` a row above the message field that opens, see [field-row.js](../src/field-row.js), and `kit.numberField({label, min, max, unit, change})` a field for a number. When a setting changes what the user sees, `kit.examples({label, place: 'chat', options: [{value, name, html}], choose})` shows all its values next to each other and returns `{box, show(value)}`, see [examples.js](../src/settings/examples.js). `kit.choose({anchor, label, groups, current, pick})` opens the menu for a choice from many, the one of the models. [choice-menu.js](../src/choice-menu.js) lists its options, such as a search, facts and a sample to hear. `kit.tabs` draws a row of tabs in a view, see [look.js](../src/tabs/look.js).

The browser needs these calls:

- `webPages` shows a real web page over an element. The extension gives the script that runs inside the page and gets its messages, its state and its picture. The core keeps the page over its place, under open menus and at the right zoom. With `comments:{tab}` the user can comment on the page, as in the Browser. It is `null` outside the Windows app. `webPages.openOutside` opens an address in the browser of the system.
- `openLinks` opens the web links of the chat in the extension.
- `links` opens a web address that is no link of the page, such as one in a terminal, and its menu of the right button. `links.files` finds the files that such a text names and does the same with them.
- `onKey` gets the keys that nothing in the chat took.
- `addTabs` adds a kind of tabs with one row in the page of a new tab. `addTab` is one tab of this kind. The tabs come back after a restart if the kind has `reopen(state, label)`. Then `state()` of a tab gives the plain data for it, such as an address. A kind without `open()` has no row, for tabs that only the extension opens, and `remove()` takes such a tab away for good. A tab with a row of its own, such as names or buttons, gives it as `bar` to `create()`. The buttons of the comments then stand at its end, and the tab has no second bar.
- `addComments` gives a view the comments, drawings and selected passages that all views of Circus have. They go with the message.
- `addSettings` adds a page to Settings, and `addStyles` adds CSS. Before a form takes the place of the list, call `const finish = kit.settingsStep(box, name, leave)` with the box of the section, the name of the form and the function of **Cancel**. The header shows the way back. Call `finish()` after the list comes back, also after **Save**.
- `addChatSettings({title, box, paint})` adds a part to the card **Settings of this chat**, under the three dots. `paint()` runs each time before the card opens. Call `place()` of the result when the height of the box changes.
- `passwords` gives the sites and usernames of the saved passwords and fills one into a page. Its answers never have a password. But an extension can put a script into its page, and that script can read a filled field. So this call is no protection against an extension that the user does not trust.
- `database` is a SQLite database of the extension, one file for all chats. The core does not know what is in it. An extension cannot reach the database of another one or another file. It is `null` outside the Windows app.
- `kit` also has the menu, the short message, the row of a new tab and the time. `kit.soundControls()` is the time line with the buttons of a sound, see [sound-controls.js](../src/sound-controls.js).
- `isSample` and `chat.isDemo` tell that the window shows samples and that no agent is there.

For files and comments there are these calls:

- `addFileKind` adds a view for a kind of file. It works in Files and in each view that shows files. The extension draws the content, and Circus adds the comments and the pen.
- `addComments().addFiles` shows files of the chat with comments in a view of the extension.
- `addComments().createTarget` is a place that collects comments, such as an answer. As `into` it takes all comments of a view. If its list from `createShelf` stands in a field of `kit.answerField`, the user chooses the place with this field, and `choice(isChosen)` tells about it. Without both the comments go into the message.
- A tab and a view get the comments from Circus. Only a part with comments of the extension itself, from `addComments`, keeps its own. The extension can draw its content again at any time: each comment looks for its words, and stays in the list without them. The words in a block of `addBlock` take comments as the other words of the answer.

The questions of all chats in one Inbox added these on 2026-12-27:

- `circus.window` in `package.json` names a second script. It runs once in each window, next to the sidebar, and gets [its own `circus`](../src/extensions/window.js). It can add a button with a number next to the name Circus, find the messages with a code block in all chats of the sidebar, keep plain data on this computer, and send a message to a chat that is not open. A package gives its path, and the script exports a function, as the ones in `extensions` do.
- An `icon` is a name from [the icons of Circus](../src/action-icons.js), or an `<svg>` with the class `color-icon` from the package.
- `fromWindow` gives the chat the value that this script made with `toChats`. So all chats of a window share one state. An error in the window script turns the extension off in all chats.
- `addList` of the window half puts a list into the sidebar in place of the chats, and the rest of the window stays. A row and a group can have buttons. The Inbox is such a list.
- `addBlock` also gets the words after the name of the block, such as `background`, and `chat.id` is the ID of the chat in the window.
- `addFiles` takes files of another chat with `place`, and texts that are no files, such as a message of the agent. Such a text looks exactly as in the chat, because the same module draws both. `openFile` shows a file that the text names somewhere else. An extension can put its own buttons in the bar of the view.
- `createShelf` shows the comments of a `createTarget` above a field, as they stand above the message field.

The comments became an extension on 2026-12-28. They need these calls:

- `addAnnotator` puts comments over all contents of Circus. [The core gives it](../src/contents/annotators.js) the message, the chat and the search for selected text. Only one extension can do this.
- `addMessagePart` lets a message take more than the text of the user. The message field does not know what the part is. A part with `rides` goes only with a message that has something else, so it never makes a message alone.
- `addComments().addContent` registers a content that takes comments, with its places, its own way to point and its own tools. See [Files and comments](#files-and-comments).

The terminals of the agent added these on 2026-12-27:

- `chat.terminals` lists what the agent runs in the background, reads the output of a terminal, shows the terminal itself with `attach` and stops it. A tool call or a subagent in the background is in the list too, and its `kind` tells it apart. The event `terminals` tells about a change.
- `chat.showStep` goes to the step of the chat that started something.

Workflow added these on 2026-12-28:

- `agents` lists the agents of this computer and opens the menus with their models and reasoning levels. They are the menus of the composer.
- `profiles` reads and saves the kinds of helpers that the user described. The agent host keeps them.
- `addSettings` takes `fromHost` for a page that shows settings of the agent host. The page opens only when the host answers, and it is painted again after a change from another window.
- `kit.chevron` is the arrow of a button that opens a menu.

A graph of the tasks of a project, an extension in a package of its own, added this on 2026-12-28:

- `chat.folder` is the folder of the project, so an extension can show what belongs to it. A page of a local server is in the tab through `webPages`, because the page of the app has no network, except for [the address of KLIPY](#emoji-and-gifs).

The questions added these on 2026-12-28. The way from the Inbox ended at the last place of the chat, and the user had to look for the question:

- `chat.showPlace` goes to an element of the chat, as `chat.showStep` does to a step: in the middle, with a short light.
- `chat.loadOlder` loads the next older part of a long chat. An old question is found there.
- `chats.open` of the half in the window resolves when the history of the chat is there.

The way from one answer to the next question added these on 2026-12-30:

- `write` takes `stays`, so the chat keeps its place, and `queued`, which runs when the message waits for an agent that works.
- The list of `addList` has `ids`, `chosen` and `mark`, so an extension can lead the user to the next row.

The questions that an agent dismisses added this on 2026-12-30:

- `findBlocks` of the half in the window takes a `type`, and then each chat also has the data of this type that the extension stored in its history.

The emoji, the GIFs and the voice messages added these on 2026-12-28:

- `message.addButton` puts a button to the left of the microphone, in the message field and in each `kit.answerField`. Its `press` gets the field with the button. A field that holds only text has no `attach`, and there the button can have another title, `textTitle`. `message.insert` puts a text at the cursor of the message field, and `message.attach` attaches files, as a drop does. The user sees each change before it goes.
- `message.finishRecording` ends a recording before the content of a `kit.answerField` goes, and `message.writeFiles` gives its files as Markdown.
- `kit.textField(textarea)` gives a field that holds only text the microphone and these buttons, in its place on the page. Call `finish()` of the result before you save: it ends a dictation and resolves with false when the words got lost.
- `addVoiceMessages` shows the microphone, for an agent that hears recordings or gets their text. Circus itself records, because the recording goes the way of each other message. So the extension is only the switch and the page of the settings.
- `transcription` tells who turns recordings into text, and changes it: see [the source](../src/speech/source.js). In the app this is `circus voice` of Circus Core, and an agent can also edit `~/.circus/voice.json`.

The reactions added these on 2026-12-28:

- `chat.addEntry` stores data in the history of the chat, and `chat.entries` reads it. The agent host keeps it, so it works for each agent, and all windows get it. An entry never changes: the last one counts. Its third argument `{context, note}` goes to Circus Core: `context` is a text that the agent gets again after a compaction, and `note` goes with its next message without a turn.
- `chat.tell` tells the agent something that the user did not write, and wakes it. It stands in the chat as a step, as a message of another agent does.
- `addMessageFooter` puts something next to the buttons below each message.

The tab Resources and the comments on a question in the chat added these on 2026-12-29:

- `chat.answers` has the texts of the agent that the chat has loaded, and the event `answers` tells that one changed. `chat.readOlderAnswers` reads the earlier ones part by part. The chat does not show them, so it does not grow under the user.
- `addArtifacts` fills the group **Artifacts** of Files with the pictures and files of the answers. Resources gives the list, so both show the same. If the extension is off, the group is gone.
- `chat.showAnswer` goes to a text of the agent, or to an element in it, also in a part that is not loaded.
- `kit.named(text)` lists the pictures, files, quotes and links in a text of the agent. It reads the same HTML that the chat draws, so both find the same things. It works without a page.
- `addComments().reveal` goes to a comment.
- `chat.readFile` gives a file of the project, `kit.zip` makes an archive, and `kit.save` and `kit.copy` give the result to the user.
- `command` runs a command that the extension added to `circus`.
- `circus.shared` in `package.json` names the scripts of the extension that both halves use, so the window and `circus` cannot differ. They cannot use the page.
- `circus.cjs` gives the half for `circus` the parts of `kit` that need no page: `named` and `zip`. The page builds this file and brings it to the core when a file of the extension imports it. See [core-kit.js](../src/extensions/core-kit.js).
- `circus.core` in `package.json` of a built-in extension names its half for `circus`. The files in TypeScript and Markdown belong to it, and the page brings them to the agent host together with the instructions. Two apps of different versions can be open at the same time. So the page also names its own version, the number of commits up to its last change, and the host keeps the extensions of the newest page that is connected. After a restart of the host, [the watcher](../src/real/host.mjs) brings them again.

The settings by agents added this on 2026-12-31:

- `settings` of the half in the window has the settings that an agent can change for the user, [as a list](../src/settings/catalogue.js) with their values. `add` puts some of the extension there, such as the font of the terminals.

The spoken messages added these on 2026-12-28:

- `addToAnswers` draws the entries of one type in the answers, each at the time when it came. The extension draws into its place, and a redraw of the chat does not touch it. So a sound in it plays on.
- `message.isRecording` and the event `recording` tell when the user records a voice message.
- `addSpeaker` gives the conversation without buttons a voice: whether somebody can speak, how loud it is now, and how to stop it.
- The function in `fromWindow` can return another one that takes its work back.
- `chat.commands` and the event `commands` give the shell commands that the agent writes at this moment, for an agent that tells them letter by letter.
- The half in the window hears of new entries in all chats with `chats.onEntry`, stores some with `chats.addEntry`, and knows with `chats.isShown` whether the user sees a chat.
- `chats.mark` shows a word on the card of a chat with a button that stops the work, and `chats.addMenuRow` adds a row to the menu of each chat.
- `instruct` changes what the agents of new sessions read about the extension. So they do not hear of a function that is off.

The marks of a conversation added this on 2026-12-29:

- `message.isTalking` and the event `conversation` tell when a voice conversation begins and ends. All comments and drawings on the content of an extension go to the agent at once during it, and the extension does nothing for this. The event is for an extension that wants to look or work in another way meanwhile, such as with larger places to point at.

[Creative Studio](#creative-studio) added these on 2026-12-29:

- `openServer` of the window script starts a program of the extension on this computer. `circus.servers` in `package.json` has a path for each name, such as `{"viewer": "./server/viewer.mjs"}`. In a built-in extension the programs are in the folder `server/`, and [watcher-files.txt](../windows/watcher-files.txt) lists them, because the installed app runs them and not the page. The program listens on a free port of `127.0.0.1` and writes its address as the first line, such as `http://localhost:4000`. The script gets the address when the page can reach it, so the program gets a first request for `/` that only looks for an answer. A frame in the page can show this address. The Windows app refuses all other addresses. The program gets the words of the call after its name, such as a folder, and each list of words has a program of its own. [The watcher](../src/real/servers.mjs) starts the program for the first window that needs it, and ends it after the last one, with all programs that it started. When Circus ends without a word, the input of the program ends.
- `circus.packages` in `package.json` of a built-in extension names archives that are too large for the page, such as `{"studio": {"url": "https://…/studio-1.0.0.tar.gz", "sha256": "…"}}`. The agent host of each machine downloads them, because its agents need them too, and refuses another checksum. `{studio}` in the instructions becomes the folder, and the agents get the lines only when the folder is there. A new address or checksum in the next version of Circus is an update. The programs of the extension start when the archives are there, and get the folders as JSON in `CIRCUS_PACKAGES`. An agent host that is too old for packages does not get the extension.
- `addPage` adds a page that takes the place of the chats, with its rows in the sidebar. `openPage` of the window half opens it. With `besidePanel` it takes only the place of the chat, and the side panel stays. A row and a group can have buttons. [The same module](../src/window-pages/index.js) shows Settings.
- A row of a page with `rows` is a folder. With `keepChat(true)` the page has only these rows: the chat and its side panel stay in place. `stretchPanel` gives the side panel the room that the chat can spare. Such a page belongs to its chat: it goes with the chat, and comes back when the window shows the chat again. A new chat has its greeting there too. Only Back or `close()` ends it, and Esc in the search field leads to the message. After a restart of Circus nothing is open, so the extension stores in `circus.storage` which chats work in this way.
- `kit.panes` shows views with tabs that the user can move and split, as [the chats of the window](../src/workspace/panes.js). `landing` of `addPage` takes a row of the sidebar by a drag, and `landing` of `addTabs` is the side panel as such a place.
- `addMenuRows` adds buttons to the top of the card **Settings of this chat**, and `addFileMenuRow` adds one to the menu of a file. `chats.projects` and `chats.startIn` of the window script know the projects of the sidebar.
- `chats.open` of the window script also opens a new chat, and `chats.describe` gives the name, the icon and the folder of a chat. `chats.write` sends a message to a chat that is not open.
- `createTarget` keeps comments that wait for a chat. `sent(marks)` takes only these from the list, and `wait(marks)` puts them back when the message did not arrive.
- `addFileKind` with `picks: false` is for a view that sets marks of its own, as a picture does. Its marks are comments of the file, so the list and the count of Files have them. Circus adds no button to select an element.
- `addFileFilter` adds a button next to the search of Files that shows only some files. It also gives these files a name, a kind and an icon in the tree and in the breadcrumbs.
- `picture` of `addComments` gives the agent a picture of the commented place. `kit.markedPicture` draws the numbers on it.

Each call that adds something also notes how to take it back. So an extension goes off in all open chats at once, and no extension has to clean up. An error in a function of an extension turns it off in this chat and shows its name. The chat, the message and the other extensions go on.

## Built-in extensions

The first one is [the browser](../src/built-in/browser/index.js). Settings → Extensions has a switch for it, on by default.

- **Built-in means installed with Circus, nothing more.** The extension has its own folder in `src/built-in` and a `package.json` with the same `circus` key as a package of Pi. [index.json](../src/built-in/index.json) lists the folders, in the order of their buttons in the sidebar and of their rows in the settings. It can move to its own package later.
- **It gets only `circus`.** [bundle.mjs](../src/extensions/bundle.mjs) joins its files into one text with a `require` that knows only these files. [A check](../checks/built-in.test.mjs) refuses an import in either direction.
- **It starts with the chat**, before the agent host answers and without one. The choice of the user is in the settings of the host, and the window keeps [a copy](../src/extensions/switches.js) for the time without it.
- **The core can show a web page, and the extension is the whole browser:** tabs, address bar, links, comments on pages and the page of saved passwords. The C# part stays in the core as a service for all extensions. The alternative was an extension with its own DLL. It needs a system to load and update DLLs, and a fault in one can stop the window with all chats.
- **Off deletes nothing.** The logins on the sites and the passwords stay. Comments that are not sent stay in the message and go with it. When the browser is on again, they are back on their page.

### The browsing history

The browser suggests visited pages in its address field and has a list of the visits.

- **It keeps its own history.** WebView2 can clear its history but gives no way to read it. All chats and projects share one, in the database of the extension.
- **The name is Browsing history.** History in Circus is the list of the steps of the agent.
- **A visit is a page that loaded.** Visits go after 90 days, as in Chrome. The file is not encrypted, as in Chrome and Edge.
- **No secret of a one-time link is kept.** [secrets.js](../src/built-in/browser/secrets.js) cuts the value and keeps the rest of the address. It knows such links by the names of parameters, by the parts of a path such as `/reset/` and by the look of the value. So it can miss an unusual one. An anchor goes too, except an address after `#/`. A page without a title gets its address as the title, so such a title is not kept.
- **The field completes a site after three visits.** The first row of the list is always what Enter does.
- **Agents get nothing of it**, no tool and no text. Access for them needs a decision of its own. A program of the user can read the file.

The alternative to SQLite was IndexedDB in the page. A search in 100,000 visits there needs all of them in the memory of each chat.

### The bookmarks

A star in the address field and `Ctrl+D` save the open page. `Ctrl+Shift+O` opens the list. An empty tab shows the bookmarks, and the address field suggests them.

- **They are in the database of the extension, in a table of their own.** All chats and projects share them. **Clear all** of the history and its limit of 90 days do not touch them.
- **A bookmark keeps the exact address, also its anchor and parameters.** The history cuts secrets, but a cut address may not open, and here the user saves it on purpose.
- **A bookmark stands above visited pages in the suggestions**, at most four of them, so that visited pages keep some room. `Shift+Delete` there removes only the visits. The star and the list remove the bookmark.
- **The keys are those of Chrome.** So a site does not get `Ctrl+D` and `Ctrl+Shift+O`.
- **Agents get nothing of them**, as with the history.
- **Left out:** folders, new names, a bar of bookmarks, import from another browser, and sync.

### Emoji and GIFs

The button to the left of the microphone opens one popup with two tabs and a search.

- **The names are in English and Russian.** [emoji-data.mjs](../src/built-in/emoji-data.mjs) makes them from a package. The flags of countries are not in the list, because Windows shows them as two letters.
- **The message field and the reactions have one popup.** The groups, the favorites and the last used emoji are the same in both, and in all chats. A right-click keeps an emoji in the favorites or takes it out. They stand first and in the order in which they came, because a fixed place is faster to hit than the changing order of the last used ones.
- **Only the emoji in sight are drawn**, see [emoji-rows.js](../src/built-in/emoji/emoji-rows.js). On 2026-12-29 the first popup of a window took 570 ms with all 1,600 of them and 90 ms with those in sight. Each later one took 35 ms and then 12 ms.
- **The GIFs come from KLIPY.** Google closed the API of Tenor in 2026, and GIPHY takes money for a product. KLIPY is free. It wants "Search KLIPY" in the field of the search. The search goes through `circus gifs`. The Windows app answers each request of the page to the web with 403. [WebServices.cs](../windows/WebServices.cs) lists the one address that passes, for the GIFs themselves, and [the check](../checks/emoji.cjs) has the same limit.
- **Each user has a key of their own.** The tab asks for it, and **Settings → GIFs** changes or removes it. Both use [one form](../src/built-in/emoji/key-form.js), which tries a key at KLIPY before it saves it. The key is in Circus Core and not in the window, so the agents of this computer use it too. A key in this public repository would be open to all, and all users would share its limit.
- **A GIF is a file of the message**, not a link. The agent gets the file, see [Any file goes to the agent](./architecture.md#any-file-goes-to-the-agent). GIFs of at most 2 MB are taken, because larger ones only take longer to send.
- **A reaction is a small answer.** The user puts an emoji under an answer with the button next to Copy, and the agent puts one on a message of the user with `circus emoji react`. Each side has one emoji on a message. A press on it takes it back. It is a tinted plate with the mark of who put it, as in Telegram, because an emoji alone in the row of buttons looks like one more button. The emoji is [measured](../src/built-in/emoji/centered-sign.js), because the font does not put it in the middle.
- **A reaction of the user wakes the agent.** It gets the emoji with the start of its answer, because 👍 is often the yes to a question. The notice goes three seconds after the press, so a wrong press costs nothing. To take a reaction back later is silent.
- **The chat shows this notice as a step**, because the user did not write it.
- **The agent searches and downloads GIFs** with `circus gifs`. The file is in `~/.circus/gifs` and stays there, because the answer shows it from its path. `circus gifs save` prints an `<img>` with `frame="none"`, so the GIF stands in the answer [without a frame](./design-chat.md#files-and-pages-in-an-answer).
- **The prototype has samples** and no network.

### Web search

**Settings → Web search** chooses the service that searches the web for the agents, and takes the keys. The agents search with `circus websearch`.

- **The core does the work.** The page runs `circus search-services`, a [built-in extension of Circus Core](https://github.com/alexshpunt/circus-core/blob/develop/crates/agent-host/src/extensions/commands/built-in/websearch/core.ts). So the list of the services is there, and an agent without the window has the same choice.
- **One service searches, and the others wait.** The second key does not change the choice. A service without pictures leaves them to another one with a key, and the page tells it.
- **The core tries a key before it saves it.** The form empties its field and the page never gets the key back.
- **The page shows what is left**, as those of the voice do. Not each service tells it. Then the row has only the link to its website.
- **The prototype has samples** and no network.

### The work of a chat

An agent tells with [`circus work`](../src/built-in/work/core.ts) what its chat is for: a name, a goal or a task. The same command tells that it finished or waits. Before, the name, the goal and the task had commands of their own that said the same, and three commands said "done".

- **The user confirms nothing**, and the window shows only the name of the chat. An earlier goal had a card with **Confirm**, and the user had to manage it.
- **Each part is optional.** A question needs only a name. A task gives the name and the goal, so nobody writes them twice.
- **Circus does not judge the work.** It only knows what the agent said. The green light means that the agent says it finished.
- **Silence brings one reminder** for each message of the user, also if the agent told nothing at all. So a forgotten command costs a turn and not the work. Without this limit a goal could keep an agent busy by itself.
- **Circus finds a wait by itself** where it can: a question to the user, a helper at work, and a program that started since the last stop. A program that ran at an earlier stop can be a server, so it does not count.
- **A voice conversation gets no reminder.** The agent ends its turn there without a word while the user still speaks, and a reminder would part the sentence. Only the window knows of the conversation, so [its half](../src/built-in/work/index.js) stores the begin and the end in the history. If the window closes during a conversation, the end is missing, and the chat gets no reminder until the next conversation ends.
- **A chat with only a name gets no reminder.** If the user asks for work there later and the agent sets no goal, nobody notices. A reminder after each answer of a talk would be worse.
- **The earlier commands are gone**: `circus agents rename`, `circus agents done`, `circus tasks take` and `circus tasks done`. Two ways to do the same only confused the agents. An agent that still knows an old command gets an error that names the new one.
- **`circus work --task` shows the whole task**, because the agent takes it to begin with it. The text comes from `circus tasks show`, so the two cannot differ.

### Spoken messages

An agent says a short message aloud with `circus voice say`, only during a [voice conversation](./design-voice.md#a-conversation-without-buttons). **Settings → Spoken messages** has the switch and the voice.

- **Nobody speaks before the user turns it on**, and until then no text leaves the computer and no agent hears of the command. The first model or service that the user sets up on the page turns it on.
- **Outside of a conversation nobody speaks.** The user reads the chat then, so a voice only disturbs. The command answers that there is no conversation, the text does not go into the chat, and no sound is made.
- **The instructions of the agent stay the same** in and outside of a conversation, because other instructions would lose the cache of the whole history. [They](../src/built-in/voice/window.js) tell the agent not to run the command outside of a conversation, and [a message](../src/speech/talk-rules.js) tells it when one begins and ends.
- **The computer of the user makes the sound and plays it**, also for an agent on another machine. The command only stores the text in the history of the chat, and the window finds it there. So a key never goes to another machine.
- **The command answers within seconds** with what became of the message: spoken, waits, silent with the reason, or failed. The window stores this next to the message. The command does not wait for the end of the sound, so the agent works on.
- **The voice begins before the end of the command.** Pi tells each letter of a command while the model writes it, and the page [finds the words](../src/built-in/voice/written-speech.js) after `circus voice say` there. Each complete sentence gets a sound at once, and the first one speaks while the agent still writes the next. When the message itself comes, the window knows its words and does not repeat them. In a trial a long answer began 6 seconds sooner only because of this. Claude Code and Codex give only complete commands, so there the sentences come one by one after that.
- **Words after other work wait for it.** In `npm test && circus voice say "The tests passed."` the sound is made ahead, but it speaks only when the message comes. Otherwise the agent would tell of a result that is not there yet. After `cd` or another spoken message nothing waits.
- **Nobody pays twice.** The computer joins the sounds of the sentences to the sound of the message. Between two sentences its player in the chat takes over. The pieces of an answer that the user read aloud stay, because a longer version of the answer begins with the same ones.
- **One message at a time**, in all windows of the computer.
- **In a conversation the agent answers each message aloud.** See [the design](./design-voice.md#a-conversation-without-buttons).
- **The text of a spoken message stays in the chat.** Its player is there at once, also when nobody heard it, and the sound comes as soon as the user sees the message. A button in place of the player looked like a message that was not there yet. The computer keeps the last 1000 sounds in `~/.circus/speech`, so the user pays once, and nothing for a chat that nobody opens. Only a message from the time when speech was off, or one without a sound, has the button **Listen**: its text must not go to a service without a press.
- **Two models speak without a service.** Supertonic 3 runs with ONNX Runtime in Node.js. It speaks 31 languages, also Russian with English words. Silero 5.5 puts the Russian stress better, but it needs PyTorch with its own Python, 1.2 GB on the disk, and its license excludes commercial use. It leaves out digits and Latin letters, so the chat shows the words that it said.
- **A model of this computer is one folder** in `~/.local/share/circus/voice`, with the program that runs it, so **Remove** leaves nothing behind. Each version is fixed, and a file with another checksum is refused. Each sound has a process of its own: it takes 3 to 4 seconds for 8 seconds of speech, and the memory is free after it.
- **OpenAI speaks with a realtime model**, because its models for speech stop on 2027-01-06. Such a model can use other words than the text. The chat shows them then.
- **Both pages of the voice show the money that is left**, because a user otherwise learns of an empty account from a voice that fails. `circus voice credit` [asks the services](../src/built-in/voice/core-credit.ts) when the page opens and after a new key. OpenRouter tells the credit of the account only to the key of an owner or an administrator. For another key the row shows what is left of its limit, or what it spent this month. OpenAI has no API for the balance, so there is only the link. Its key for administrators would show the spending, but it opens the whole organization. A model of this computer and an own server show nothing.

### The voice of one chat

The card under the three dots of a chat has **Voice** and **Transcribed by**. See [the design](./design-chat.md#settings-of-one-chat) for the rules of the card.

- **The choice is for exactly this chat.** Its helpers use the general settings, because a helper has another task and no own place in the talk.
- **A sound that the computer has stays**, also after a change of the voice. A second one would cost money again.
- **The speed stays one choice for all chats**, because it is a habit of the listener.
- **Without speech in the settings no chat can have a voice.** The agents do not hear of `circus voice say` then. The button opens the settings.
- **A recording goes only to the transcriber of its chat.** The page sends the choice with each recording, as `circus voice transcribe --source … --model …`. A watcher that is too old for this refuses the recording and does not give it to the general service.
- The window [keeps the voice](../src/built-in/voice/speaker.js) and [the transcriber](../src/speech/chat-source.js) under the ID of the chat, so they stay after a restart.

### Settings by agents

An agent changes a setting when the user asks for it, with [`circus settings`](../src/built-in/settings/core.ts).

- **The window does the work**, because most settings are in its storage. The command writes a request into the history of the chat, and [one window](../src/built-in/settings/window.js) changes the setting and answers there. Without a window nothing changes, and the command says so.
- **[One list](../src/settings/catalogue.js) names all of them**, with the same functions that the pages use. A new setting is not there by itself.
- **Not in the list:** the private projects, what agents and clowns can read, the options of the agents, and all keys, passwords and logins. An agent that reads a bad text must not open them.
- **The chat shows each change with Undo.** The row stays after a restart. The switch of the extension takes the command away from all agents.

### Creative Studio

Agents make animations, 3D models, pictures and sounds as scripts, and **Files** shows each script as the work that it makes. The user comments on a place of a work, and the agent gets the place with a picture.

- **[The studio](https://github.com/alexshpunt/creative-studio) is a product of its own and does not know Circus.** It has the engines, the viewers, the tools and a skill for each kind of work. A viewer also opens in a browser without Circus. The extension has the rest: the works in Files, the comments, the look and the lines for the agents.
- **Studio owns the layer tree, timeline and view controls.** All five viewers use the same controls without importing Circus. Motion bars and keyframes come from the script or the engine, not from comparisons of frames. A click selects a layer unless the user turns on **Comment**. The viewer maps the point back to the work at the current time and zoom.
- **The works have no page of their own.** The user makes and discusses them in a chat, so they stand in the files of this chat. In the tree each one has a readable name, its kind and an icon. The button **Assets** next to the search shows only the works. **Work in Creative Studio** in the menu of a chat opens Files with this filter and opens no work by itself.
- **Circus takes a fixed version of the studio**, as a package in [package.json](../src/built-in/creative-studio/package.json). For a new version change the address and the checksum there, and run [the check](../checks/by-hand/studio.cjs) with `node checks/by-hand/studio.cjs`.
- **Run this check by hand also after a change of the extension.** CI does not run it: it downloads the studio and draws for minutes without a graphics card.
- **[Its skill](../src/built-in/creative-studio/skill/SKILL.md) points to a guide for each kind of work and one for missing tools.** The guides have 90 KB, which is too much for each agent. A skill alone is not enough: see [What the agent has to know](#what-the-agent-has-to-know).
- **For a missing tool the agent follows `extend-creative-studio` as part of the work.** It extends an engine first. A new kind of work needs a viewer, a skill and registration here. For example, `animate-2d` uses `motion` for SVG animations. They share the player with character animations and keep the path below `animations/` so that two scripts with the same name can open separately.
- **A viewer gets the look of Circus from [a program in between](../src/built-in/creative-studio/server/viewer.mjs)**, which also adds the comments. The chat sends the theme to the viewer when it opens and when the theme changes. The viewer keeps the work open so that the playhead and the selection stay in place. After a change of the buttons, menus or colors of Circus run `node tools/studio-look.mjs`. A test fails when you forget it.
- **Circus finds the works in the folder of each project in the sidebar and of each chat, at any depth.** It passes over `node_modules`, hidden folders, the build output of Cargo and other file systems. The search of 40,000 folders takes one to two seconds, so it runs again after a rest of 19 times its length, and at least 10 seconds. The works that it knows are read each second.
- **Files can restore a script before the list of works arrives.** When the list identifies the open script, Files checks it again even if it has not changed. In a split panel, each visible pane needs updates, not only the one with focus.
- **A project in a subfolder can have no chat of its own.** Then its works stand in the files of each chat in a folder above it.
- **The viewers and [the list of works](../src/built-in/creative-studio/server/assets.mjs) run on the computer with the window.** Works on another machine are plain scripts in Files.

## Extensions of the core

An extension can also have a half that works without a window, for all agents. **It can add commands to `circus`**, and a new command needs no new build of Circus Core. [The guide in Circus Core](https://github.com/alexshpunt/circus-core/blob/develop/docs/extensions.md) tells how to write one. The page **Core extensions** of [the map](./architecture/map/core-extensions.drawio) shows how it works and what is still open.

- **The language is TypeScript.** Node runs it without a build, and the half for the window is JavaScript already.
- **One Node runs all extensions of a machine.** In a measurement 10 small extensions took 31 MB in one Node, 248 MB with a thread for each one and 257 MB with a process for each one.
- **After each change a new Node starts**, because Node cannot unload code. New commands go to it, and the old one finishes its commands and ends. What an extension has only in memory is lost.
- **Extensions are not isolated from each other.** One that crashes or hangs stops all of them. The agent host sees it, starts Node again without this extension and names it in the error. It stays off until one of its files changes. If the error names no extension, the host takes the one whose command started last, and this guess can be wrong. Terminals, chats and the delivery of messages are in Rust and go on.
- **`circus agents start` and `circus agents profiles` are an extension too.** It is built into `circus`, and an extension of the user with the name `helpers` replaces it. The window only edits the profiles.
- **An extension that has only this half has no switch in the window yet.** One with both halves goes off with its switch.

**Decided on 2026-12-28, not built yet:** an extension can act on events. It can also ask for a process of its own, for heavy work, for constant work in the background, or for another language such as Rust. The protocol is JSON over the input and output, so the core does not know the language.

## What the agent has to know

`circus.instructions` in `package.json` is a list of lines that Circus adds to the instructions of each agent while the extension is on. An extension that draws a block needs it, because no agent writes a block that it does not know. In a check with Pi, Codex and Claude Code, a skill alone was not enough: the agents did not open it, or did not know that they run in Circus.

There are three places, so that an agent reads only what it needs:

- **The instructions say when to use the extension and name its skill.** They are in each chat, so they are short: one or two sentences, the rules that an agent must know before it reads anything, and an example of each block that an agent writes.
- **The skill has all the rest.** `circus --skill <name>` prints `skill/SKILL.md` of the extension, and `circus --skill <name> <page>` prints `skill/<page>.md` with details that few agents need. Each built-in extension has a skill, also one without instructions. [How to write a skill](https://github.com/alexshpunt/circus-core/blob/develop/docs/extensions.md#tell-the-agents-about-it) is the same for all extensions: its names in braces, such as `{circus}`, stand for the real folders, and its part `## Files` is also in `circus --skill places`. A new file must be in `files` of `package.json`.
- **The user guide, `circus guide`, tells how the user works with the window.**

[A check](../checks/built-in.test.mjs) refuses an extension without a skill, and a text for the agents that names a command, a setting, a skill or a page that does not exist, or a path in the home of one user. **Decided on 2027-01-02.**

Who has which text:

- **What an answer can show is in the instructions, with an example of each.** The built-in extension [Guide for agents](../src/built-in/guide/package.json) has the lines about files, pictures and HTML, which Circus itself draws. It has no script. An extension that draws a block of its own keeps the lines about it, so they go away with its switch. [A check](../checks/built-in.test.mjs) refuses a block without an example.
- **How to work with Circus Core is in its own skills.** `circus --skill` prints an overview with a line for each skill. The guide says only that `circus` is there, how to start and close a helper, that an agent can add a command to it, and to read the skills. **Decided on 2026-12-28:** the guide names own commands too, because an agent can miss the skills when the user does not say `circus`. They come with the program, so they always fit the version.

Without the guide the chat still draws everything, but agents do not know it.

Pi follows the switch from its next turn. Codex and Claude Code learn about a change when their process starts again, and an old conversation of Claude Code after its next compaction. Until then they can still write a block, and without the extension it is an ordinary code block. OpenCode reads them when its process starts.

The lines of an extension with a half in the window can also come from there, with `instruct`. The spoken messages do so, because they have a switch of their own.

The watcher and the host look for the extensions again with each new page. So an extension that the user installed or updated works in the next page, without a restart of the host or of an agent.

## Voice messages for Pi

Pi has no audio in its messages, but an extension of Pi can add it to the request of the model. Such an extension emits `circus:voice`, and Circus shows the microphone in the message field. No other part of Circus knows which model hears.

```js
export default function (pi) {
  const tell = model => pi.events.emit('circus:voice', {message: hears(model)});
  pi.on('session_start', (event, ctx) => tell(ctx.model));
  pi.on('model_select', event => tell(event.model));
  pi.on('before_provider_request', event => addRecordings(event.payload));
}
```

- The agent host keeps the recording as a WAV file on the machine of the agent, with one channel of 16-bit samples at 16 kHz. The message in Pi has the line `<voice-message path="/…/recording.wav"/>` in its place. A model that does not hear gets the transcript there, if there is one.
- `addRecordings` finds these lines in the messages of the user, reads the files and adds the sound in the form of the provider. Do it for all messages of the request, not only for the last one: the model gets the whole conversation each time.
- The line stays in the session as text. So the queue, a retry and a reopened chat work without more code, and a model that does not hear sees the path.

An agent that speaks ACP needs no extension: it tells `audio` in its prompt capabilities.

## Terminals

The built-in extension [Terminals](../src/built-in/terminals/index.js) shows what the agent runs in the background: a server, a build, a test run. The page **Terminals** of [the map](./architecture/map/terminals.drawio) shows this part. The user can also start terminals of their own. Each terminal has a tab of its own in the side panel.

- **The list has terminals, not processes.** Most processes under an agent are its own plumbing, and the user cannot do anything with them.
- **Only the background counts.** A row above the message field stands there while such a terminal runs. With each short command it would come and go all the time. A press opens the terminal, or a menu of all when there are several.
- **Every agent uses one format**, the list `background` of ACP. The agent host makes it from the terminals of the core for Pi. OpenCode reports nothing, so its chats have an empty list.
- **The user types at once.** The terminal is a real one: colors, full-screen programs, the mouse and all keys. Until 2026-12-28 the user only read, because the agent expects to be the only one who types. Now the next message tells the agent the names of the terminals where the user typed. It never tells what the user typed, because that can be a password. A setting asks for **Take over** first.
- **Codex and Claude Code run their terminals themselves**, outside the core. The user only reads there.
- **The first line is the command of the agent.** It stays there while the output scrolls, because the name of a terminal often does not tell what runs. A long command shows four lines and scrolls.
- **The core stays the multiplexer.** The page is only a screen for it. The engine is wterm on libghostty, the same emulator as in the core, so both agree on each program.
- **An address works as a link in the chat.** A press opens it in Circus, Ctrl+press in the browser of the system, and the right button has the menu. Other terminals want Ctrl for each link, but one rule for all links of Circus is easier to remember. A program that takes the mouse gets each press without Ctrl. [links.js](../src/built-in/terminals/links.js) reads the rows only under the pointer. The engine could make the links while it draws, but then the first row of a long address has only the part that was there at that time.
- **A path in a terminal is a link only when its file is there.** The look of a word does not tell a path from `and/or` or `v1.2.x`, and a link that leads nowhere is worse than none. So [paths.js](../src/built-in/terminals/paths.js) asks the disk for the word under the pointer and keeps the answer for a moment. A press opens the file in Files at its line, as in the chat. A path that a program broke into two lines by itself is no link.
- **A selection goes to the clipboard at once**, without a message. The user asked for this on 2027-01-02. A program can write into the clipboard too (OSC 52), but not read it.
- **The rows are as close as in other terminals**, 120 % of the size of the text. Until 2027-01-02 they had the line height of the code in the chat, and a screen looked empty. The user can change the line height and the width of the letters.
- **A terminal of the agent opens no tab by itself**, because the agent starts many of them and the row of tabs belongs to the user. The row above the message field and the page of a new tab lead to it. There **Ended terminals** has those that ended. To close the tab does not stop the terminal. After a restart of Circus the tab is there again and waits until the agent tells about its terminal.
- **Clear only hides.** The core keeps the ended terminal, so the agent can still read it.
- **Stop ends one terminal, and the agent works on.** The button is there only if the agent offers it. A terminal that did not stop stays in the list, with the reason and **Try again**.
- **The output does not go through the chat.** The journal of a session keeps each update, so a noisy server would fill it. The window opens a stream to the terminal, and only while the user looks at it. The core first paints the screen with its history. So a window that lost its connection clears its screen and attaches again, and no text is lost or doubled. Codex and Claude Code send the output themselves.
- **A chat that sleeps lists nothing.** Without the agent nobody knows what still runs.

The row **Terminal** in the page of a new tab starts a terminal of the user. It runs the normal shell of the user, in the folder and on the machine of the chat.

- **The agent does not hear of it.** Its state does not list it, and the next message does not tell that the user typed there. The output goes to the agent only with a comment. This is no protection: the agent runs as the same user of the system and can find each terminal with `circus`.
- **It says "Yours" in its last line.** The row above the message field does not count it, because the user knows what they started.
- **It lives in Circus Core.** So it goes on after a restart of Circus, and also when the agent sleeps. The agent host starts it and tells all windows which ones there are.
- **To close its tab ends it**, as in every terminal program, and the cross says so. The user decided this on 2027-01-02. Otherwise shells that nobody sees pile up. When it does not end, a message gives the reason, and the page of a new tab has it. To close the whole panel, the window or Circus ends nothing. `exit` closes the tab too. A shell that failed stays with its output until **Clear**, because the reason can stand there.
- **A program in it can notify the user**, with `OSC 9` or `OSC 777`, as in iTerm2 and other terminals. It goes the way of the news of an agent: only while another window is in front, with the same switches, and a press opens the terminal. The core reads these sequences, so they also come from a terminal that no window shows, and at most 5 in 10 seconds. The terminals of an agent tell nothing, because the agent waits for them and tells its user the result. The bell does nothing either: a shell rings with each Tab that finds nothing.
- **It belongs to the chat, not to the session.** A new chat has no session until its agent answers, so the chat gives its terminals a name of its own. A chat in the archive keeps them, and to delete the chat ends them.

## Workflow

An agent can start other agents as [its helpers](./helpers.md). In Settings → Workflow the user describes the kinds of helpers. Such a kind is a **profile**: when to use it, the agent, the model and the reasoning level. The agent chooses a profile by its description and does not have to know the models. The page **Workflow** of [the map](./architecture/map/workflow.drawio) shows it, and the code is in [the built-in extension](../src/built-in/workflow/index.js).

- **The extension is the page and the instruction for the agents.** The list is in the settings of the agent host, because `circus agents start --profile` must find it without a window. Off hides the profiles from the agents and deletes nothing.
- **The name is the key.** An agent types it, so there is no other ID. Two names that differ only in case are the same.
- **What the agent names itself wins.** `--model`, `--effort` and `--set` change one start, because the user can ask for something else in the chat.
- **The fallback is only for a failed start:** an agent that is not installed, or a model that is gone. If a helper reaches a limit later, its owner hears of it and decides. The fallback does not start when the owner named an agent or a model.
- **The instructions stand before the task** in the first message, so every agent can have them and the user can read them in the chat.
- **No profile comes with Circus.** The right models depend on the subscriptions of the user. Without a profile, agents start helpers as before.
- **Profiles belong to one computer.** An agent on another machine gets the profiles of that machine, because each one has its own agents and logins.
- **Left out:** another system prompt, and a change of the model while a helper runs.

## The questions of an agent

The built-in extension [Questions, Inbox and Resources](../src/built-in/questions/index.js) has the form. The page **Questions, Inbox and Resources** of [the map](./architecture/map/questions.drawio) shows it.

- **An agent asks with a `question` block in its answer.** The block is Markdown and no tool, so it works the same with every agent that takes instructions. The answers go to the agent as a message of the user. While the extension is on, `ask_user` of Pi tells the agent to ask with a block.
- **A question is an ordinary or a background one.** Both stay open as forms until the user answers them, because the user can come back later. An ordinary question waits for the user only until they write something else. Then the agent goes on, and the question does not count for **Needs you** any more. In the Inbox it goes to **When you have time**. A message that an extension of Pi writes in the name of the user, such as an approval of Plannotator, does not count. A background question says what the agent does until the answer. It counts for **Needs you** until the user answers it or closes it in the Inbox, also after other messages: the agent goes on in any case, so a message does not show that the user saw the question.
- **An agent can say how urgent a question is, only with a reason.** A line `Urgent: <reason>` puts a question first. Without a reason nothing is urgent.
- **An agent asks again with the same words.** An equal block takes the place of the older one. Circus cannot see that two questions with other words are the same, so both would wait in the Inbox. The instructions of the agent say this.
- **The Inbox shows the questions of all chats without an answer.** Its icon next to Circus has their number, and is there only while there is one. Questions that the user passed by are there too, so that none gets lost. They can be many, and stand after the others, so that they do not hide the new ones. After the last answer the Inbox closes, and the sidebar has the chats again. The card of a chat says **Needs you** while a question waits, also a background one, but not for one that the user passed by. The user answers in the chat. It reads the messages of a chat again only after a new message, and not after a step: with ten agents at work it read half a megabyte each second.
- **The user can take any question out of the Inbox without an answer.** The cross on its row closes all questions of the row, and the broom on a group clears the whole group. **Undo** stands below for a few seconds. The agent hears nothing, also one that waits: only "Not needed" wakes it. The card of its chat does not say **Needs you** any more, and **Answer** in the chat opens the question again. The rows have no menu of the right button, because it would only repeat the two buttons.
- **The agent closes its own questions that need no answer any more,** with `circus questions dismiss`. Often the user decides something in other words, or the work goes another way, and the old question stays. Only the agent knows this. `circus questions ls` lists its open questions, because a compaction takes them out of its context. A dismissed question leaves the Inbox, **Needs you** and Resources in all windows. In the chat it stays as a text with the reason, so that the user sees why the form is gone. **Answer** opens it again with what the user began, because the agent can be wrong. An agent closes only the questions of its own chat, and an answer of the user always wins.
- **The tab Resources has all that the agent showed, named and asked in this chat:** questions, pictures, files, quotes and links, on a card for each kind. Each thing is there once, at the place where the agent named it last, and the newest is the first. A press opens it, and the arrow goes to its place in the chat. The questions go to their form in the chat. A decoration (`frame="none"`) and a page without a file are not in the list. The list also reads the part of a long chat that is not loaded.
- **Clear takes the answered questions off the list,** with **Undo** in its place. They stay in the chat.
- **Everything in Resources can leave Circus.** The button on a card takes this kind, and the one above the cards takes all: as Markdown for a text or as JSON for a script, each to the clipboard or to a file, or the files in an archive. A link goes with the sentence of the agent around it, because an address alone does not say why it is there. The archive of all has both lists too. An export first reads the whole chat, so it never misses the older part silently.
- **The agents have the same list, with `circus resources`.** After a compaction an agent does not know its earlier links and files, and the user often asks for them. `ls` lists and searches them, and `export` saves an archive, a folder or a list. The command reads the history from the agent host, so no window has to be open. It never replaces a file, because an agent can name a path of the project by mistake. The list has the answers of the user, but not what waits in the form.
- **The row above the message field opens to the open questions of the chat.** It counts the questions whose answer did not go yet, and goes away when there are none. A press on a question of the list goes to its form, and the list stays open, so the user can go through all of them. Until 2027-01-01 the row did not open, and each press went to the next question.
- **A question closes with its cross** in that list and in its form. It is the cross of the Inbox: the question stays in the chat as a text with **Answer**, and the agent hears nothing. "Not needed" stays for the answer that the agent must hear.
- **A question is answered only in the chat.** Until 2026-12-29 a tab Questions repeated the form next to the message and its files. The chat has the same message, and the user had two places for one answer.
- **A comment goes into the field with the cursor.** This is the message field or the field of an answer. A press on a text takes the cursor away, so the last field stays chosen until the user goes to another one. The field of an answer has a ring while it is chosen. Without a choice the comment goes with the next message. This is the same for the text of the chat, for files and for pages, and it does not depend on what the comment is about. A comment stays in its place when the user edits it. The comments of the answer stand above its field, and a short notice names the question, because the form can be out of view. The user asked for this rule on 2026-12-29. Two others were there before it on the same day: each comment on the message of a question went to its answer, so a 👎 alone counted as an answer, and then a button in the window of the comment chose the place.
- **The Inbox is only a list.** It stands in the sidebar, and the middle and the side panel are the ordinary chat. A press on a row opens the chat that asked at the question, see `chat.showPlace`. The user has the context there. Until 2026-12-29 the Inbox had a page of its own for each question. It repeated the chat, and the user could not tell where they were.
- **A row opens the chat for real.** It becomes the selected one, and a chat that sleeps opens. The list stays, and marks the row while its chat is the selected one. Back and Esc in the sidebar lead to the list of the chats, and the user stays in the chat. 
- **An answer leads to the next question of the Inbox,** while the list is open: to the row below, and from the last row to the first. The chat does not go to its end before that. Circus goes on when the agent has the answer, or when the answer waits in the list of an agent that works. After an error the user stays at the form. They also stay when they went to another place meanwhile. The first option of the next question has the focus, so the keys are enough for the whole list. Until 2026-12-30 the user stayed in the chat, which jumped to its end, and had to go back to the list for each question.
- **A file from a question or from Resources opens in the side panel** in a tab of its own. A line above it says where its comments go: with the next message, or to the answer whose field is chosen.
- **A question can show what it asks about.** Its text and its options can have pictures, and the form in the chat shows the files of its `Context:` lines. The answer to the agent has the words of a picture, or else the name of its file.
- **What Circus can open, the user can annotate.** The comments in the answer go with it, and a comment alone is an answer. **Send now** sends only this comment as a message, also one from the answer, and the questions stay open. Until 2026-12-29 it sent the whole answer if there was only one question, so the same button did two different things.
- **A choice does not go to the next question.** The user goes on by themselves. An own text next to a choice is a note, alone it is the answer. Pictures go with it. "Not needed" is an answer too, with an optional reason, and wakes the agent.
- **Questions that belong together go only together.** These are the ordinary questions of one message. They have one Send, and it works only when each of them has an answer. "Not needed" counts. A background question stands alone and has its own Send, so the user can answer it first or later.
- **When all open questions of a message have an answer, they all go at once.** Each Send then says **Send all 3 answers** and sends one message, with the background ones too. Until 2026-12-30 the user had to send each background answer separately, also when all were complete.
- **An answer to one question does not pass by the others.** They still wait for the user and stay in their place in the Inbox. Only another message passes them by.
- **Ctrl+Enter does the same as Send,** and while an answer is missing it goes to that question. It belongs to the question that the user worked on last, until they go to another control. In the message field it sends the message. If sending fails, the answers stay, with **Try again** where the user sent them.
- **Nothing about questions is stored a second time.** They come from the stored chats, and the answers from the messages of the user. That an agent dismissed a question is an entry in the history of its chat, so it also counts when no window was open. Only two things are kept on this computer, also when the extension goes off: an answer that the user began, without its attached files, and which questions the user cleared.

### Files and comments

The comments are the built-in extension [Annotations](../src/built-in/annotations/index.js) with a switch in Settings, on by default. Not everybody needs them. It has all of the comments: the window, the list, the pen, the choice of an element and the text for the agent.

An extension gets its comments from the shared calls and builds none of its own. [The skill for agents](../.agents/skills/extension-comments/SKILL.md) says which call fits which content.

What Circus can open, the user can annotate. This includes messages, steps in the chat and in History, the large preview of a picture, and the tabs, blocks and views of extensions. A view of `addView` is too small for buttons, so only its text takes comments.

- **One module has the list of [kinds of files](../src/files/kinds.js).** A kind has to draw. It can also name exact places, such as a cell or a moment. Without them the user can select text, and [the pen](../src/built-in/annotations/drawing.js) works over all of it.
- **The place that shows a file can say where the comments go.** Without `into` they go into the chosen field.
- **A content registers in the core, and the annotator puts the comments over it.** So Files, Changes, the terminal and the views of extensions do not know the annotator, and work the same without it. The core keeps [the list of the contents](../src/contents/index.js). This replaces the decision of 2026-12-27 that the comments belong to the core.
- **The content knows its places, and the annotator keeps the comments.** [A place](../src/contents/places.js) is data that only the content reads: it makes the place, finds it again and says it in words for the agent. So a new kind of content needs no change in the annotator.
- **A content without any code for comments has them too.** The user can select its text, choose an element and draw on a picture of the view. A content without text and elements, such as a canvas, brings its own places.
- **Off loses nothing that the user wrote.** Comments that are not sent move as text to the message field, also from an answer of an extension and from an open window. Comments that are sent stay with the chat, and show again when the switch is on.
- **Buttons, menus, fields and Settings of Circus take no comments.** They are the tool and not what the user works on.
- **Circus shows the kinds that the browser shows by itself**: text, code, Markdown, pictures, films, sounds and HTML.
