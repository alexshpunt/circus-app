# Menu of a chat

The right button on a chat in the sidebar shows **Restart**, **Fork**, **Rename**, **Reset to Default Name**, **Change Icon**, **Copy Address**, **Stop**, **Sleep**, **Hide**, **Archive** and **Delete**.

- **How it opens.** The right button on the row, the menu key or Shift+F10. F2 renames at once. The menu opens no chat: the one on the screen stays there.
- **Restart** ends the agent and starts it again with the same session. It asks first only while the agent works or waits for an answer. A sleeping agent has no process to restart, so the row is off.
- **Fork** copies the whole conversation into a new chat right below, named "Fork: …", with the same model and level. Its row shows at once, because an agent needs some seconds for the copy. The new chat opens when it is ready, unless the user went to another chat meanwhile. If the agent refuses, the row goes and a message says why. The row is off while the agent works.
- **Rename** opens a small card below the row with the name in it, the same [card](../src/sidebar/piece.js) as for a [project](./project-menu.md). **Apply**, Enter or a press elsewhere keeps the new name. **Cancel**, Escape and an empty field keep the old one. A name from the user stays, also when the agent has another title for the session.
- **Reset to Default Name** takes the name from the user back. The chat shows the title from the agent again and follows its later titles. Circus keeps the last title from the agent while another name hides it, so a chat that sleeps gets its name back too. Until the agent gives a title, the first message is the default name. The row is off when the user chose no name. The same button stands next to the name in the panel that opens from the title of the chat, where Escape takes the reset back.
- **Change Icon** opens [the choice of an icon](../src/icon-picker.js) below the row, the same as in the panel that opens from the title of the chat. **Agent icon** is the mark of the agent. **More icons** opens about 120 icons in groups with [a search](./design.md#two-sets-of-icons) and takes an image of the user. The row shows each choice at once. **Apply**, Enter or a press elsewhere keeps it, **Cancel** or Escape brings the old icon back.
- **Copy Address** copies the address of the agent in Circus Core, such as `t7`, or `vps/t7` on another machine. The row shows the address at the right, so the user can also read it without a copy. If Circus Core gives none, the row shows only its name, and a press says why. The user gives the address to another agent, which can then write to this one or read it. The message after the press names the address, and [the search](./search.md) finds the chat by it. An agent that starts again after **Sleep** has a new address, so the row is off without a process.
- **Stop** ends the current turn, as Esc in the chat does. The agent stays ready.
- **Sleep** ends the process of the agent, and the chat stays in its place with a gray icon and name. The next message wakes the agent with the same session. It asks first only while the agent works or waits for an answer. The helpers of the chat work on. If the agent does not stop, the chat is awake again and a message says so. **Archive** also ends the process, but moves the chat out of its place.
- **Hide** takes the chat out of sight, and **Show** stands there instead while it is [hidden](./design.md#hidden). The row is off with the reason while the agent is active. A helper has no such row, because it goes with its owner.
- **Archive** stops the agent and moves the chat with its helpers to the [archive](./design.md#archive). It asks first only while one of them works. The row is not there when the archive is off. × on the row of the chat does the same, but it is there only [while the chat rests](./design.md#archive).
- **Delete** always asks. The user can turn the question off, but [not for an agent that works](./design.md#archive). The agent stops first. If it does not stop, the chat comes back, because an agent that runs must be in sight. The session files of the agent stay, as with the [trash of the archive](./design.md#archive).

**Turn Off Speech** stands below these while agents can [speak](./extensions.md#spoken-messages). It makes this chat silent at once and later, and **Turn On Speech** stands there then. This is the same choice as **Nobody speaks** in [the settings of the chat](./extensions.md#the-voice-of-one-chat), so both always agree. **Turn On Speech** brings back the voice that the chat had. An extension adds such a row.

The questions of Restart, Sleep and Delete have **Don't ask again** and a switch in **Settings → Questions**.

## Fork from an answer

The button **Fork** below an answer opens a new chat with the conversation up to this answer. It stands right below its source and has an empty message field. The menu of the chat copies the whole conversation at once instead.

- **The first message makes the session.** Before that the new chat only shows the history of its source, so no agent starts, and the user can still change the model. The agent then knows nothing of what came after the answer. A draft like this survives a restart of Circus.
- **If the agent refuses,** the text goes back to the message field, and a message says why. The next Send tries again.
- **The source does not change,** and its agent can work meanwhile. The files of the project stay as they are: a fork copies only the conversation.
- **When it is off.** The title of the button says why: the answer is not complete, the agent works on after this text, or the agent gave [no place](./architecture.md#a-fork-goes-on-from-a-place-of-the-agent) for a fork here.
- **Not below a message of the user.** The user decided it on 2026-12-29. To change a message, one [edits it](#edit-a-sent-message) in the same chat.

## Edit a sent message

The pencil below a message of the user opens the message in a field in its own place, with its files. **Send** or Enter takes the same session back to before this message and sends the new text. The old message and all that came after it leave the chat and the context of the agent. **Cancel** or Escape changes nothing.

- **Nothing happens before Send.** The agent does not even start. If it refuses to go back, the chat stays as it is, and the reason stands below the field with the new text.
- **The first message** can change with each agent, also with one that cannot go back.
- **During the work** the pencil works too. The agent ends its work first.
- **Files stay as they are:** a line below the field says so. Commands that Pi runs in the background go on, and the list of the terminals shows them.
- **When it is off.** The title of the button says why, such as an agent that [cannot go back](./architecture.md#an-edit-takes-the-session-back) to this message.
- **In its place and not in the message field,** because a draft can stand there, and the user sees what the new text replaces.

## A menu for something else

[context-menu.js](../src/context-menu.js) gives any area a menu of the right button: the mouse and the keys, the place at the pointer and the focus. The area says only what is under the pointer and which rows it has. In the sidebar, [menus.js](../src/sidebar/menus.js) has one line for each kind of row. The rows of this menu are in [chat-menu.js](../src/sidebar/chat-menu.js).
