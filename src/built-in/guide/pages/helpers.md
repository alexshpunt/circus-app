<!-- Describes: src/sidebar/helpers.js, src/sidebar/own-terminals.js, src/settings/helpers.js, src/panels/origin.js, src/built-in/workflow -->
# Helpers

An agent starts other agents for parts of its work, and the user sees them below its chat.

An agent can start other agents. Such a helper is a chat below the chat that started it. Ask for it in words, such as “Start two helpers, one for the tests and one for the texts”.

- The icons under the name of a chat are its helpers, and after them the terminals that the user started in it. A press opens one.
- The name of the chat that started a helper stands before the name of the helper, at the top. A press opens it. A fork shows its source there in the same way, with the icon of Fork.
- The user can read a helper and write to it. After that its answers are for the user. **Give back** returns it to the agent that started it.
- An agent closes a helper that it does not need any more. The search still finds its chat.
- A fork stands inside its source too, but it works for the user. Drag it out to make it a chat of its own.
- **Archive** and **Delete** of a chat take its helpers and forks along.

**Settings → Workflow** has kinds of helpers: when to use one, and with which agent, model and level. The agents choose from this list. **Settings → Helpers** changes how helpers look in the sidebar.
