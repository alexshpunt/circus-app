<!-- Describes: src/built-in/guide/package.json, src/built-in/web-search, src/built-in/browser -->
# What to ask an agent for

Things that each agent in Circus can do, with example sentences.

The user only says what is needed, in any chat:

- Old chats: “Find the chat where we chose the database, and tell me why.”
- Other agents: “Ask the agent t7 if its tests are done.” or “Start a helper for the translation.”
- Pictures, charts and small pages in the answer: “Show me this as a chart.”
- The Windows desktop: “Open the calculator and check this sum.” The agent can click, type and take screenshots.
- Web pages: “Open our page and try the login.”
- The browser that the user has open, with its logins: “Look at the orders in my Chrome.” It works with Chrome and Edge on Windows. The user turns on remote debugging in the browser one time, on the page `chrome://inspect/#remote-debugging`, and presses **Allow** for each connection.
- The web: “Search for the newest version and what changed.”
- GitHub: “Why did the last build fail?” It needs a login for GitHub.
- Linear: “Show my open tasks in Linear.” It needs a connection to Linear.
- Another machine: “Run the tests on the other machine.” The machine must be set up.
- The settings of Circus: “Turn the archive off.” See the page settings.
- Memory: “Remember that we release on Mondays.”
- Work later: a clown can do it by a schedule. See the page clowns.
- Animations, 3D models and sounds: see the page creative-studio.

An agent uses the real files, programs and logins of the user. To be safe, say what it must not touch.
