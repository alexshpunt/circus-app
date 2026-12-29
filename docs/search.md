# Search

**Ctrl+Shift+F** searches all chats, and **Ctrl+F** searches the open chat. The place of the key counts, so both also work with a Russian layout. In a terminal Ctrl+F belongs to the program.

## All chats

The field stands above the projects and chats. Its results take the place of the tree until the field is empty again, so the user can look into one chat after the other.

- **What it finds.** The names of the chats, and the messages of the user and the agent. All words have to be in one message, in any order. Capital letters do not matter, and a part of a word is enough.
- **An address.** The [address of an agent](./chat-menu.md), such as `t7` or `vps/t7`, finds its chat. This chat stands above all projects with its address on the right, because other chats can mention the address in their messages. So Enter opens it. Only the whole address counts, and the choice of the places does not matter for it.
- **The button in the field** chooses where to look: names, messages, steps, the archive and the sessions of the agents. Steps are off at first, because commands and their output have almost every word. A line under the field shows a choice of the user, and **Reset** ends it.
- **Results stand inside their projects,** in the order of the sidebar. A chat shows its two newest quotes and opens the rest in place. A press on a quote opens the chat at this place, also in a part that was not loaded yet.
- **A message of another agent** has the name of its sender in the quote, not **You**. The search in the chat finds its text as a message, also between the steps.
- **An archived chat is only shown.** It has the word **Archive** in the list and **Restore** in its header. It comes back with this button or with the next message, so a look into an old chat does not fill the sidebar.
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

## A page over the chats

A page such as the Inbox can take the field for its own rows, see `searches` in [window-pages](../src/window-pages/index.js). Then it filters these rows at once. The Inbox finds the question, its options, its reason and the name of the chat. The words for the chats come back when the page closes.

## How it works

The [host of each machine](./architecture.md#circus-keeps-the-history-for-the-screen) searches its own history, so no agent has to run. Each host answers for itself, and a slow one holds up nobody. The next letter ends the search before. The first search after an update prepares the history and takes some seconds.
