<p align="center">
  <img src="./docs/circus.svg" width="270" alt="Circus"><br>
  Run and control coding agents in one window.
</p>

<a href="https://raw.githubusercontent.com/alexshpunt/circus-app/develop/docs/footlights.svg">
  <img src="./docs/footlights.svg" width="100%" alt="Footlights: the tent opens and coding agents perform in the circus ring. Click to replay.">
</a>

Circus works with Codex, Claude Code, Pi and OpenCode. We plan to support any agent that uses the [Agent Client Protocol (ACP)](https://agentclientprotocol.com/).

- **Several chats in one window**, as tabs and next to each other, sorted into projects.
- **The agents work on** when you close the window. They run in [Circus Core](https://github.com/alexshpunt/circus-core), our fork of Herdr Core.
- **You see what an agent did**: the changes as a diff, the commands with their output, and one line about each finished piece of work.
- **Comments on everything**: mark a text or draw on a web page, and the agent gets the exact place.
- **An Inbox** collects the questions of the agents in all chats.
- **Resources** lists the pictures, files, quotes, links and questions of a chat, and exports them.
- **[Creative Studio](https://github.com/alexshpunt/creative-studio)** shows the animations, 3D models, pictures and sounds that agents make as scripts.
- **Extensions** can change everything in the window.

> **This is early work.** Circus started as a prototype and still changes every day. It runs only on Windows, and [parts are missing](#what-is-missing). Do not rely on it for important work yet.

## Install

Circus needs 64-bit Windows on an Intel or AMD processor. It needs no administrator and no WSL.

1. Open PowerShell and run:

   ```powershell
   irm https://github.com/alexshpunt/circus-app/releases/latest/download/install.ps1 | iex
   ```

   This installs Circus and [Circus Core](https://github.com/alexshpunt/circus-core), and puts a shortcut on the desktop. If the WebView2 Runtime of Microsoft is missing, the command downloads it from Microsoft and installs it too. Windows 11 already has it. We did not test the command on a computer without it yet.
2. Start Circus. Without an agent on the computer, a dialog offers Claude Code, Codex, Pi and OpenCode. Press **Install** next to one of them. Its own installer can ask you a question there.
3. Log in. Claude Code and Codex have the button **Log in**. For Pi, run `pi` in a terminal and enter `/login`. For OpenCode, run `opencode auth login`.

**Circus is not signed**, so Windows does not know who made it. If Smart App Control of Windows 11 is on, Windows blocks Circus. The command then says so and installs nothing. If Windows shows "Windows protected your PC", it warns about a program that it does not know. **More info** shows the name of the file and **Run anyway**.

[The page of the releases](https://github.com/alexshpunt/circus-app/releases) tells how to go back to an older version.

### Limits without WSL

- Creative Studio does not work without WSL.
- The view of the changes needs [Git for Windows](https://git-scm.com/downloads/win).
- There is no build for Windows on ARM, for macOS or for Linux.
- We tested a whole chat without WSL with Pi and OpenCode. With Claude Code and Codex we tested the installation and the request for the login, but no answer yet.

### With WSL

If your projects and agents are in WSL, build Circus there. It then starts the agents in WSL.

1. Install [Circus Core](https://github.com/alexshpunt/circus-core) in WSL. Its command `hc` must be on the `PATH` of your login shell.

   ```sh
   curl -fsSL https://github.com/alexshpunt/circus-core/releases/latest/download/fork-install.sh | sh
   ```

2. Install the agents in WSL and sign in to them. Circus uses their own settings.
3. In Windows, install the x64 .NET 10 Desktop Runtime and the WebView2 Runtime.
4. In WSL, install the .NET 10 SDK, `jq`, Python 3 with Pillow, and Node.js 24 at `/usr/bin/node`.
5. Clone this repository in WSL and run `bash windows/install.sh stable` in it. The script builds the last finished version and puts the shortcut **Circus** on the desktop. The app follows the branch `main` and [updates itself](#updates).

### Circus Dev

To work on Circus, run `bash windows/install.sh` without `stable`. This installs a second app, **Circus Dev**, which gets each commit of your checkout as an update. Its tent and its headers are teal. Both apps can run at the same time and show the same projects and chats. So when a commit breaks Circus Dev, open Circus and go on in the same chat.

To use Circus Dev with another checkout, run the script there.

### Circus Prototype

To look at the interface without real agents, run `bash windows/install.sh prototype`. **Circus Prototype** opens each state of the program from a list: each message, error, menu and page. Its agents are simulated, and its tent is orange. It follows `develop` and loads each new page by itself. See [the states](./docs/states.md).

## Use

Open a new chat, choose the folder, the agent, the model and the level, and send a message. The agents run commands and change files on your computer, and each message costs tokens. The next new chat starts with the same choices.

- **During the work**, Enter sends a message into the current turn. With Pi and OpenCode, Alt+Enter waits for the end of the turn.
- **Archive** in the menu of the right button on a chat stops the agent and moves the chat to the archive. A chat that rests also has × for it. A closed tab stops nothing.
- **Ctrl+J** opens the side panel with History, files, the browser and the draft. **Ctrl+Shift+P** opens all commands, and **Ctrl+,** opens the settings.
- **The right button** has a menu on a chat, a project, a tab, a link, a file and a picture.
- A model that you choose for Pi also becomes the default of Pi itself, as in its own interface.
- A picture over 1 MB goes to the agent as a JPEG of at most 2,000 pixels on the longer side.

### Open a session from before

A session that started in a terminal can go on in Circus.

1. Close it in the other program. Two programs that write one session split it. Circus warns you only about Pi in a terminal of Circus Core.
2. Open a new chat, and choose the agent and the folder of the session.
3. Press **Open Session…** next to the folder, or Ctrl+O. The session continues in this chat.

To continue the session in the other program, first choose **Archive** or **Sleep** in the menu of the chat in Circus.

Circus keeps [its own history](https://github.com/alexshpunt/circus-core/blob/master/crates/agent-host/README.md#history) of each chat. So a message stays in the chat after the agent compacts or forgets it.

### Agents on another machine

The start screen lists this computer and the machines of `hc machine ls`. Choose one, then a folder on it. The other machine needs Circus Core too. If its version is too old, run `hc machine update <name>`.

### Updates

Circus looks for a new release at its start and then each hour. A release comes at most once a night. Circus downloads it, and then the button **Update** appears in the title bar. Nothing changes in an open window before you press it.

- **Click the button** to restart into the new version. If this loses something, such as the files of a draft, Circus asks first. The agents work on.
- **Without a click**, the update comes when you start Circus the next time.
- **Settings → Updates** shows the versions and the last error.

If the new version does not start, the previous one comes back. Circus is in `%LOCALAPPDATA%\Programs\Circus`.

When Circus needs a newer Circus Core, it runs `hc update` itself. Your terminals survive this.

**A Circus that you built** has no releases. It looks for a new version of `main` every minute, and Circus Dev sees each new commit of its checkout. The button is the same, but a new interface loads without a restart. This Circus is in `%LOCALAPPDATA%\CircusStable` and Circus Dev in `%LOCALAPPDATA%\Circus`. Next to each folder is one with the packages, such as `CircusStable.feed`. The log of the last build is `~/.cache/circus/publish-CircusStable.log` or `publish-Circus.log`.

## What is missing

- Changes, dictation and calls. The [prototype](./docs/prototype.md) simulates them.
- Views for PDF, Office files and 3D models. **Files** shows text, code, Markdown, pictures, films, sounds and HTML.
- Plans of an agent, and files other than pictures in a message.
- Your own programs open only files of this computer. A file on another machine opens in **Files**.
- Versions for macOS and Linux, and a dark theme.

## Documentation

| Page | Content |
| --- | --- |
| [Design](./docs/design.md) | The principles of the interface with their reasons |
| [Architecture](./docs/architecture.md) | The parts, and why they are split this way |
| [Extensions](./docs/extensions.md) | How an extension changes the window |
| [Prototype](./docs/prototype.md) | Try the interface in a browser, without agents |
| [States](./docs/states.md) | Every state of the program in one list, and how to add one |
| [Development](./docs/development.md) | Build, checks, UI kit and the map |
| [Where the code is](./docs/source-map.md) | The files of each part |

## License

Circus has the [Apache License 2.0](./LICENSE). The bundled libraries and icons keep their own licenses, see [the notices](./THIRD-PARTY-NOTICES.md).
