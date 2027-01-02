<!-- Describes: src/sidebar/deleted-chats.js, src/settings/archive.js, src/settings/history.js, src/sidebar/chat-menu.js -->
# Archive and deleted chats

Put finished chats away, bring them back, and delete a chat for good.

**Archive** in the menu of a chat stops the agent and moves the chat into the archive of its project. A chat that rests also has a cross in its row, which does the same. The archive is the row **Archive** at the end of the project in the sidebar. A press on a chat in it brings the chat back, and its next message wakes the agent.

A project does not go to the archive. It closes, see the page about projects. A project that is in an archive from an earlier version comes back with a press, and its cross closes it.

**Settings → Archive** turns the archive off. Then the cross and the menu delete the chat.

**Delete** is in the menu of a chat in both cases. A deleted chat leaves the sidebar, but its history stays. **Settings → History** lists the deleted chats:

- **Open** shows the chat without a start of its agent.
- **Restore** brings it back to the sidebar.
- **Delete history** removes its messages, steps, pictures and recordings for good. Nothing brings them back. Forks of the chat go with it, and the question names them.

The agent keeps its own copy of the session, and Circus does not delete that. Only the user can delete a history, not an agent.
