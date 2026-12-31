<!-- Describes: src/sidebar/private.js, src/settings/history.js, src/speech, src/memory, src/tasks, src/mcp -->
# Data and privacy

Where chats, memory and recordings are, what leaves the computer, and how to delete it.

Circus keeps the chats, the tasks, the memory and the recordings on the computer where the agent runs. It has no account and no server of its own.

What leaves the computer:

- The conversation goes to the provider of the model of each agent, as it does without Circus.
- Small jobs, such as the summary lines, also go to a model.
- If the user chose a model in **Settings → Memory**, each message of the user, the answer before it and up to 100 summaries of records go to it. While the switch there or in the chat is off, nothing goes to it.
- Recordings and spoken texts go to a voice service only if the user chose one. The models on this computer send nothing.
- Tasks go to Linear only if the copy is on.
- The scripts of the agents send data to the MCP servers that the user added. Their logins and secrets stay on the computer where the agents run.
- A web search goes to its service, and the browser loads the pages that are open in it.

A private project closes its chats and its memory to agents outside of it, and its tasks do not go to Linear. It does not hide the project from the provider of its own agents, and it is no wall: an agent can still open the files on the disk. Every other agent can read the chat of a clown, so what a clown writes there about a private project is not private any more.

To remove a chat for good, delete it and then press **Delete history** in **Settings → History**. This stays: the own copy of the agent, tasks and memory that came from the chat, changed files, and for some hours a technical log.
