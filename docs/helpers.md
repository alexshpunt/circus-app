# Helpers in the sidebar

An agent can start other agents for its own work, with the commands of [Circus Core](./architecture.md). Such a chat is a **helper**, and the chat that asked for it is its **owner**. The core starts the helper and passes the messages. The window only shows the relation, so it is still [no orchestrator](./design.md#the-product).

The user can describe the kinds of helpers with their models in [Settings → Workflow](./extensions.md#workflow).

- **Under its owner.** A helper is a chat like any other: the user can open it, read it and write to it. It stands inside the card of its owner, at any depth.
- **Folded: one card with a second line.** The icons of its helpers stand under the name of the owner, in the order in which they started. Each icon has the state of its helper and opens it. As many show as fit into the width, and **+5** stands for the others and opens the card. When not all fit, those that need the user or failed have a place first, then the open one, then those with news. A line of its own costs 22 px, but in one row the icons took the name of the chat away, and only two of them had room.
- **Or a stack of cards.** **Settings → Helpers** changes the second line into a stack: the edges of up to two helpers lie under the card, the most urgent on top, and their number stands next to the name. An edge has the light of its helper, and a press on it opens the card. The stack is lower and calmer, but an edge has no icon, so work does not show there. One choice holds for all windows.
- **Only the next level.** The icons, the edges and the number are about the helpers of this chat, not about theirs. An open card shows a helper with helpers of its own as one more folded card. So the number is always what the user finds inside.
- **What happens rises to the top.** An icon or an edge has the most urgent state of its helper and of all below it, at any depth: a call, a failure, news or work. The words at the right, such as **1 needs you**, count the calls of all levels. Otherwise a question from the third level stays unseen until somebody opens two cards. The tooltip names the chat that has the state. The card of a helper in the middle stays plain, because it asks nothing itself, and its own second line leads further down.
- **One press for the chat.** A press anywhere on the row of the owner opens its chat, as in every other row. Only the chevron, the icons, **+5**, the edges and × do something else.
- **Open: a card with cards,** like a project. The one [chevron](../src/chevron.js) on the right of the name folds it.
- **The way back.** The name of the owner stands before the name of the helper, as in **Backend › Retry tests**. A press opens the owner. See [the breadcrumbs](./design-chat.md#where-a-chat-comes-from). The chat of a user has only its name.
- **Give back.** When the user writes to a helper, its answers are for the user, and the core tells the owner nothing. The header then also has the button **Give back**. After a press the owner hears of the stops again, also of the last one.
- **Messages between the chats.** What a helper reports is [a step in the chat of its owner](./design-chat.md#the-chat-and-history). The chat of a helper begins with the same row, **Backend gave the task**, and it is open. A closed helper keeps its name there, but has no arrow. For an agent on another machine the row has the name that the message brought, or else its address.
- **Another owner.** An agent can claim a chat that runs already, and release one. The row moves under the new owner or out of the old one. A helper that the user took out of its owner stays where the user put it.
- **Archive together.** **Archive** in the menu of the owner, or × [while all of them rest](./design-window.md#archive), takes its helpers along, and the message with Undo names their number. **Delete** takes them too, without Undo. If one of them works, both [always ask first](./design-window.md#archive). Undo or a press on the owner in the archive brings all of them back. One helper alone goes to the archive as a chat of its own.
- **Closed by its owner.** An agent closes a helper that it needs no more with `circus agents close`. The chat then leaves the window for good, also from the archive, with the helpers under it. Nothing asks and there is no Undo, because the agent of the helper ended already. A window that was closed meanwhile does it at its next start. If the helper is on the screen, the next tab or the chat of its owner takes its place. The core refuses to close a helper that talks with the user. Its messages stay in the history, and [the search](./search.md#all-chats) finds and opens it.

A chat with its first helper is folded, because a row that the user reads must not grow by itself. Undo brings the chats back asleep. A helper whose owner is open in another window stays out of this window. One without a known owner stands at the top level.

## Forks

A [fork](./chat-menu.md) stands inside its source, in the same card, the same second line and the same stack as a helper. The user decided it on 2027-01-02: a fork is a thread of its chat, and beside the chat nothing showed what belongs together. Before, it stood right below its source, because the user works in both.

- **The source opens for a new fork,** because the user made it and wants to see it. A helper leaves its owner folded.
- **It goes with its source** to the archive, to **Hidden** and back. **Delete** takes it too, and the question names the number of the forks, because they are chats of the user.
- **It works for the user.** So the source does not wait for it, and it has no **Give back** and no task of its source. It can become a [clown](./design-clowns.md#clowns).
- **The user can drag it out.** Then it is a chat of its own, which still names its source at the top. Undo puts it back, but a drag into a chat is not possible. Forks from before this decision stay where they are.
- **When an agent closes the helper that it is a copy of,** the fork stays and moves to the project.

## Terminals of the user

A terminal that the user starts in the side panel of a chat stands under this chat too, after its helpers. It is work of the user beside the agent, and without the row nobody sees that it still runs before the chat and its side panel are open.

- **As a helper.** A folded chat has an icon for it in the second line, or an edge in the stack, and the number counts it. An open card has a row with the name from the side panel, such as **Terminal 2**. The first one leaves the chat folded, and its icon never has a state.
- **A press opens the chat and the terminal,** also when it has no tab.
- **× ends it at once,** as the cross on its tab does. When it does not end, the row stays and a message gives the reason.
- **Only while it runs.** An ended one stays in the side panel with its output, and its row goes.
- **Not the terminals of the agent.** They come and go with its work, so the list would move all the time. They are in the side panel and in the row above the message field.
- **Not under a tab without an agent.** The row of such a tab stands for its terminals already.

The rows come from the list of Circus Core and not from the page of the chat. So they are also there after a restart, before the user opens the chat.

## Folded projects

A folded project has the same second line, with an icon for each of its active chats. Before, its row had only the most urgent state, so the user saw that somebody works there, but not who and how many, and had to unfold the project to open a chat.

- **The next level only.** A chat stands for its helpers, and a project inside is one icon with the most urgent state in it. Hidden and archived chats have no icon.
- **A press on a chat opens it, and the project stays folded.** The icon of the open chat is blue while it is active. A press in that chat and a new start of the window do not unfold the project either. Every other way to a chat, such as the search, still unfolds it.
- **A press on a project inside** unfolds the way to it, because a project has no view of its own.
- **Only the active chats.** A chat has an icon while it works, waits for something, is silent, needs the user, failed or has a result that the user did not read, also when this is true only for one of its helpers. A terminal or another work in the background counts too, because the agent waits for it, but only until the agent says that [its task is done](./design-chat.md#states-of-an-agent). What still runs then, such as a server, is only left there, and would keep the icon of a resting chat for as long as it runs. A chat that rests or sleeps has none: a project keeps many of them for weeks, and they say nothing. So the line comes with the first active chat and goes with the last one, and the list moves by 22 px then. At first all chats had an icon, to keep the list still, but the gray ones hid those that matter.
- **The row itself stays plain,** as the row of an owner does. The light, the motion and the words, such as **1 needs you**, are in the line.
- **Hidden and the archive have no such line,** because what is there is out of the way.
- **Settings → Projects** has **Second line**, the default, and **Name only**, because the line costs 22 px for each project. Then the row has the light of its most urgent chat. There is no stack of cards: it adds only a number to the plain row. The choice is not that of the helpers, because the user can want one without the other. It holds for all windows.
