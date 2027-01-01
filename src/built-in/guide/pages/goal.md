<!-- Describes: src/built-in/goal -->
# The goal of a chat

Agree with an agent what its chat is for, and see that it keeps working towards it.

An agent proposes a goal when it understands what you want: a title and what the work is for. The card stands in the chat, and a line above the message field says that it waits for you. The goal is active only after you press **Confirm**. **Reject** refuses it. Neither wakes the agent.

You can write a comment on the card. The agent gets it at once, also with **Confirm** or **Reject**. **Send comment** sends it without a decision.

A goal is **finite** when it is reached at some point, such as a feature or a fix. The agent tells when it finished it, or when it cannot reach it without you. A **standing** goal has no end: it is a direction for the whole chat.

When the agent stops after a message of yours or after your **Confirm**, it gets one goal check and goes on if there is more to do. No check comes after you stop the agent, or while a proposal waits for you.

The line above the message field shows the active goal. A press on it goes to the card, and its cross clears the goal. A new proposal replaces the goal only after you confirm it.

The goal checks need a current Circus Core.
