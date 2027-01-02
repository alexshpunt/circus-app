<!-- Describes: src/sidebar/notifications.js, src/sidebar/feedback.js, src/sidebar/feedback-diagnostics.js, src/sidebar/feedback-files.js, src/settings, src/themes, src/mcp, src/built-in -->
# Settings

Which page of the settings has what.

**Settings** is above **Feedback** at the bottom of the sidebar. Ctrl+, opens it too. A change applies at once unless the form has a **Save** or **Apply** button.

**Feedback** opens three choices. Write one message. The first nonempty line becomes the title. The remaining lines become the body. **Report a bug** opens an issue. **Suggest an idea** and **Share other feedback** open text-only Discussions.

**Open on GitHub** opens a draft in your browser. Only your message goes into the draft. Check it and post it yourself. The post is public. GitHub assigns the number when you post. If the browser does not open, press **Try again**.

After an internal error or at the first start after a recorded crash, Circus can offer a report. The **Error** group shows a version, component and error code, not your chat or the exception text.

In **Report a bug**, open **Local diagnostics**. By default, Circus keeps a short local log and saves recent events on an error. **Start recording** starts a separate log. Repeat the problem, then press **Stop recording**. **Open log folder** shows the local files. **Save local crash dumps** is off by default. A dump of the Windows app can contain secrets. It stays local and is never part of a report.

**Turn off all telemetry** stops collection in every window, also after a restart. This stops recording, system details, crash notes and dumps. Existing files stay on this computer. You can still write a report and add pictures.

To attach files to an issue:

1. Paste a picture with Ctrl+V, drop it in the message or press **+**. Use PNG, JPEG or WebP. Press a thumbnail to check for private text. The cross removes the picture.
2. All available details start checked. Open **Log** or **System** to review them. Clear a field or a whole group to leave it out. **Refresh preview** in **Local diagnostics** brings in later events.
3. **Open on GitHub** also saves your message, checked details and pictures in a ZIP in Downloads. With no pictures or checked details, Circus skips the ZIP. If it exceeds 25 MB, remove items and try again.
4. Feedback stays open. Drag the ZIP into the issue or use **Show in folder** and drag it from there. GitHub uploads it on drop. Anyone with the link can read it before you post. Closing the draft does not undo the upload.

**Search settings…** over the sections finds a section, a heading, a field or words of a page. Ctrl+F goes there. The list keeps the sections that have the words, with up to five places below each. A press on a place opens its page, scrolls to it and marks it for a moment. Enter opens the first place, and Esc clears the field.

Inside a section, **Back** or Esc goes back one step. To go farther, press a name at the top. For example, from **All agents → Codex → Tools**, press **All agents** to go straight to the list. Leaving a form this way discards unsaved edits. At the top level, **Back** returns to the chats.

The user can also ask an agent in any chat: “Turn the archive off” or “Make the text in the terminals larger.” The chat shows the change with **Undo**. An agent can change the theme, the archive, the helpers and projects in the sidebar, the moving figure of a clown, the questions, the notifications and their sound, the width of the text, the limits, the work summaries, the records that come with each message, the terminals and the extensions. The user changes all others, such as private projects, passwords and keys.

- **All agents**: install agents, log in, and their options.
- **Instructions**: write the rules for every agent and helper in Circus, including those on other machines. The field starts empty. Press **Save**, and each chat gets the change with its next message. To remove the rules, clear the field and save. The list of changes below the field brings a former text back. Rules for only one project are in **Settings → Projects**. This does not change any `AGENTS.md` file.
- **Archive**: turn the archive on or off.
- **Helpers** and **Projects**: how they look in the sidebar.
- **Shortcuts**: change, disable or reset the keys of a command or the clicks for comments. See the page shortcuts.
- **Tips**: turn the tips off or on, all of them or one. See the page shortcuts.
- **Questions**: which questions Circus asks. Turn offers to report a bug on or off here. **Feedback** stays available either way.
- **Notifications**: a notification of Windows and a sound when an agent needs the user or failed while another window is in front. Each has a switch, and **Listen** plays the sound. A press on the notification opens the chat. A program in a terminal of the user can send one too: `printf '\e]9;Build is done\a'` after a long command does it. **Tell also when an agent finished its task** is off at first. If no notification comes, look at “Do not disturb” and at the notifications of Circus in the settings of Windows.
- **Extensions**: turn the parts of Circus on and off.
- **History**: deleted chats.
- **Clowns**: show a clown as a moving figure in its chat.
- **Limits**: show the limits of the provider in chats with Pi and OpenCode.
- **Memory**: which model picks records for each message of the user, and a switch for it.
- **Linear**: how often changed tasks go to Linear, the last round and what waits. Only with a project in Linear.
- **Work summaries**: the short line above the finished steps of an agent.
- **Tools**: scripts of the agents.
- **MCP servers**: one list of servers for the scripts of all agents. See below.
- **Voice messages** and **Spoken messages**: speech to text, and the voices of the agents.
- **Themes**: the style, mode, palette and accent of all windows, and the colors of code and terminals.
- **Terminals**: the font, the size, the line height, the width of the letters and who types. Their colors are in **Themes**.
- **Passwords**: the passwords of the built-in browser.
- **GIFs** and **Web search**: the services and their keys.
- **Workflow**: the kinds of helpers.
- **Export**: the folder for saved files.
- **Updates**: the version and the last error.

A setting that is only for one chat is under the three dots in the head of that chat. A page is not there while its extension is off.

## Themes

In **Settings → Themes**, choose **Circus**, **Minimal** or **Terminal**, **Light** or **Dark**, and a palette. Circus has color icons, raised buttons and a background that changes gradually to the sidebar color in both modes. Minimal has a white or near black page, icons in plain colors and compact flat buttons. In the sidebar, a thin line shows the chats of a project, and a sign at the end of a row shows the state of its agent. The time of a message has no seconds there; point at it to see them. The buttons of older messages appear when you point at the message. Terminal looks like a console: one monospaced font, thin lines, the chosen row in reverse and states as letters. Your messages stand on the right after `❯`. With Terminal, **Screen** has **Old monitor**, which adds the lines and the glow of an old tube. **Icons** changes the icons alone: **Relief** has light and depth, **Flat** has plain colors, and **Line** has thin gray lines. **Nerd Fonts**, **Unicode** and **Pixel** show characters, and you do not need to install a font. Terminal has Nerd Fonts at first. With lines and characters, the emoji in the picker and reactions have no color. **State of an agent** chooses between **Signs** and **Motion**, in which the icon of the agent plays. **As the style** makes both follow again. Your uploaded pictures, the logos of most agents and emoji in messages stay the same. Paper in Dark mode uses Gruvbox colors, also for code. Code has colors in each theme, in about 190 languages. The first accent choice uses the color of the palette. The rainbow opens a color picker. The examples show the changes. **Cancel** clears the preview. **Apply** changes all windows.

**Palette** has **Paper**, **Mist**, **Sage** and **Graphite** of Circus and popular palettes of code editors: Ayu, Catppuccin, Dracula, Everforest, GitHub, Gruvbox, Kanagawa, Monokai Pro, Night Owl, Nord, One, Palenight, Rosé Pine, Solarized and Tokyo Night. Each one has a light and a dark side, and colors the window, the code and the terminals together. To give code or terminals another palette, choose it in **Code** or **Terminal**. **As the palette** makes them follow again. **Terminal mode** keeps the terminals light or dark, also when the window is not. Weak colors of a palette are a little stronger in the text and the code of Circus. The terminals have the original ones.

To keep a combination, type a new name in **Save as** before you apply it. Choose it later under **Saved theme**. **Previous** previews the last choice. **Default** previews Circus, Light, Paper and the automatic accent. Press **Apply** to return to either one.

**Export** saves the preview as a JSON file. **Import** previews a file. For example, `{"style":"Circus","radius":4,"mascots":"Minimal"}` changes only the corners, the tent icon, the two faces and the moving clown. A file needs a base `style`. It can also set `mode`, `palette`, `accent` (Auto or #rrggbb), `code` and `terminals` (Auto or the name of a palette), `terminalMode` (Auto, Light or Dark), `icons` (Auto, Relief, Flat, Line, Nerd, Unicode or Pixel), `status` (Auto, Signs or Motion), `screen` (Clean or CRT, only with Terminal), `radius` (0 to 16 pixels), `mascots` (Circus, Minimal or Terminal), `typography` (Classic, System, Light, which has thinner names, or Mono), `spacing` (Regular or Compact), `success` and `error` (#rrggbb). Do not put CSS or scripts in a file.

An agent can use `circus settings set theme.mode Dark` for one change, and `theme.palette`, `theme.code`, `theme.terminals`, `theme.terminal-mode`, `theme.icons`, `theme.status` and `theme.screen` in the same way. To match a reference, read `circus settings theme.preset`, edit the fields and apply the result, for example `circus settings set theme.preset '{"style":"Minimal","palette":"Mist","accent":"#2573bc"}'`. A saved name also works in place of the JSON.

## MCP servers

The list is for agents that work with scripts, see **Tools**: Claude Code, Codex and OpenCode, on Linux or WSL. Pi and agents without scripts do not use it.

- **Add a server…** takes an address or a command. The button next to it copies servers from the settings of Claude Code, Codex and OpenCode, without their logins. Those settings do not change.
- **Log in** opens the browser. One login is enough for all agents, and it stays after a restart.
- A press on the name of a server shows its tools, its secrets, **Log out** and **Remove**. The check boxes turn the server or single tools off. Scripts do not ask before they call a tool.
- A script sees a change at once. An agent that has the same server in its own settings leaves out its own copy from its next start.
