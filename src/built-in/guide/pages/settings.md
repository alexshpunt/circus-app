<!-- Describes: src/settings, src/mcp, src/built-in -->
# Settings

Which page of the settings has what.

**Settings** is the last row of the sidebar. Ctrl+, opens it too. A change applies at once unless the form has a **Save** button.

**Search settings…** over the sections finds a section, a heading, a field or words of a page. Ctrl+F goes there. The list keeps the sections that have the words, with up to five places below each. A press on a place opens its page, scrolls to it and marks it for a moment. Enter opens the first place, and Esc clears the field.

Inside a section, **Back** or Esc goes back one step. To go farther, press a name at the top. For example, from **All agents → Codex → Tools**, press **All agents** to go straight to the list. Leaving a form this way discards unsaved edits. At the top level, **Back** returns to the chats.

The user can also ask an agent in any chat: “Turn the archive off” or “Make the text in the terminals larger.” The chat shows the change with **Undo**. An agent can change the archive, the helpers and projects in the sidebar, the moving figure of a clown, the questions, the width of the text, the limits, the work summaries, the records that come with each message, the terminals and the extensions. The user changes all others, such as private projects, passwords and keys.

- **All agents**: install agents, log in, and their options.
- **Archive**: turn the archive on or off.
- **Helpers** and **Projects**: how they look in the sidebar.
- **Questions**: which questions Circus asks.
- **Extensions**: turn the parts of Circus on and off.
- **History**: deleted chats.
- **Clowns**: show a clown as a moving figure in its chat.
- **Limits**: show the limits of the provider in chats with Pi.
- **Memory**: which model picks records for each message of the user, a switch for it, and which projects can read the personal part.
- **Linear**: how often changed tasks go to Linear, the last round and what waits. Only with a project in Linear.
- **Work summaries**: the short line above the finished steps of an agent.
- **Tools**: scripts of the agents.
- **MCP servers**: one list of servers for the scripts of all agents. See below.
- **Voice messages** and **Spoken messages**: speech to text, and the voices of the agents.
- **Terminals**: the font and the colors.
- **Passwords**: the passwords of the built-in browser.
- **GIFs** and **Web search**: the services and their keys.
- **Workflow**: the kinds of helpers.
- **Export**: the folder for saved files.
- **Updates**: the version and the last error.

The window has no dark theme. A setting that is only for one chat is under the three dots in the head of that chat. A page is not there while its extension is off.

## MCP servers

The list is for agents that work with scripts, see **Tools**: Claude Code, Codex and OpenCode, on Linux or WSL. Pi and agents without scripts do not use it.

- **Add a server…** takes an address or a command. The button next to it copies servers from the settings of Claude Code, Codex and OpenCode, without their logins. Those settings do not change.
- **Log in** opens the browser. One login is enough for all agents, and it stays after a restart.
- A press on the name of a server shows its tools, its secrets, **Log out** and **Remove**. The check boxes turn the server or single tools off. Scripts do not ask before they call a tool.
- A script sees a change at once. An agent that has the same server in its own settings leaves out its own copy from its next start.
