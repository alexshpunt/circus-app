<p align="center">
  <img src="./docs/circus.svg" width="270" alt="Circus"><br>
  Run coding agents together. Extend the workspace with JavaScript.
</p>

<a href="https://raw.githubusercontent.com/alexshpunt/circus-app/develop/docs/footlights.svg">
  <img src="./docs/footlights.svg" width="100%" alt="Footlights: the tent opens and coding agents perform in the circus ring. Click to replay.">
</a>

**Give one agent a bug, another the tests, and a third the review.** Circus brings Codex, Claude Code, Pi and OpenCode into one Windows app. Follow their work side by side, answer questions in one Inbox, and close the window without stopping the agents.

<p align="center">
  <a href="https://alexshpunt.github.io/circus-app/"><img src="./docs/try-circus.svg" width="184" alt="Try Circus in your browser"></a>
</p>

**A customer clicks Pay twice. Does the shop charge them twice?** Watch the agents investigate, or take control at any time. Answer Pi’s question, open the test or ask about a lost receipt. The demo runs in your browser with sample files and scripted replies. No installation or account needed.

**Make Circus your own.** The comment tool is a JavaScript extension. Turn it off in **Settings → Extensions**, or write your own without rebuilding Circus.

[Install on Windows](#install) · [Meet the agents](#agents-and-orchestration) · [Explore the features](#feature-map) · [Write an extension](#write-an-extension) · [Read the guide](./src/built-in/guide/pages)

> **Early development.** This page describes the code on this branch. The [latest release](https://github.com/alexshpunt/circus-app/releases/latest) can be behind it. Check the [current limits](#what-is-missing) before you rely on Circus for important work.

## Agents and orchestration

[Circus Core](https://github.com/alexshpunt/circus-core) is our [fork](https://github.com/alexshpunt/circus-core/blob/develop/docs/FORK.md) of [Herdr Core](https://github.com/herdrdev/herdr-core). It keeps Herdr's persistent terminals and adds an agent host, recovery commands and extensions for the command line. The host runs the agents. The window lets you direct them.

- **Delegate across agents.** A Pi chat can start a Codex helper. Open the helper under its parent, write to it to take over, then press **Give back** to return control. Agents can also read and message other chats by address.
- **Leave and come back.** Close the window while the agents work. When you return, the sidebar shows who finished, failed or needs you. The host keeps the full chat history even after a model replaces old messages with a summary.
- **Work on another machine.** Choose a machine and folder when you start a chat. The agent runs there with its files and tools. You work in the same window.

The app and host use [Agent Client Protocol (ACP) v2 with Circus additions](https://github.com/alexshpunt/circus-core/blob/develop/crates/agent-host/protocol/README.md). The host connects to each agent in its own way:

| Agent | How the host connects |
| --- | --- |
| Codex | ACP v2 through `codex-acp` |
| Claude Code | ACP v2 through `claude-agent-acp` |
| Pi | Pi's RPC mode (`pi --mode rpc`) |
| OpenCode | ACP v1 through `opencode acp` |

We want to support any ACP agent. **Today the host supports these four.** You can put your own Codex or Claude Code adapter on `PATH`. Adding a fifth agent still requires changes to Circus. A JavaScript extension cannot register one.

## Feature map

### What stays in the app

These features remain available when you turn off all interface extensions. You can still add to them. For example, an extension can teach **Files** to open a new file format.

| Area | What you can do |
| --- | --- |
| Projects and windows | Nest projects, set default folders, drag chats between projects, split tabs and work in several windows. Each chat remembers its side panel. |
| Chats | Resume a terminal session, fork from an answer, restart or put an agent to sleep. Hide, archive and restore chats. Search across chats and export to Markdown, HTML or JSON. |
| Messages | Save drafts, drop files, paste pictures, add prompts and skills. Steer a running agent or queue a follow-up where supported. Edit a sent message to rewind the chat, not the files on disk. |
| Answers and files | Open a code quote at its source. Read Markdown, play audio and video, inspect images and run a live HTML example in an answer. Browse files on local and remote machines. |
| Review | Inspect commands, output, work summaries and plans that agents report. **Changes** shows the Git diff since the last commit, including edits by other people and agents. |
| Models and usage | Install agents, sign in, choose a model and reasoning level, inspect context and compact it. See costs and account limits when available. |
| Tasks | Start a chat from a task, track steps, group tasks into epics and milestones, filter the list and explore dependencies on a graph. Optionally copy tasks to Linear. |
| Memory | Share decisions within a project or across projects. Search records, remove them or choose a model to find relevant records for each message. |
| [Clowns](./src/built-in/guide/pages/clowns.md) | Give a long-lived assistant a name and a chat of its own. Unlike an ordinary chat, a clown can change agents. |
| Agent tools | Ask agents to use GitHub, Linear, web search, a browser or the Windows desktop. Some tools need an account. On Linux and WSL, scripts for Codex, Claude Code and OpenCode can also use shared MCP servers. |

**Private projects** hide chats and memory from outside agents through Circus and exclude tasks from the Linear copy. They do not block access to files on disk or hide messages from the model provider. See [where your data goes](./src/built-in/guide/pages/data.md).

### What you can switch on and off

Circus enables all [13 built-in extensions](./src/built-in/index.json) by default. Choose which ones to keep in **Settings → Extensions**. The interface changes without a restart. An agent may need a new session to pick up changed instructions.

| Area | Extension | What it adds |
| --- | --- | --- |
| Feedback | [Annotations](./src/built-in/annotations) | Comment on text or terminal output. Draw on pictures and web pages. The agent sees the exact place you marked. |
| Feedback | [Questions, Inbox and Resources](./src/built-in/questions) | Answer forms in the chat. Let an agent continue while a question waits in the Inbox. Find and export files, pictures, links, quotes and questions. |
| Feedback | [Voice messages and speech](./src/built-in/voice) | Dictate a message, hear replies or have a voice conversation. Choose local models or a voice service. |
| Feedback | [Emoji and GIFs](./src/built-in/emoji) | You and the agent can react to messages and send GIFs. |
| Workspace | [Browser](./src/built-in/browser) | Open sites and local previews in tabs next to a chat and save logins. |
| Workspace | [Terminals](./src/built-in/terminals) | Watch output, stop background jobs or open your own terminal. Turning off the tab does not turn off Core's terminals. |
| Workspace | [Creative Studio](./src/built-in/creative-studio) | Open scripts as animations, 3D models, pictures and sounds in **Files → Assets**. Inspect layers and tracks. Requires a local project and WSL. |
| Delegation | [Goal](./src/built-in/goal) | Agree with an agent what its chat is for. After you confirm the goal, the agent checks it after it stops. |
| Delegation | [Workflow](./src/built-in/workflow) | Define when to use a helper and which agent, model and reasoning level to use. |
| Delegation | [Clown routines](./src/built-in/clown-routines) | Schedule recurring work for a clown and read the results. The computer must be on. |
| Setup | [Settings by agents](./src/built-in/settings) | Ask an agent to change supported settings, such as the terminal font size. Press **Undo** in the chat to reverse the change. |
| Setup | [Web search](./src/built-in/web-search) | Choose search services and enter keys. The search commands themselves live in Core. |
| Setup | [Guide for agents](./src/built-in/guide) | Teach agents what they can show in a reply and give them the user guide through `circus guide`. |

### What you can build

- **In a chat:** render a new kind of answer block, put controls below messages, add a side tab or a file viewer, and use the same comments and UI kit as the built-in tools.
- **Across chats:** add a page to the sidebar, share state between chats, or add a settings page. A window script can start a local server. Chat scripts can share a SQLite database across windows.
- **Between extensions:** one extension can store a result with `chat.addEntry`. Another can listen for `entries` and read it with `chat.entries`. Extensions also work together through the UI. For example, [Creative Studio](https://github.com/alexshpunt/creative-studio) supplies a viewer in **Files** and **Annotations** lets you mark what you see there.
- **For agents:** add instructions with `circus.instructions`. To add a command that works even with the window closed, write a [TypeScript extension for Core](https://github.com/alexshpunt/circus-core/blob/develop/docs/extensions.md) in `~/.circus/extensions/<name>/core.ts`. Even `circus agents start` comes from a Core extension. Extensions that add only Core commands have no switch in the window.

## Write an extension

If you write extensions for Pi, the pattern will look familiar: export a function and register what it adds. Circus finds packages through Pi's package list, but gives the function its own [JavaScript API](./docs/extensions.md).

For example, make a test report that shows only the first line until you expand it. Put these two files in a folder named `test-report`.

**`package.json`**

```json
{
  "name": "test-report",
  "circus": {
    "name": "test-report",
    "extensions": ["./index.js"]
  }
}
```

**`index.js`**

```js
export default function (circus) {
  circus.addBlock("test-report", (box, { source }) => {
    const [title, ...lines] = source.trim().split("\n");
    const report = document.createElement("details");
    const summary = document.createElement("summary");
    const log = document.createElement("pre");
    summary.textContent = title;
    log.textContent = lines.join("\n");
    report.append(summary, log);
    box.replaceChildren(report);
  });
}
```

Add the absolute path of the folder to the `packages` array in `~/.pi/agent/settings.json`. Keep any existing entries. Start Circus and ask an agent to reply with this fenced block:

````markdown
```test-report
1 of 24 tests failed
checkout.test.js:42
Expected the button to fit on a 360 px screen.
```
````

Expand the report to see the failure. Turn the extension off to see an ordinary code block again.

**Extension switches apply to all projects on the same host.** The package list can point to a local folder or to packages installed by Pi from npm or Git. A local folder does not mean “only in this project”. Circus does not automatically load extensions from a repository you open.

Only install code you trust. Extensions are not sandboxed, and the API can change. See the [extension guide](./docs/extensions.md) and [working examples](./src/built-in).

## Install

Circus needs 64-bit Windows on an Intel or AMD processor. It needs no administrator and no WSL.

1. Open PowerShell and run:

   ```powershell
   irm https://github.com/alexshpunt/circus-app/releases/latest/download/install.ps1 | iex
   ```

   This installs Circus and [Circus Core](https://github.com/alexshpunt/circus-core), and puts a shortcut on the desktop. If one of them does not download, the command installs neither. If the WebView2 Runtime of Microsoft is missing, the command downloads it from Microsoft and installs it too. Windows 11 already has it. We did not test the command on a computer without it yet.
2. Start Circus. Without an agent on the computer, a dialog offers Claude Code, Codex, Pi and OpenCode. Press **Install** next to one of them. Its own installer can ask you a question there.
3. Log in. Claude Code and Codex have the button **Log in**. For Pi, run `pi` in a terminal and enter `/login`. For OpenCode, run `opencode auth login`.

**Circus is not signed**, so Windows does not know who made it. If Smart App Control of Windows 11 is on, Windows blocks Circus. The command then says so and installs nothing. If Windows shows "Windows protected your PC", it warns about a program that it does not know. **More info** shows the name of the file and **Run anyway**.

[The page of the releases](https://github.com/alexshpunt/circus-app/releases) tells how to go back to an older version.

### In a browser

Circus also runs without the app, on Windows, in WSL and on Linux (x86-64). It needs Node.js 22 or later:

```sh
npx circus-app@latest
```

This starts a server on your computer and opens Circus in the browser. The first start installs Circus Core. `npx circus-app@latest shortcut` makes a shortcut, and `npx circus-app@latest phone` opens Circus on a phone in your Tailscale network. [The guide](./src/built-in/guide/pages/start.md#circus-in-a-browser) has the details.

### Limits without WSL

- Creative Studio does not work without WSL.
- The view of the changes needs [Git for Windows](https://git-scm.com/downloads/win).
- There is no app for Windows on ARM, for macOS or for Linux. On Linux (x86-64), use Circus [in a browser](#in-a-browser).
- We tested a whole chat without WSL with Pi and OpenCode. With Claude Code and Codex we tested the installation and the request for the login, but no answer yet.

### With WSL

If your projects and agents are in WSL, build Circus there. It then starts the agents in WSL.

1. Install [Circus Core](https://github.com/alexshpunt/circus-core) in WSL. Its program `circus-core` must be on the `PATH` of your login shell.

   ```sh
   curl -fsSL https://github.com/alexshpunt/circus-core/releases/latest/download/fork-install.sh | sh
   ```

2. Install the agents in WSL and sign in to them. Circus uses their own settings.
3. In Windows, install the x64 .NET 10 Desktop Runtime and the WebView2 Runtime.
4. In WSL, install the .NET 10 SDK, `jq`, Python 3 with Pillow, and Node.js 24 at `/usr/bin/node`.
5. Clone this repository in WSL and run `bash windows/install.sh stable` in it. The script builds the last finished version and puts the shortcut **Circus** on the desktop. The app follows the branch `main` and [updates itself](#updates).

### Circus Dev

To work on Circus, run `bash windows/install.sh` without `stable`. This installs a second app, **Circus Dev**, which gets each commit of your checkout as an update. It looks like Circus, but its icon has the plate **DEV** and its header says **Circus Dev**. Both apps can run at the same time and show the same projects and chats. So when a commit breaks Circus Dev, open Circus and go on in the same chat.

To use Circus Dev with another checkout, run the script there.

### Circus Prototype

To look at the interface without real agents, run `bash windows/install.sh prototype`. **Circus Prototype** opens each state of the program from a list: each message, error, menu and page. Its agents are simulated, and its tent is orange. It follows `develop` and loads each new page by itself. See [the states](./docs/states.md).

## Use

Open a new chat, choose the folder, the agent, the model and the level, and send a message. The agents run commands and change files on your computer, and each message costs tokens. The next new chat starts with the same choices.

- **During the work**, Enter sends a message into the current turn. With Pi and OpenCode, Alt+Enter waits for the end of the turn.
- **Archive** in the menu of the right button on a chat stops the agent and moves the chat to the archive. A chat that rests also has × for it. A closed tab stops nothing.
- **Ctrl+J** opens the side panel with History, Files and any tabs you enabled, such as Browser. **Ctrl+Shift+P** opens all commands, and **Ctrl+,** opens the settings.
- **The right button** has a menu on a chat, a project, a tab, a link, a file and a picture.
- A model that you choose for Pi also becomes the default of Pi itself, as in its own interface.
- A picture over 1 MB goes to the agent as a JPEG of at most 2,000 pixels on the longer side.

### Open a session from before

A session that started in a terminal can go on in Circus.

1. Close it in the other program. Two programs that write one session split it. Circus warns you only about Pi in a terminal of Circus Core.
2. Open a new chat, and choose the agent and the folder of the session.
3. Press **Open Session…** next to the folder, or Ctrl+O. The session continues in this chat.

To continue the session in the other program, first choose **Archive** or **Sleep** in the menu of the chat in Circus.

Circus keeps [its own history](https://github.com/alexshpunt/circus-core/blob/develop/crates/agent-host/README.md#history) of each chat. So a message stays in the chat after the agent compacts or forgets it.

### Agents on another machine

The start screen lists this computer and the machines of `circus machine ls`. Choose one, then a folder on it. The other machine needs Circus Core too. If its version is too old, run `circus machine update <name>`.

### Updates

Circus looks for a new release at its start and then each hour. A release comes at most once a night. Circus downloads it, and then the button **Update** appears in the title bar. Nothing changes in an open window before you press it.

- **Click the button** to restart into the new version. If this loses something, such as the files of a draft, Circus asks first. The agents work on.
- **Without a click**, the update comes when you start Circus the next time.
- **Settings → Updates** shows the versions and the last error.

If the new version does not start, the previous one comes back. Circus is in `%LOCALAPPDATA%\Programs\Circus`.

When Circus needs a newer Circus Core, it runs `circus update` itself. Your terminals survive this.

**A Circus that you built** has no releases. It looks for a new version of `main` every minute, and Circus Dev sees each new commit of its checkout. The button is the same, but a new interface loads without a restart. This Circus is in `%LOCALAPPDATA%\CircusStable` and Circus Dev in `%LOCALAPPDATA%\Circus`. Next to each folder is one with the packages, such as `CircusStable.feed`. The log of the last build is `~/.cache/circus/publish-CircusStable.log` or `publish-Circus.log`.

## What is missing

- The desktop app runs on Windows x64 only. It does not support Windows notifications.
- **Files** has no built-in PDF or Office viewer. Creative Studio opens its own 3D projects, not arbitrary 3D files.
- External programs on your computer can open local files only. Use **Files** for remote files.
- There is no built-in Slack, Telegram or email integration. See [alternatives](./src/built-in/guide/pages/missing.md).

## Documentation

| Page | Content |
| --- | --- |
| [User guide](./src/built-in/guide/pages) | How to use Circus, with examples and shortcuts |
| [Design](./docs/design.md) | The principles of the interface with their reasons |
| [Architecture](./docs/architecture.md) | The parts, and why they are split this way |
| [Extensions](./docs/extensions.md) | How an extension changes the window |
| [Prototype](./docs/prototype.md) | Try the interface in a browser, without agents |
| [States](./docs/states.md) | Every state of the program in one list, and how to add one |
| [Development](./docs/development.md) | Build, checks, UI kit and the map |
| [Where the code is](./docs/source-map.md) | The files of each part |

## License

Circus has the [Apache License 2.0](./LICENSE). The bundled libraries and icons keep their own licenses, see [the notices](./THIRD-PARTY-NOTICES.md).
