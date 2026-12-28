# Helpers in the sidebar

An agent can start other agents for its own work, with the commands of [Circus Core](./architecture.md). Such a chat is a **helper**, and the chat that asked for it is its **owner**. The core starts the helper and passes the messages. The window only shows the relation, so it is still [no orchestrator](./design.md#the-product).

The user can describe the kinds of helpers with their models in [Settings → Workflow](./extensions.md#workflow).

- **Under its owner.** A helper is a chat like any other: the user can open it, read it and write to it. It stands inside the card of its owner, at any depth.
- **Folded: one card.** The row has the name of the owner, up to two icons of its helpers and their number. Helpers that need the user come first, then those that failed, then those with news. Each icon has the state of its agent and opens it. The word about the owner itself, such as **Needs you**, takes the place of one icon.
- **One press for the chat.** A press anywhere on the row of the owner opens its chat, as in every other row. Only the chevron and the icons do something else.
- **Open: a card with cards,** like a project. The one [chevron](../src/chevron.js) on the right of the name folds it.
- **The way back.** The header of a helper has the button **Helper of Backend**. It opens the owner. The chat of a user has no such button.
- **Give back.** When the user writes to a helper, its answers are for the user, and the core tells the owner nothing. The header then also has the button **Give back**. After a press the owner hears of the stops again, also of the last one.
- **Messages between the chats.** What a helper reports is [a step in the chat of its owner](./design.md#the-chat-and-history). The chat of a helper begins with the same row, **Backend gave the task**, and it is open. A closed helper keeps its name there, but has no arrow. For an agent on another machine the row has the name that the message brought, or else its address.
- **Another owner.** An agent can claim a chat that runs already, and release one. The row moves under the new owner or out of the old one. A helper that the user took out of its owner stays where the user put it.
- **Archive together.** **Archive** in the menu of the owner takes its helpers along, and the message with Undo names their number. **Delete** takes them too, without Undo. If one of them works, both [always ask first](./design.md#archive). Undo or a press on the owner in the archive brings all of them back. One helper alone goes to the archive as a chat of its own.
- **Closed by its owner.** An agent closes a helper that it needs no more with `hc agents close`. The chat then leaves the window for good, also from the archive, with the helpers under it. Nothing asks and there is no Undo, because the agent of the helper ended already. A window that was closed meanwhile does it at its next start. If the helper is on the screen, the next tab or the chat of its owner takes its place. The core refuses to close a helper that talks with the user. The agent keeps the session, so the search for earlier sessions still finds it.
- **A fork by the user is no helper.** It stands beside its source, because the user works in both.

A chat with its first helper is folded, because a row that the user reads must not grow by itself. Undo brings the chats back asleep. A helper whose owner is open in another window stays out of this window. One without a known owner stands at the top level.
