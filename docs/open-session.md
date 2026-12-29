# Open Session

A new chat can continue a session that its agent already has, such as one from a terminal. **Open Session…** stands after the machine and the folder, because the list depends on them and on the agent. Ctrl+O and Ctrl+R open it too. In a running chat the same keys list the sessions of all agents in its folder.

- **The list** has only the sessions of the chosen agent in the chosen folder, the newest first. Circus asks the agent only when the user opens the list, because Pi reads all its session files for the answer. The last list shows at once and changes when the new one is there.
- **In Circus** marks a session that already has a chat. A press goes to that chat, because one session has one chat.
- **Open in t7** marks a session that Pi has open in a terminal of Circus Core. Two programs that write one session split it into two branches, so Circus asks first. The user can still open it. Only Pi tells its session, as a label of its terminal, so the other agents have no mark.
- **The session opens in the same chat.** The text in the message field stays, also after a cancellation or a failure. The session keeps its own model and level.
- **Cancel and Escape** return to the new chat at once. The chat takes the session only after the agent told it to the host. Until then the chat has nothing to undo, and the host closes a session that nobody waits for.

The files are in the [list of the files](./source-map.md).
