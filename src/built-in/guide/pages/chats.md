<!-- Describes: src/sidebar/chat-menu.js, src/sidebar/index.js, src/chat-find.js, src/chat-text-menu.js, src/chat-options.js, src/built-in/work/core.ts -->
# Chats

Rename, fork, stop, sleep, hide, archive, delete and search chats, and what the colors mean.

Right-click a word in a message or a passage that you selected. **Copy** puts the text on the clipboard. **Select all** selects the messages that are loaded in this chat. **Find in this chat** starts a search with the selected text if it fits on one line. Double-click a word to comment on it or quote it.

The name of the open chat stands above it as a tab. The right button on a chat in the sidebar, or on its tab, opens its menu. The menu of a tab also has **Close** when several chats stand in the window.

- **Restart** ends the agent and starts it again with the same conversation.
- **Fork** copies the whole conversation into a new chat inside this one. It is off while the agent works.
- **Rename** changes the name. F2 does the same. **Reset to Default Name** brings back the title from the agent.
- **Change Icon** opens the icons. The user can also take an own picture.
- **Change Color** opens the colors.
- **Copy Address** copies the address of the agent, such as t7. Give it to another agent, and that agent can write to this one or read its chat.
- **Stop** ends the current work, as Esc in the chat does.
- **Sleep** ends the program of the agent and frees its memory. Work in its background ends too, so Circus asks first. The chat stays in its place, and the next message wakes the agent. An agent also falls asleep by itself after 10 minutes of rest. It stays awake while it asks something or while a command, a helper or other work of it runs, also a program that it left running with nohup.
- **Hide** takes the chat out of sight without a stop. It is then in **Hidden** at the bottom of the sidebar, and the eye there brings it back.
- **Archive** stops the agent and puts the chat away. See the page archive.
- **Delete** removes the chat from the sidebar. Its history stays until the user deletes it too.

The button with the name of the agent under the message field gives the chat to another agent. See the page agents.

To fork from an earlier place, press **Fork** below an answer. The new chat has the conversation up to that answer and stands inside its source.

What a chat in the sidebar shows:

- An icon that hops and does tricks: the agent works.
- An icon that moves slowly, with long rests: the agent waits for something else than the user, such as a build, a helper or a service. It breathes, looks around, taps its foot or turns over. A small icon in the second line of a folded chat or project does not turn over. Point at the chat to read what it waits for.
- An icon that stands still: the agent does nothing and waits for a message.
- Warm light and **Needs you**: the agent waits for an answer or a permission.
- Green light: the agent finished its task, and the user did not look yet.
- Red light and **Failed**: something went wrong.
- **Silent** with a time: nothing came from the agent for some minutes. It can still work.
- A gray icon: the agent sleeps.

An agent names its chat itself, and it can note a goal or take a task for it. The user confirms nothing. If the agent stops without a word about unfinished work, Circus reminds it once after each message of the user, and the agent goes on or says that it waits. Green light means that the agent says it finished. Circus does not check the result.

Ctrl+Shift+F searches all chats, also the archive. The address of an agent, such as t7, finds its chat. The address of a terminal that you started in the side panel finds the chat and opens the terminal. Ctrl+F searches the open chat. The three dots in the head of a chat have its own settings and **Export…**, which saves the chat as Markdown, HTML or JSON.
