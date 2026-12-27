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
- `addTab` adds a tab to the side panel and a row to the page of a new tab.
- `draft` keeps what the user has not sent, next to the draft of the message. Its text moves to the message field when the extension goes off.
- `chat.write` sends a message of the user, so an extension also works with an agent that has no half of it. It fails if the message did not arrive.
- `kit` has the elements of Circus: icons, the answer field, the content split and Markdown. An extension uses them and draws no own versions.

The browser needs these calls:

- `webPages` shows a real web page over an element. The extension gives the script that runs inside the page and gets its messages, its state and its picture. The core keeps the page over its place, under open menus and at the right zoom. It is `null` outside the Windows app. `webPages.openOutside` opens an address in the browser of the system.
- `openLinks` opens the web links of the chat in the extension.
- `addTabs` adds a kind of tabs with one row in the page of a new tab. `addTab` is one tab of this kind.
- `addComments` gives a view the comments, drawings and selected passages that all views of Circus have. They go with the message.
- `addSettings` adds a page to Settings, and `addStyles` adds CSS.
- `passwords` gives the sites and usernames of the saved passwords and fills one into a page. Its answers never have a password. But an extension can put a script into its page, and that script can read a filled field. So this call is no protection against an extension that the user does not trust.
- `database` is a SQLite database of the extension, one file for all chats. The core does not know what is in it. An extension cannot reach the database of another one or another file. It is `null` outside the Windows app.
- `kit` also has the menu, the short message, the row of a new tab and the time.
- `isSample` and `chat.isDemo` tell that the window shows samples and that no agent is there.

For files and comments there are these calls:

- `addFileKind` adds a view for a kind of file. It works in Files and in each view that shows files. The extension draws the content, and Circus adds the comments and the pen.
- `addComments().addFiles` shows files of the chat with comments in a view of the extension.
- `addComments().createTarget` is a place that collects comments, such as an answer. Without it the comments go into the message.
- A tab of an extension that does not call `addComments` gets the comments from Circus. The extension can draw its content again at any time: each comment looks for its words, and stays in the list without them. The words in a block of `addBlock` take comments as the other words of the answer.

Each call that adds something also notes how to take it back. So an extension goes off in all open chats at once, and no extension has to clean up. An error in a function of an extension turns it off in this chat and shows its name. The chat, the message and the other extensions go on.

## Built-in extensions

The first one is [the browser](../src/built-in/browser/index.js). Settings → Extensions has a switch for it, on by default.

- **Built-in means installed with Circus, nothing more.** The extension has its own folder in `src/built-in` and a `package.json` with the same `circus` key as a package of Pi. [index.json](../src/built-in/index.json) lists the folders. It can move to its own package later.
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

## What the agent has to know

`circus.instructions` in `package.json` is a list of lines that Circus adds to the instructions of each agent while the extension is on. An extension that draws a block needs it, because no agent writes a block that it does not know. In a check with Pi, Codex and Claude Code, a skill was not enough: the agents did not open it, or did not know that they run in Circus.

Pi follows the switch from its next turn. Codex and Claude Code learn about a change when their process starts again, and an old conversation of Claude Code after its next compaction. Until then they can still write a block, and without the extension it is an ordinary code block. OpenCode cannot take instructions.

The watcher and the host look for the extensions again with each new page. So an extension that the user installed or updated works in the next page, without a restart of the host or of an agent.

## The questions of an agent

The form belongs to the package of `ask_user`.

- **An agent asks in two ways:** with the tool `ask_user`, or in the text of its answer with a `question` block. The block is Markdown and no tool, so it works with every agent. The answers to blocks go to the agent as a message of the user.
- **Both kinds are in the tab Questions of the side panel.** A question in the text also stands in its place in the chat, and its arrow opens it in the tab. A request of the tool is one row above the message field.
- **The context takes all the height, and the question stands below it** at its smallest size. The user often reviews a whole plan there. The line between them can be dragged.
- **A choice does not go to the next question.** Enter or Next does. An own text next to a choice is a note, alone it is the answer. Pictures go with it. "Not needed" is an answer too, with an optional reason.
- **The last page lists all answers with one Send.** Questions that do not wait any more leave the tab, and the tab closes with the last one. They stay in the chat. If sending fails, the answers stay, with **Try again**.
- **Nothing about questions in the text is stored.** They wait until the next message of the user, and the chat reads the answers from that message.

### Planned: a separate extension with an Inbox

The page **Questions and Inbox** of [the map](./architecture/map/questions.drawio) shows the plan.

- The form becomes an extension of its own. The agent writes each question in its answer, so it works the same with every agent.
- A question is an ordinary or a background one. An ordinary question is over when the user writes something else. Background questions collect in a queue.
- An Inbox shows the open questions of all chats, ordinary and background ones. The user answers there or in the chat. The tab **Questions** stays for the questions of one chat.
- A line `Urgent: <reason>` puts a question first. Without a reason nothing is urgent.
- Each line `Context: <path>` adds a file above the form. The user can comment on it, and the comments go to the agent as the answer.
- "Not needed" goes to the agent as a message and wakes it.

### Files and comments

What Circus can open, the user can annotate. This includes messages, steps in the chat and in History, the large preview of a picture, and the tabs and blocks of extensions. A view of `addView` does not take comments yet.

- **One module has the list of [kinds of files](../src/files/kinds.js).** A kind has to draw. It can also name exact places, such as a cell or a moment. Without them the user can select text, and [the pen](../src/snapshots/index.js) works over all of it.
- **The place that shows a file says where the comments go**: into the message or into an answer.
- **The module belongs to the core**, because Files, Changes, Browser and Terminal need it when all extensions are off.
- **Circus shows the kinds that the browser shows by itself**: text, code, Markdown, pictures, films, sounds and HTML.
