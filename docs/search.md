# Search

**Ctrl+Shift+F** searches all chats, and **Ctrl+F** searches the open chat. With the focus in the side panel they search [this panel](#the-side-panel): all its tabs, or the open one. The place of the key counts, so both also work with a Russian layout. In a terminal Ctrl+F belongs to the program.

## All chats

The field stands above the projects and chats. Its results take the place of the tree until the field is empty again, so the user can look into one chat after the other.

- **What it finds.** The names of the chats, and the messages of the user and the agent. All words have to be in one message, in any order. Capital letters do not matter, and a part of a word is enough.
- **An address.** The [address of an agent](./chat-menu.md), such as `t7` or `vps/t7`, finds its chat. This chat stands above all projects with its address on the right, because other chats can mention the address in their messages. So Enter opens it. Only the whole address counts, and the choice of the places does not matter for it. An agent that the user started in a terminal of the side panel has the address of this terminal. It finds the chat with the terminal, and a press opens the terminal there, also when its tab is closed. A terminal outside of all chats is not found, because no chat can show it.
- **The button in the field** chooses where to look: names, messages, steps, the archive and the sessions of the agents. Steps are off at first, because commands and their output have almost every word. A line under the field shows a choice of the user, and **Reset** ends it.
- **Results stand inside their projects,** in the order of the sidebar. A chat shows its two newest quotes and opens the rest in place. A press on a quote opens the chat at this place, also in a part that was not loaded yet.
- **A message of another agent** has the name of its sender in the quote, not **You**. The search in the chat finds its text as a message, also between the steps.
- **An archived chat is only shown.** It has the word **Archive** in the list and **Restore** in its header. It comes back with this button or with the next message, so a look into an old chat does not fill the sidebar.
- **A chat that an agent closed** has the word **Closed**. The sidebar and the archive do not show [such a helper](./helpers.md), but the [host](./architecture.md#circus-keeps-the-history-for-the-screen) keeps its messages. It stands in the project of its owner, or else of a chat with the same folder. A press opens it at this place without a start of its agent. **Restore** starts the agent and gives the chat a row in all windows, and the next message does the same. Without that the chat is gone from the window after its next start, and the search finds it again. The choice **Archive** covers these chats too. A chat that the user deleted works the same and has the word **Deleted**, until the user deletes [its history](./design-window.md#deleted-chats).
- **Agent sessions** are conversations that the agent has on disk and Circus does not. The search asks the agent for them, only in the folders of the chats, and compares only the name and the folder. Circus never reads the files of an agent. A press continues the session in a new chat, in the project whose chats have the same folder.
- **Nothing hides a gap.** Without a result the list names what was not searched and offers **Search everywhere**. A machine or an agent that did not answer stands in the list with **Try again**, and the results of the others stay.
- **Keys.** The arrows walk through the results, and Enter opens the first one. Escape goes back to the field, then empties it, then returns to the chat.

**Ctrl+R** in a running chat still lists the sessions of all agents in its folder. In a new chat it opens [Open Session](./open-session.md).

## The open chat

The bar opens under the header, on one line with the field of the sidebar, and the conversation makes room for it.

- It starts at the newest place and walks to the older ones: Enter or F3 for older, with Shift for newer. The current place is orange, the others are yellow.
- The number counts the whole conversation. The host counts the part that is not loaded, and this part loads when the user goes there.
- A selected text is the first search. Otherwise the last one comes again.
- Without a result the bar offers the steps, with the number of places in them, and the search over all chats. An empty new chat has nothing to search, so Ctrl+F goes to all chats there.
- Escape closes the bar and returns to the message field.

## The side panel

The user looks for a word that was on the screen some minutes ago, and does not remember in which tab. So one field searches everything that the panel can show, and not only the tab **Resources**.

- **The tasks of the project are in it** with all their texts, also while the tab **Tasks** is closed. The groups of the tab in use come first.
- **The records of the memory are in it** that the tab **Memory** of this chat shows, with their text.
- **How it opens.** The magnifier in the row of tabs, or Ctrl+Shift+F with the focus in the panel. The list lies over the current tab and all panes. It is not a tab of its own, so Escape leads back to the same place.
- **What it finds.** The open tabs and all terminals, also those that no tab shows now. Then the questions, pictures, files, quotes and links of the whole chat, also from the part that is not loaded. All words have to be in the name or in one line.
- **What it does not find.** The text of a closed tab or of a file that no tab shows, and words in a picture or a film. A web page in the browser is read only while it runs.
- **A row shows its line** with the words marked. A press opens the tab with the bar of Ctrl+F, at this line. A thing of the chat opens as in Resources.
- **Nothing hides a gap.** A tab or a terminal that did not answer has its name in the list, with **Try again**. Without a result the list offers the search over all chats.
- **Keys** are those of the search over all chats: the arrows, Enter for the first result, and Escape to the field, to an empty field and back to the tab.

Ctrl+F opens a bar over the tab, and the view makes room for it. It looks for the text as the user typed it, from the top down. When the words stand apart, it finds each of them and begins in the first line that has all. Enter or F3 goes to the next place, and with Shift to the one before. The bar closes with its tab.

The search reads the elements of a view. A page in a frame and a web page of the browser search their own text and light it up themselves ([find.js](../src/live-page/find.js)). A terminal draws only the lines near the screen, so its engine gives all of them. In a terminal Ctrl+F belongs to the program, and only Ctrl+Shift+F leads to its lines.

## A page over the chats

A list such as the Inbox can take the field for its own rows, see `searches` in [window-pages](../src/window-pages/index.js). Then it filters these rows at once. The Inbox finds the question, its options, its reason and the name of the chat. The words for the chats come back when the list closes.

## How it works

The [host of each machine](./architecture.md#circus-keeps-the-history-for-the-screen) searches its own history, so no agent has to run. Each host answers for itself, and a slow one holds up nobody. The next letter ends the search before. The first search after an update prepares the history and takes some seconds.
