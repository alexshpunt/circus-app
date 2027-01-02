<!-- Describes: src/settings/agents.js, src/settings/agent-page.js, src/settings/providers.js, src/agents/login-card.js, src/own-agents/settings.js, src/own-agents/form.js, src/settings/limits.js, src/open-session, src/models, src/real/agent-change.js -->
# Agents, models and other machines

Install an agent, log in, see its limits, and work on another machine.

**Settings → All agents** lists the agents that Circus supports and installs them. Each installed agent has a page of its own there, with its version, its login and its options. A change of an option applies to new chats.

Pi and OpenCode work with many providers, and their pages list them with the state of each login. **Add a provider…** opens a list with a search. The user logs in there with **Log in**, which opens the browser, or with **Use an API key…**. The page shows what the login asks, such as a code or a key. The agent keeps the login, and Circus does not. **Log out** removes one provider. Only a computer with a current Circus Core has this list.

Circus can also work with other agents, if they speak ACP, the Agent Client Protocol. **Add an agent…** in **Settings → All agents** opens a list with a search: Gemini CLI, GitHub Copilot, Cursor, Goose, Cline, Qwen Code and many more. **Install** installs one for Circus. **Add** takes the program that is on the computer already. **Website** opens the page of an agent that Circus cannot install: install it from there, and then it has **Add** here. Most of these agents need an account at their maker. The first message shows a card with the logins that the agent offers. If it offers none, log in with its program in a terminal and press **Try again**. For an API key, press **Edit…** and enter it as a variable, such as `GEMINI_API_KEY=…`.

For an agent that is not in the list, press **Enter a command…** and give the command that starts it with ACP, such as `my-agent acp`. Circus starts it once to see if it answers. The added agents are in `~/.circus/agents.json`, which the user can also edit, and below **Added agents** with **Update**, **Edit…** and **Remove…**. An extension can bring an agent too. Some functions of Circus need more than ACP, so an added agent does not have all that Claude Code, Codex, Pi and OpenCode have: for example, it has no scripts and no limits. The chats of a removed agent stay with their messages, and they work again when the user adds the agent again under the same name.

When a chat finds no login, its card says so. **Log in** there starts the login, or for Pi and OpenCode opens their page. The message of the chat waits and goes out after the login.

A chat can go on with another agent, such as Codex when Claude Code reached its limit. Press the button with the name of the agent, left of the model under the message field, and choose one. The button rests while the agent works. The change happens with the next message, so before it the user can still choose the former agent again. If the new agent does not start or needs a login, the message goes back to the field and the former agent still has the chat.

The chat keeps its name, its place, its task and its messages. The line “Codex goes on from here” shows where the new agent begins. It gets what the agent before it had in its context, as far as half of its own context holds it. An agent that was in the chat before remembers its own part and gets only what came after it. Helpers and programs in the background now report to the new agent. Helpers on other machines do not.

The model can change at any time with Ctrl+L.

The tab **Usage** in the side panel shows the limits of the agent, if the agent reports them. When a limit is used up, the chat says until when.

A new chat can also run on another machine that is set up for Circus. Choose the machine before the folder. That machine needs Circus Core too, and its agents have logins of their own. To set up a machine, ask an agent for it.
