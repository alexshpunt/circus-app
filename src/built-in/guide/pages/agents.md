<!-- Describes: src/settings/agents.js, src/settings/agent-page.js, src/settings/providers.js, src/agents/login-card.js, src/settings/limits.js, src/open-session, src/models -->
# Agents, models and other machines

Install an agent, log in, see its limits, and work on another machine.

**Settings → All agents** lists the agents that Circus supports and installs them. Each installed agent has a page of its own there, with its version, its login and its options. A change of an option applies to new chats.

Pi and OpenCode work with many providers, and their pages list them with the state of each login. **Add a provider…** opens a list with a search. The user logs in there with **Log in**, which opens the browser, or with **Use an API key…**. The page shows what the login asks, such as a code or a key. The agent keeps the login, and Circus does not. **Log out** removes one provider. Only a computer with a current Circus Core has this list.

When a chat finds no login, its card says so. **Log in** there starts the login, or for Pi and OpenCode opens their page. The message of the chat waits and goes out after the login.

The agent of a chat cannot change. To use another agent, open a new chat. Only a clown can go on with another agent in its chat, see the page clowns. The model can change at any time with Ctrl+L.

The tab **Usage** in the side panel shows the limits of the agent, if the agent reports them. When a limit is used up, the chat says until when.

A new chat can also run on another machine that is set up for Circus. Choose the machine before the folder. That machine needs Circus Core too, and its agents have logins of their own. To set up a machine, ask an agent for it.
