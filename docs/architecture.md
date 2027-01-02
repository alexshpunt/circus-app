# Architecture

Circus has two parts. This repository has the app for Windows with its interface. [Circus Core](https://github.com/alexshpunt/circus-core), our fork of Herdr Core, runs the agents. [The map](./development.md#architecture-map) shows the parts, the messages between them and the scenarios.

```mermaid
flowchart LR
  page["Interface<br/>JavaScript in WebView2"] --- shell["Windows app<br/>C#"]
  shell --- watcher["Watcher<br/>Node.js in WSL or on Windows"]
  watcher --- core["Circus Core<br/>circus"]
  core --- host["Agent host"]
  host --- agents["Codex, Claude Code,<br/>Pi, OpenCode"]
  core -. SSH .- remote["Circus Core<br/>on another machine"]
```

| Part | What it does |
| --- | --- |
| Interface, [src](../src) | Everything that the user sees. It knows one format of messages and no protocol of a certain agent |
| Windows app, [windows](../windows) | Windows, web pages, the folder dialog, saved passwords, databases of extensions and updates. It has no logic of the product |
| Watcher, [src/app-pipe.mjs](../src/app-pipe.mjs) | Connects the page with the core, finds and opens files and reads extensions. In WSL it also [assembles the page and builds updates](../src/windows-preview.mjs) |
| Agent host, in Circus Core | Starts the agents, converts their protocols and keeps the history |

## Decisions

### One format for all agents

The interface and the agent host speak [version 2 of the Agent Client Protocol](https://agentclientprotocol.com/announcements/acp-v2-preview) with additions. Codex and Claude Code use it through their adapters. For Pi and OpenCode the host has converters. We add methods and fields but never change the meaning of the standard ones. Version 2 is a preview, so the core has a copy of one release of the schema.

[The protocol](https://github.com/alexshpunt/circus-core/blob/master/crates/agent-host/protocol/README.md) lists the additions and the differences between the agents.

### An agent outlives the window

Each chat has an agent process of its own. A crash, a restart or an update of one chat does not touch the others. A small program, the keeper, owns the agent and runs in a terminal of the core. So an agent works on when the window closes, and when the host or the core restarts.

### Circus keeps the history for the screen

The agent keeps its session for the model. The host saves each message for the screen as it arrives, and it never reads the session files of an agent. A chat opens from this history at once, also while its agent sleeps. When the agent starts, the host adds what is missing. If the two differ, the agent wins. Messages that the agent forgot stay in the chat. [The search](./search.md) reads this history too, on each machine for itself.

### A fork goes on from a place of the agent

The agent marks the places where it can fork a session, with a cursor of ACP v2 before or after a message. The host keeps these marks in the history. So a chat that shows only the history knows its places too, and [a fork from an answer](./chat-menu.md#fork-from-an-answer) loads the part before its place without an agent. The mark after the last text of an answer comes first, and the mark before the next message of the user stands in for it, because some agents mark only those when they tell an earlier session again.

The chat keeps `{session, cursor, before}` of its source until the first message. Then it asks for `session/fork` with the cursor and for a replay of the new session, which takes the place of the turns of the source. The IDs in a copy can be others, so the chat joins both from their end. An agent with ACP v1 has no cursors and forks only the whole session. A session of an agent that started before Circus took cursors has no marks until the agent tells it again.

### An edit takes the session back

[An edit of a sent message](./chat-menu.md#edit-a-sent-message) uses `session/rewind` of ACP v2 with the cursor before the message. Only a cursor that has the capability `rewind` can do it. The agent tells `session_rewound` before its answer. The chat then removes the turns after the place, the host removes them from its history, and both drop what extensions stored there. The new text goes out as a normal message after that, so a failure of one step never loses the text.

Pi has no such request, so the host moves it with a command of its bridge. Its file keeps the old branch, but nothing in Circus shows it. An agent with ACP v1, such as OpenCode, cannot go back. Claude Code does not go back to before its newest compaction.

Claude Code and Codex mark no place before the first message of a session. Nothing stands before it, so the chat goes on in a new session with the same model and folder, and the old session ends. This works with each agent.

### The agents stay where they are

The app works with the Circus Core in WSL or with the one of Windows. [AgentPlace.cs](../windows/AgentPlace.cs) chooses once and stores the choice in `<folder of the app>.agents.json`, because with another core the user would see an empty list of chats.

- `--live <distribution> <checkout>` means WSL. The shortcut of `install.sh` has it. A later start without it, such as from a pin, goes to the same place.
- An app that ran before the choice was stored had its agents in WSL. It takes the place from its shortcut. Without one it says what is wrong and does not choose Windows.
- A new app without `--live` takes Windows. There the page is the one of the build, so it needs no Git and no checkout.
- When the watcher does not start, the page tells the reason and can try again. The app never changes the place by itself.

On Windows the watcher and the agents need Node.js. The one in `PATH` comes first if it is new enough: 24 for the watcher. If not, the app downloads a fixed version with a checksum into `%LOCALAPPDATA%\Programs\circus-node\<version>`. Circus Core looks there too, and `PATH` stays as it is. An update of Circus with another version in [NodeProgram.cs](../windows/NodeProgram.cs) downloads that one and removes the old ones that nobody uses.

A full path of Windows has one form inside of the page and the watcher, `C:/shop/a.md`, so that it joins and compares as a path of Linux. The user, the programs and the agents get `C:\shop\a.md`. [names.js](../src/links/names.js) of the page changes one form into the other and takes a path apart, and [names.mjs](../src/real/names.mjs) does the first for the watcher. Do not split a path in another place. A core of Windows can also be on another machine, so the form of the path decides and not the system of the app.

### Any machine

Circus has no address and no port of its own. A chat on another machine uses the SSH connection of the core.

### Git tells the uncommitted changes

The view Changes shows all changes of the folder of the chat since the last commit, also those of the user and of other agents. So it asks Git and not the history of the chat. [changes.mjs](../src/real/changes.mjs) runs `git` with `circus exec` on the machine of the folder, so no machine needs a new version of the core for it.

- **A chat can work in a worktree of its own.** Its changes are there, and the folder of the chat shows only those of others. What makes the worktree names it in `~/.circus/worktrees`, such as `git config --file ~/.circus/worktrees chat.<session>.folder <path>`, and removes the line at the end. The view then shows this folder and names it in its bar. The file is in the home and not in the repository, because the folder of a chat can also be above its repositories.
- **It only reads.** `git diff` normally writes new times of files into the index, and that can stop a Git command of the agent. Circus turns this off, so Git also names files with only a new time, and Circus leaves them out.
- **It asks again only while the user sees the view**, every two seconds. After a slow answer it waits ten times as long as the answer took. A file without a change does not come again.
- **A comment follows its lines** by their text. When they are gone, it stays in the list with the old text. While the user writes a comment, the lines wait.
- **Long files have limits.** A file with more than 2,000 lines comes with only the lines next to its changes. A long diff waits for a press, and a diff with more than 20,000 lines or 1 MB shows only its numbers.

### Any file goes to the agent

A picture and, for an agent that hears it, a recording go inside the message. The protocol has no place there for a GIF, a film or an archive. Circus copies such a file to the machine of the agent, into `~/.local/state/circus/attachments`, and names it in a line of the message:

```text
<attached-file path="/home/ada/.local/state/circus/attachments/<id>/cat.gif" type="image/gif"/>
```

- **Every agent can open the path** with its own tools. An extension of the agent can do more. The Pi package `pi-agent-media` puts the frames and the sound of such a file into the request of the model.
- **The page sends the file in parts**, so a large one does not block the connection. The chat shows how much is there.
- **The message goes after its files.** If one does not arrive, the text and the files go back to the message field.
- **Circus never removes these files.** The conversation names them, also after months.

### Two apps next to each other

A broken commit must not take Circus from the user. So a second app can stand next to the one that shows each commit, and it follows `main`, where only finished versions go.

- **One build runs as both.** The folder of the app tells which one it is, see [Edition.cs](../windows/Edition.cs): the name, the icon, the button in the taskbar and the branch that it follows. An option of the command line would stop an older build, which can come back after a failed update.
- **The present app became Circus Dev** and kept its folder, so nobody lost data. The finished one is in `CircusStable`.
- **Circus has a checkout of its own**, `~/.local/share/circus/stable`. Its watcher [moves it forward](../src/follow.mjs) with `main` each minute. Nobody works in it, so an edit or a broken worktree cannot stop the updates.
- **The checkout of Circus Dev follows `develop`** in the same way, because [each change is made in a worktree of its own](./development.md#a-change). Open edits stay as they are. When they meet the new commits, the checkout waits, and Circus Dev gets nothing new until they are gone.
- **An open window changes only when the user presses Update.** The apps look for updates all the time and prepare them, but a reload or a restart by itself took the user out of the work, often several times in an hour. Until 2026-12-31 Circus Dev loaded each new page at once, and a pause of 10 seconds was enough for a restart. A start of the app still takes the newest version, because it interrupts nothing.
- **An update needs an answer from every window.** All windows load the same page or restart together. [UpdateControl](../windows/UpdateControl.cs) checks them in parallel and tries once more if an answer is missing or the set of windows changes. An incomplete check postpones the update. Confirmation covers only the losses that the user saw, so a change in another chat can require a new confirmation.
- **Circus Prototype is one more edition of the same build.** It opens [each state of the program](./states.md), so the user finds a fault of a rare case without waiting for it. The page is the one of the app in a simulated world. A page of samples, such as [the prototype](./prototype.md), would show what its samples show and not what the app does. It has no agents, no chats and no passwords of the user. It follows `develop` in the checkout `~/.local/share/circus/prototype` and shows each new page at once, because it has no work to disturb. A new build comes at its next start, from the packages of Circus Dev: a second build of each commit would only cost time.
- **Circus and Circus Dev use the same Circus Core**, with the same chats. Circus does not help when the core is broken.
- **Only one of them speaks.** The browser keeps the locks of two apps apart, so [the Windows program holds them too](../windows/MachineLocks.cs).
- **What the core does not keep is separate**: the places of the windows, the zoom, the logins of web pages and the databases of extensions.

### A release for Windows

A user without WSL cannot build Circus. So each night a [release](../.github/workflows/release.yml) is built from `main`, if it moved, and [one command](../windows/get.ps1) installs it for one user, without an administrator.

- **It is a third app**, in `%LOCALAPPDATA%\Programs\Circus`. It has no checkout: the page and the updates come from the release. The two apps from the source stay as they are.
- **.NET is in it, in a file of its own.** The app has 7 MB and .NET 47 MB, but .NET changes only about once a month. An update takes it from the installed app if the hashes of all its files are the same.
- **Circus Core is in it too, as the package of 20 MB that its own release has.** It is the version that the app asks for. Circus Core stays a repository of its own, because WSL and servers need it without the app. On a computer without it, the command runs the installer of Circus Core with this package before it installs the app. So a failed download leaves neither of the two.
- **An older core waits for the start of Circus.** The command and the update only put the package into the folder of the app, as `wsl/core.zip`, and [core.mjs](../src/real/core.mjs) installs it while the terminals work on. Then it deletes the package. If the installed core is the same or newer, nobody downloads the package.
- **Nobody sees half a release.** It is a draft until all files are there. The manifest names the files of its own release and not of the newest one, which can change during a download.
- **An older release stays until the next one.** The user can go back with the same command. The app would bring the newest one back at once, so the command notes that the user left it.
- **The program is not signed.** Smart App Control of Windows blocks it, so the command checks this first and says it.

### Circus in a browser without the app

Some computers do not permit an unknown program, and Linux has no Windows app. So [a local server](../src/server.mjs) shows the same page with the same agents in an ordinary browser. The Windows app stays the full version.

- **The server is the watcher without the app.** It uses the same connections with Circus Core, so there is one way from the page to the agents. Circus Core does not serve the page, because then each change of the interface would need a new core.
- **A request needs the key of the server.** The page can start programs on the computer, and each program and each site in a browser reaches a port of it. The key is in a file that only the user can read. [access.mjs](../src/server/access.mjs) also refuses a request from another site and a name of another site that leads to this computer.
- **The page sends the key in a header and not in a cookie.** The browser shares the cookies of `localhost` between all its ports, so each local server would get the key.
- **The browser gets a ticket and not the key.** All users of a computer can read the command that starts a browser. A ticket works once and for one minute. The terminal shows the address with the key, for a browser that did not open.
- **The port is fixed.** The browser keeps the open tabs and the text width for one address, and another port is another address.
- **A tab of the browser is a window of Circus.** It has its own number and [the same memory as a window of the app](../src/window-memory.js), so a reload brings back its tabs, panes and drafts. After a new start of the server the page loads again by itself, because it can be older than the server.
- **`--window` opens Edge or Chrome without tabs and an address bar.** A link to a site then goes through the server to the default browser.
- **The package for npx has the finished page and no dependencies.** [npm-package.mjs](../tools/npm-package.mjs) takes only the files that the server imports. Nothing runs during the install. If Circus Core is missing, the first start runs its installer.
- **A newer package replaces the server that runs, and an older one never does.** The key and the port stay, so open pages connect again by themselves.
- **A shortcut starts a copy of the package.** npx removes its own copy at some time. A start of a newer package renews the copy. From WSL, the shortcut goes to the desktop of Windows and uses `wslg.exe`, because that opens no terminal.
- **What needs the Windows app is missing**: web pages inside Circus, saved passwords, recordings of the screen, databases of extensions, and updates. A link to a site opens next to Circus.

#### Access from a phone

`phone` lets other devices of the user open Circus. It is off at first.

- **Tailscale gives the address.** A phone installs a page as an app only over HTTPS and needs an address that stays. `tailscale serve` gives both and keeps them over a restart. The server itself still listens only on loopback. Another port of Tailscale is used if the user has a service on the first one.
- **Each device has its own key.** It gets the key for a code of eight characters, which works once and for 10 minutes. Ten wrong codes end it. The server stores only a hash of the key. The network alone is not enough, because other people can be in it.
- **The two kinds of keys do not mix.** The key of the computer does not work at the outside address, and the key of a device works only there. Only the computer can stop the server, give a code or end the access.
- **The installed page starts with the key in its address.** An iPhone gives an installed page a storage of its own, without the key of the browser. So [the manifest](../src/server/site.mjs) of each device has its key after `#`, which a browser does not send to a server.
- **The page goes to a phone compressed, and again only after a change.** It has about 9 MB, and about 3 MB compressed.
- **`phone` also starts the server at login.** Without it, the address would not answer after a restart of the computer.

`phone --off` takes the access from all devices at once. There is no list to remove one of them. Viewers that have a server of their own, such as the studio, do not open on a phone, because their addresses lead to the computer.

Two limits are known. Another user of the same computer can take the port before the server starts and show a false page there, so do not use the server on a computer with people that you do not trust. A browser permits six connections to one address, and each tab holds one, so more than five tabs of Circus at the same time do not load.

### WebView2 for the interface

The interface is HTML, CSS and JavaScript, so a change needs no compilation. We compared WebView2 with a native renderer on long chats. Under load, the number of drawn messages and the priority of the process changed the frame rate more than the engine did. A chat loads its older messages only when the user scrolls to them. An update draws only the steps that changed. The shell for macOS and Linux is not chosen.

### Feedback goes through the browser

Circus opens a public GitHub form only on request. Only the user's message enters the URL. The first nonempty line is the title. The rest is the body. GitHub assigns the number when the user posts. Discussions have no attachments from Circus. Windows confirms whether it could open the browser, not whether the user posted.

All windows share a local diagnostics setting. Two processes can share a profile, so each reads the setting under the same lock as the operation. Each new opt-in has a different ID so that a recording cannot resume if a second process turns collection off and on again. A separate opt-in permits a memory dump of the Windows process. A dump can contain secrets and never enters a report. Only a terminating exception or a WebView2 crash leaves a version for the first window at the next start. An unfinished shutdown does not prove a crash. A failed command or connection is not an internal error of the interface.

The [log](../windows/FeedbackLog.cs) keeps two 4 KiB files each for recent events and a manual recording. On error it saves the last 100 events separately. Only UTC times and known codes enter the log. The page selects columns from a snapshot, not from changing files. Turning off telemetry clears selections in all windows and stops collection, including crash notes, even after restart.

For a bug, each available field starts checked. The user can exclude a field or a group. **Open on GitHub** skips the ZIP if there are no selected fields or pictures. Otherwise the [ZIP writer](../windows/FeedbackFiles.cs) saves the message, selected details and re-encoded pictures under fixed names before the browser opens. Windows never takes source paths from the page. It saves the ZIP in Downloads only if it fits in 25,000,000 bytes. Only this window's last generated ZIP can be dragged or shown. The user attaches it on GitHub because dropping the file already uploads it, even if the user never posts.

### Real web pages lie over the interface

A web page is a separate WebView2 above the page of the app. The scripts of a site cannot reach the app. A menu over a web page shows through a hole in it, and a dialog replaces the web page with its picture. [The place of the page](../src/web-pages/place.js) finds what lies over it by itself, in the chat and in the window around it. It asks the browser at thousands of points, so it looks only after a change that can lie over the page, and not for each new text of an answer. Only an element that lets the pointer through must be in its list.

A site that was out of view for a minute gives most of its memory back to Windows, and its scripts go on. In a measurement with three sites, their processes went from 528 to 36 MB, and each came back in less than 25 ms. WebView2 uses the graphics card by itself: flags for it changed nothing.

### Extensions run in the page

An extension has full access to the interface. There is no sandbox, because an extension of an agent already runs with all rights of the user. The [calls](./extensions.md#the-interface-circus) record what an extension adds, so it can go off without a restart. Extensions of one project, with a question about trust for its folder, are planned.

### Instructions for all agents

The agent host on this computer keeps the text from **Settings → Instructions**, and one for each project, with all versions. The page reads and changes them [through the routes of Circus Core](../src/instructions/client.js) and not with the settings: a whole copy of the settings from an older window would take the change of an agent back. A change needs the version that the user saw, so the host refuses it when there is a newer one. The host tells each change as `work_changed`, and then the page and the watcher read again. The list has a new chat only after its first message, so the page names the project when it [starts a session](../src/real/chat.js), and the first answer already follows its instructions.

Before a chat starts or resumes on another machine, the watcher sends the saved text with the extensions of Circus. That host keeps a copy with the extensions, not in its own settings. File access alone does not send the text. An empty text removes the previous rules from a running Pi.

The texts of projects go there [by another way](../src/real/project-instructions.mjs), because they depend on the place of each chat in the list. Circus Core on this computer gives the part that the machine needs: its chats with their projects, and only the texts of these. The watcher carries it unchanged to the Circus Core there before a chat starts, and again after each change of the list or of the instructions. So the watcher needs no rule about projects, and a private project gets to no machine on which it has no chat. An agent there can read the texts but not change them. If one of the two is an older Circus Core, the chat works without the texts of projects.

### The open microphone

In a conversation the page itself finds where the user speaks, so no sound leaves the computer before that. [The detector](../src/speech/detector.js) is the model Silero VAD 6, in plain JavaScript with [its weights](../src/speech/detector-weights.js) as one byte for each number. The library with WebAssembly is 5.5 MB, and this is 0.3 MB. It gives the same answers within 0.07 and takes about 2 ms for 32 ms of sound. A new version of the model needs the weights in the same order.

The browser takes the voice of the agent out of the microphone, so the user needs no headphones.

[The pieces of a thought](../src/speech/thought.js) become text while the user speaks. The computer of the user asks the judge with `circus voice finished`, so its key stays there. When nobody can make the text of a piece, the whole recording goes the usual way, which shows the reason and **Try again**. When the judge does not answer, a pause of 1.2 seconds sends.

A mark goes through `pointInCall()` in [talk.js](../src/speech/talk.js). It takes its place between the recordings at once, and its text can come later, such as after the last line of a drawing. The comments ask only `conversation.isOn()` and `conversation.point()`, so they know nothing of the microphone. What the agent reads about the conversation is in [talk-rules.js](../src/speech/talk-rules.js). The page adds it when it posts the message, and takes it out of what the user sees.

For the agent, the pieces and the marks stay messages of their own, in this order. Only the chat joins them, in [pieces.js](../src/speech/pieces.js). It knows them by the line for the agent in each of them, so a chat that opens again shows the same.

### The recorder of Windows

The Windows app starts `Circus.exe --record` after its first page. [This process](../windows/RecorderProgram.cs) opens the microphone only for a recording, writes [the WAV file](../windows/SoundFile.cs) and has a high priority. One thread takes the sound from Windows, which keeps two seconds of it, and another one writes. The header of the file is right after each second, so a crash costs at most the sound after that. The process is there before the first press, because its start would cost the first words. It ends when its pipe closes, and a recording that runs then stays as a file.

[The app](../windows/RecorderDesk.cs) answers the page with the message `recordings` and has the files in `WebView2/recordings` next to the program. It deletes them after 24 hours. The page gets a file from `https://runner.invalid/recordings/<name>`. Sound never goes through the page before the end, so a slow page only draws the wave late.

- Next to each recording lies a note with its text and whether an agent got it. [The page](../src/speech/kept-recordings.js) writes the note, because only the page knows what became of a recording. All windows of the app have the same list.
- The process has the name of the app. So the installer knows its number, or it would take it for another copy of Circus and wait.
- Without the process, and in an older app, [the page records itself](../src/speech/recorder.js) as before. A conversation always listens in the page, because the browser takes the voice of the agent out of the sound.
- What the user says in a conversation goes to the app at each short pause, with the operation `keep`. So a crash costs at most the words since the last pause. A thought of several pieces gets one file when it goes to the agent, and a sound without words loses its file.

### Super Whisper

Circus Core keeps the choice `super-whisper`, but only the Windows app can reach this program. So [the page](../src/speech/super-whisper.js) sends the finished file with the message `superWhisper`, and `circus voice transcribe` refuses this source. The program has no interface for others. [The app](../windows/SuperWhisper.cs) uses its links `superwhisper://mode?key=…` and `superwhisper://file//…`, and reads the text from `recordings/<time>/meta.json` in its folder. This is so in versions 1.8.2 and 1.8.3:

- It reads its modes only at its start and ignores the link of a mode that it does not know. `preferences.json` names the active mode about 0.1 s after the link, so the app waits for this name before it gives the file. When the mode is new and the program runs already, the user must start the program again once.
- A file gets a folder within a second, and its `meta.json` has the name of the mode and the device “From File”. Both tell it from what the user speaks into the program at the same time.
- A recording without words gets no folder and no error. So the app stops after 10 seconds without a folder.
- The text goes into the clipboard also without pasting. [The app](../windows/SuperWhisperDesk.cs) gives back what was there, if the user copied nothing meanwhile.
- A mode can leave the pasting to the general setting of the program. Version 1.8.3 did this with each mode without `overridesGlobal`, and then it pasted the texts of Circus into the window in front. So the mode has `overridesGlobal` and `autoPaste: false`. Before each recording the app looks at `autoPaste`. If it is gone, the app writes it again and asks for a new start of the program, because a running one does not read the change.
- Its window shows while it works, about a second, and no setting hides it only for Circus. [The app](../windows/SuperWhisperWindow.cs) makes the window clear before the file goes, and gives it back after the text. A window that is hidden only after it opened would flash. When the user has it open already, it stays as it is.

### Voice messages as text

[The transcripts of a chat](../src/speech/transcripts.js) belong to the page, and the agent host of the chat keeps them next to its history. The computer of the user makes them, with the command `circus voice transcribe` of its Circus Core. So a key never goes to another machine, and each window gives the same result.

An agent that does not hear gets the words as the text of its message, and its own history knows nothing of a recording. So the transcript has `instead`, and the page draws the player in the place of the same words. After the first time it also has the ID of the message, so the same words from the keyboard stay words.

### Each change of the list is one named operation

The functions of the sidebar change its tree in place. The list of projects and chats is the same for all windows, so each change of it must become an operation such as "move this row". One comparison of the tree with the rows before it makes these operations. A function that changes the tree only gives the operation its name, with `operation()` in [operations.js](../src/sidebar/operations.js). So a new function cannot forget a change. What comes with each key and each line of an answer uses `operationLater()`, which compares once a second at most, because each comparison reads the whole list. The comparison never removes a row: only the code that deletes a chat or a project does it, with `removed()`. Then a fault in the comparison cannot delete a chat.

### Circus opens without the update of Circus Core

The app names the version of Circus Core that it wants in [core.mjs](../src/real/core.mjs) and starts the update itself. It takes the package that came with a release of Circus, or else it downloads the core. A short fault of the network must not take the chats from the user, so an older core with the agent host is enough.

- **The start waits ten seconds for the update.** Then the page connects to the core that is there, and the update goes on. The agents work on when the core restarts, and the page connects again.
- **A failed update comes again by itself**, first after a minute and at last every half an hour. The line below the chat has the reason and **Try again**.
- **A feature of a newer core must fail alone.** It says that the core is too old, and the chat goes on. The core can also become newer while the page is open.
- **Without a host, the page tries to connect again by itself**, after one second at first and at last every 30 seconds. The line below the chat has the reason and **Try again**. The first host that answers opens the chats, without a new page.
- **A start of the page that breaks tells its first error**, with the function where it happened, in the same line. The line keeps it, because the half page causes more errors, and they would hide the cause.

### All windows and apps of a computer have one list

The agent host of Circus Core on the computer of the user keeps the projects, the chats and what the user began in them: drafts, comments on files and pages, and answers that are not sent. Two installed Circus apps with the same core show the same. Before, each window had a list of its own in WebView2, so a second app started empty. The selected chat, the open tabs, the folded rows and the size of the panels belong to the window, and stay there.

- **The window works without the core.** It has a copy of the last list and a queue of the operations that the core did not confirm, both in [localStorage](../src/list/copy.js). What it shows is the copy with the queue on top. [The client](../src/list/client.js) sends the queue in its order, and an operation has an ID, so a retry has no second effect. A window that starts also sends what a closed one could not send. If the storage is full, the copy goes first, because the core has all of it.
- **A change names only its fields.** So an older app cannot take out a field that it does not know. A field never changes its meaning: a new meaning gets a new name, and what was sent under the old one stays readable.
- **A clown is a record in Circus Core and an ordinary chat in the list.** [client.js](../src/clowns/client.js) keeps both equal: the row tells the name, the session and the model, and the look can change on both sides. Circus Core adds what a clown knows about itself to its session, so the page names the clown in `session/new`. The record also keeps the private projects that are closed for the clown, by the ID of their row in Circus Core, and [sight.js](../src/built-in/clown-routines/sight.js) shows them. Circus Core applies them.
- **A chat that becomes a clown stays the same row.** The row gets the ID of the new record as its `clown`, and the record is made with the session of the chat, so no window adds a second row. The process of the agent ends, and the next one opens with the home of the clown. Circus Core adds the instructions of a clown to the next message. The record has the folder of the chat and its project, and the row leaves the project. From a private project, the record is `private`, and Circus Core keeps the chat and its helpers closed.
- **The row of a clown stands at the top of the list, and only its record names a project.** The project of the record is a binding: the sidebar, the Memory tab and the Tasks tab of the chat take it from there, and Circus Core gives the chat the access of that project. A row that an earlier version left in a project moves to the top. A deleted project removes the binding, and a clown of a private one stays closed.
- **A chat that got another agent has several sessions and one feed.** The row, and the record of a clown, keep the sessions before as `former`, each with the time when the chat left it. [feed.js](../src/real/feed.js) puts their turns above those of the present session and loads them part by part when the user scrolls up, and nothing there starts an agent. A session to which the chat came back is there once for each time.
- **Each agent of a chat has a chat object of its own, and the page sees the one that has the conversation.** [agent-change.js](../src/real/agent-change.js) starts the chosen agent with the next message of the user and keeps the former one untouched until the new one works. So a failure only shows the former one again. `session/new` or `session/resume` names the sessions before in `_meta["app.circus/follows"]`, and Circus Core gives the agent what it does not know yet. So the page never moves a conversation itself. Then `session/close` of the former session names the next one in `_meta["app.circus/goesOnIn"]`, and Circus Core gives that one the helpers and the programs.
- **Circus Core starts the routines of the clowns,** also while no window is open. [routines.js](../src/clowns/routines.js) only reads them again after each change. A run is an ordinary chat, and its row has the ID of the run, so two windows never add it twice. Core closes the chat of a finished run, which takes its row away in all windows.
- **A change from another window only changes what this window shows.** [outside.js](../src/sidebar/outside.js) never stops an agent and never ends a terminal, because the window of the user did that.
- **Text of the user is not lost.** When two windows changed one draft, both texts stay, one below the other. A sent text does not come back: the change of a draft knows the text that it began from, and [merge-drafts.js](../src/list/merge-drafts.js) keeps only what was added to it. Files in a draft are only in the page where the user added them, and so is what the user typed in the views of extensions.
- **A window still writes its own list as before**, and starts from it. So an earlier version of the app finds its data. After the start [adopt.js](../src/list/adopt.js) gives the core the rows that it never had, reads them back and compares them. WebView2 changes the order of the keys in each message, so [the comparison](../src/list/same.js) does not look at it. Half of an emoji, which a cut text can end with, has no form in UTF-8, so Core gets the sign for an unknown character in its place. Only then the window shows the common list. If something differs, the core takes the copy back, and the window goes on alone until its next start. The window also stores which drafts and comments the list had. So the next start brings in what an earlier version added to them. It cannot tell a draft that this version sent from one with files, and shows such a draft again.
- **An empty chat takes the row with its ID.** A window stores itself only now and then, so after a crash or a power cut its last chat can still be empty there, while the core already has the first message. The row then fills this chat in [outside.js](../src/sidebar/outside.js). Without that the chat would be missing in the sidebar, although the core has it. If the user deleted this chat before the crash, the core never takes its ID again, so [the client](../src/list/client.js) gives a new ID to what the user begins in the empty chat.
- **The core can lose its list.** It has backups, and the page sends its last copy when the core has another list or an older one. A chat that the user deleted a short time before can come back then, which is better than a loss.

An ID of a row is random and stays the same in all windows. If two windows added the same chat, the core keeps the first row, and the second window keeps [pairs of IDs](../src/list/ids.js). So no open page must change its ID. The first chat of a window holds its sidebar, and is an ordinary row in the list.

If the user sends the first message of one new chat in two apps within a second, the chat keeps one of the two sessions. The search still finds the other one.

### All chats share one file with their code

Each chat is a page of its own in a frame, so a fault in one chat does not touch the others. Its code has about 9 MB. In the HTML of each frame, this text took most of the time to open a chat. So [desktop.html](../src/desktop.html) puts the code into one blob, and each frame loads it from there. The build writes each character outside of ASCII as an escape, because then the browser keeps the text in half the memory and reads it faster. With both, a chat opens in about 0.4 s in place of 1.6 s. The prototype in Plannotator has the code in each frame, because a frame there has another origin.

### Only the chats on the screen draw

All chats of a window share one thread, and many agents can work at the same time. So a chat behind another one reads what its agent does, but it does not draw it. It draws everything when it comes to the front or when its agent stops. The state in the sidebar does not wait for this.

An icon that moves in two places has one owner of its motion: the sidebar, or the chat in a window without one. When two owners move one icon, the browser cannot move it without the page, and the whole page draws again for each frame. Each start and each end of a motion also makes the browser sort the layers of the whole window. So an icon gets one motion of half a minute with many acts, see [performers.js](../src/agents/performers.js), and not one for each act. The browser decides at the start of a motion if it can move the icon alone. It cannot for an SVG element and for an icon out of sight, and one such motion is enough to draw the whole window at each picture of the screen. So the drawing is in a box that moves, and an icon moves only while it is on the screen.

### Chats without a page

Each open chat has a page of its own, which takes memory and time also while nobody looks at it. So the page goes when the agent sleeps and the chat was not on the screen for 10 minutes, see [unload.js](../src/sidebar/unload.js). Then the chat is like one that sleeps after a start of the window, and a press opens it from the history without its agent. The page stays while it has something that a new page would not show: a draft, a comment that was not sent, a running terminal, a tab of an extension, or a place further up in the chat. When another agent or a program wakes the agent, the page opens again, so the sidebar shows the work.

The window outlives the pages of its chats. So what a page adds to the window, such as a watcher of the agents, goes away at `pagehide`, and the window copies each object that it takes from a page. One forgotten function or object keeps the whole page in the memory.

### Long chats

A chat of 600 messages has about 150,000 elements. The browser must not look at all of them for each step of an agent, so two rules keep this fast:

- **The browser leaves out the turns that are far from the view,** with `content-visibility`, see [far-turns.js](../src/far-turns.js). A turn is laid out once first. So its height is exact, and the chat does not move when older turns come or when the reader scrolls. `innerText` is empty in a turn that the browser left out, so code that reads a whole chat takes `textContent`.
- **A style rule must not make the browser search the chat.** After each new element, `#main:has(.name)` reads the whole chat, and `.row:has(.icon)>:first-child` styles each row of the steps again, also if no such row is in the chat. One such rule took most of the time of a step. Write `#main:has(>.dockwrap>.name)` and `.row>:first-child:has(~.icon)`. [A check](../checks/style-rules.test.mjs) refuses the slow forms.

## Page of the app and prototype

One set of sources gives two pages. The Windows app, [the server for a browser](#circus-in-a-browser-without-the-app) and `/live` have real agents and start empty. The [prototype](./prototype.md) has sample chats and simulated agents, and the checks use it. [The list of stand-ins](../src/app/stand-ins.mjs) has the differences.
