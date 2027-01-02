<!-- Describes: src/frame.html, src/sidebar/create.js, src/sidebar/draft-rows.js, src/prototype.js, src/settings/installed-agents.js -->
# Circus and the first chat

What Circus is, the parts of the window, and how to begin.

Circus is a window for coding agents, such as Claude Code, Codex, Pi and OpenCode. The user talks with several agents at the same time, sees what they did and answers their questions. The agents keep working when the user closes the window.

The window has three parts:

- The sidebar on the left has the clowns, the projects and all chats. **Settings** and **Feedback** are at the bottom.
- The chat is in the middle.
- The side panel on the right shows files, a browser and more. Ctrl+J opens and closes it.

When a dialog opens, Circus dims the area you cannot use until you close it. For example, **Feedback** dims the whole window. Press Esc to close it.

To begin:

1. Press **New chat** in the sidebar.
2. Choose the machine, the folder and the agent, then the model and its reasoning level.
3. Write a message and press Enter.

A new chat with a text or a file in it stays in the sidebar while you work in another chat. An empty one goes away when you leave it. To delete a new chat that you do not need, press × on its row. Circus asks first, because nothing brings the text back.

The next new chat starts with the same choices. The agents run commands and change files on the computer, and each message uses the subscription or the credits of the agent.

If no agent is installed, Circus offers to install one. The same list is in **Settings → All agents**.

To continue a session that started in a terminal, close it there first. Then open a new chat, choose the same agent and folder, and press **Open Session…** or Ctrl+O.
