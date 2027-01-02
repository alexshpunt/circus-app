<!-- Describes: src/panels, src/files, src/built-in/terminals, src/built-in/browser, src/built-in/questions/resources.js, src/sidebar/tab-rows.js -->
# The side panel

Files, browser, terminals, tasks, memory and resources next to the chat.

Ctrl+J opens and closes the side panel. Each chat has a panel of its own, and its tabs come back after a restart. The plus in the row of tabs opens a new tab:

- **Files** shows the files of the project: text, code, Markdown, pictures, films, sounds and web pages.
- **Browser** opens web pages, also those of a local server.
- **Terminal** starts a terminal of the user in the folder of the chat. Its × ends it. While it runs, it also stands under its chat in the sidebar: a press opens it, and × ends it there too.
- Below it stand the terminals that the agent runs in the background, and **Ended terminals** with those that ended. The row above the message field opens them too. To close the tab of such a terminal does not stop it. **Stop** in its last line does.
- A web address in a terminal is a link: a click opens it in Circus, Ctrl+click in the browser of the system, and a right click has both and **Copy link**. The path of a file that exists is a link too: a click opens it in **Files**, at its line, and a right click has its menu. In a program that takes the mouse, only Ctrl+click works. Text that the user selects with the mouse is on the clipboard at once.
- A program in a terminal of the user can send a notification, see the page settings. To hear of the end of a long command: `npm test; printf '\e]9;Tests are over\a'`. It comes only while another window is in front. The bell does nothing.
- **Resources** has all pictures, files, links and questions of this chat.
- **Tasks** shows the tasks of the project and who works on them. **Memory** shows what the agents stored.
- **History** shows the steps of the agent.
- **Usage** shows how full the memory of the model is, and the limits of the agent.

**New tab** at the top of the sidebar or on a project opens a tab without an agent. Its page is only the panel, with the Tasks, Files, Browser, Terminal and Memory of that project. Its row stands in the sidebar with the name of its first view, and **Close** in its menu removes it. A tab in which you opened no view goes by itself when you leave it.

Drag a tab to the side to see two at the same time. Drag the edge of the panel to change its width. Ctrl+Shift+F with the focus in the panel searches all its tabs.
