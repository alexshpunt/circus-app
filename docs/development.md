# Development

Enable the hooks of the repository once in each clone, if `git config core.hooksPath` prints nothing: `git config --local core.hooksPath .githooks`. A path that is already there belongs to hooks of the machine, which run these too. The first hook refuses a commit with a file of more than 1,000 lines, except lock files.

Edit the sources in `src/`. Do not edit the generated pages. No package install is needed to assemble them.

```sh
node src/build.mjs          # writes prototype.html and the pages of the Windows apps
node src/build.mjs --check  # refuses a second version of shared elements
```

No page is in Git. The Windows build embeds `windows/app.html` for Circus, `windows/app-development.html` for Circus Dev and `windows/app-prototype.html` for Circus Prototype. [The command of the checks](#checks) builds them first. Build them yourself before you open `prototype.html` or start one file of `checks/` directly.

`node src/preview.mjs --demo` serves [the prototype](./prototype.md) at http://localhost:41783/ and loads it again after each change. Without `--demo`, it also serves the page of the app with real agents at `/live`. At `/states` it serves [the states of the program](./states.md). The server listens on loopback only.

`node src/server.mjs` shows [Circus in your browser](./architecture.md#circus-in-a-browser-without-the-app) with your real chats, and `--window` opens it without tabs and an address bar. It assembles the page for each load from the files on disk. Its checks are [server.test.mjs](../checks/server.test.mjs) and [server-outside.test.mjs](../checks/server-outside.test.mjs) for the access and [server.cjs](../checks/server.cjs) for the page, with Circus Core and an agent of their own.

Circus Dev offers the last commit of its checkout, not the files on disk, and shows it when the user presses **Update**. So an edit that is not complete cannot break the open window. Its watcher moves the checkout forward with `develop` once in a minute.

## A change

Each change has a short worktree of its own. In one checkout for all, the unfinished edits of one agent got into the commits and the checks of another, such as in 0371ed72 and 1ac12ba9. A long branch is not better: others change the same files before it ends.

```sh
node tools/change.mjs start keep-the-cart   # ../<checkout>-keep-the-cart with the branch keep-the-cart, from origin/develop
node tools/change.mjs finish                # in the worktree, when all is committed
node tools/change.mjs others src/chat.js    # who else changes this file now
node tools/change.mjs list                  # the worktrees, and what develop does not have from them
```

[change.mjs](../tools/change.mjs) does this at the end:

1. It merges `origin/develop`. At a conflict it stops. Keep the work of both sides, commit the merge and run `finish` again.
2. After a merge by hand, it lists the lines of `develop` that are not in the result, because such a merge removed finished work before. Bring them back. If they are only written in another way, run `finish --checked`. A merge that Git makes alone needs no look.
3. It builds the page and runs the check `live`, except for a change of only documents. The full checks run after the push, in CI.
4. It pushes to `develop`. If another agent was faster, it merges again and does not repeat the test.
5. It moves the shared checkout forward, so Circus Dev offers the change at once. Then it removes the worktree with everything in it, also `.local/`, and the branch.

### Changes of others

Worktrees hide the work of others until the merge. So [overlaps.mjs](../tools/overlaps.mjs) compares them on the disk, also without a commit. `start` lists what others change now, `others` asks for some files, and the hook of a commit looks at its files. **The same lines** means that Git could not join the two versions by itself. A worktree of a closed chat does not count.

It only warns, and nobody reserves a file. [Cursor](https://cursor.com/blog/scaling-agents) tried locks: agents held them too long or forgot to open them, and twenty agents became as slow as two or three.

A list that many changes extend has one entry in each line, such as [the source map](./source-map.md) and [the places of the states](../src/states/catalog/index.js). In one long line, each two additions are a conflict.

### No queue

There is no pull request and no queue: with hundreds of commits on some days, each agent would wait for the checks of the others. The view **Changes** of the chat [shows the worktree](./architecture.md#git-tells-the-uncommitted-changes) until it is gone.

The worktree uses the `.local/checks.env` of the shared checkout. `CHECKS_SMOKE` in it can name a program that runs the smoke test in place of this machine, such as on a faster one. It starts in the worktree and ends with 0 if the test passed.

## Branches

Push your work to `develop`. It is the default branch, and all agents push there. Nobody commits to `main`: [the keeper](#the-keeper-of-develop) moves it forward to a commit of `develop` that passed all checks. [The installed Circus](./architecture.md#two-apps-next-to-each-other) follows `main`, so each move is offered to its users within minutes.

- **Do not wait and do not test again because others pushed.** If `develop` moved, merge `origin/develop` and push. A run of your branch stays valid when others push after it. Test again only the files where the merge had a conflict.
- **A failure that was there before your commit is not your work.** Compare with the last run of `develop` without your commit. The chat that broke it repairs it, and [the keeper](#the-keeper-of-develop) tells it.
- **A failure of your commit is your work**, also after the push. Repair it with the next commit. Revert first only if it stops the work of the user.
- **Test a dangerous change before the push**, such as one that can lose chats, files or passwords.

An open branch from the time when `prototype.html` was in Git has a conflict in it at the next merge. Take the file out: `git rm prototype.html`.

## Chat of a commit

All agents commit with the same author. So the hook [commit-msg](../.githooks/commit-msg) adds a trailer with the session of the chat that makes the commit, such as `Chat: 01a2c0c8-b218-773c-8937-8bc12ea02a4e`. It has no title of the chat, because the repository is public. This command finds the chat, so that you can ask it with `circus send`:

```sh
node .githooks/chat.mjs <commit>   # its address, such as t7, or: closed
```

- The hook goes from the terminal of the command up to the first terminal with a session. `$HC_TERMINAL_ID` alone can be the terminal of one command.
- If a chat amends the commit of another chat, the commit names both, and the command gives the last one.
- A commit of a person names no chat.

## The keeper of develop

[The keeper](../checks/keeper/index.mjs) reads the runs of CI on `develop`, so that nobody has to look for the owner of a red run. It is a script without a model. It runs on the machine of the chats, because GitHub cannot reach them.

- **After a green run** it moves `main` to this commit. The Windows check runs only for some commits, so the last one before the commit must be green too. A search takes long, so the keeper reads the runs again before each check that it runs alone and every two minutes while one runs. So `main` moves during a search too, and does not wait for its end.
- **After a red run** it runs each failed check again, alone and on the same commit. If the check passes then, it is unstable.
- **If the check fails again**, the keeper searches the commit that broke it. This commit gets the blame only with a proof: alone, the check fails 2 of 2 times on it and passes each time on the commit before it. Without the proof the check counts as unstable. Many red runs come from unstable checks, and a wrong blame costs an agent its work.
- **A search ends early** when a newer finished run shows that the check passes again. Then the keeper stops the check that runs alone, nobody gets a message, and the check does not count as unstable.
- **The chat of the commit gets a message** with the checks and their errors. Directly before it, the keeper runs the check on the newest `develop`. If it passes there, somebody repaired it, and nobody gets a message.
- **An unstable check** has no message until it is red in three runs in a row. Then the chat of the last commit that changed the file of the check hears of it. The message says that the check is unstable and that the commit is not blamed. Without this, `main` could wait for a check that nobody owns.
- **One fault gives one message.** The checks that the same commit broke are in one message, and later red runs are silent until the check passes again. For an unstable check, this takes three green runs in a row.
- **If the chat is closed**, or the commit names none, a new agent gets the message as its task. Agents cost money, so one works at a time, and at most three start in 24 hours. The place is free again when the fault is repaired, the unstable check was green in three runs in a row, or the chat is closed. A fault that waits for a place stays in the list, and the manager hears of it once.

The keeper never reverts a commit.

What it does in the special cases:

| Case | Behavior |
| --- | --- |
| A merge breaks a check that passes on both sides | The chat that merged gets the message, because it had both sides. The message says so |
| The commit adds a check that fails at once | This commit is the cause. The message says that the check itself can be wrong |
| A commit of a branch lacks a repair of `develop` | It gets no blame for the old fault: the search goes over the pushes first, then over the commits of one push |
| The page does not start, so `build` or `live` fails in all parts of a run | Only these are examined. The other browser checks fail with them and tell nothing |
| The check failed in another way on the commit that broke it | The message has both errors, because the first can hide the second |
| The check fails also on the commit where CI passed it | No commit is proven to be the cause, such as when a service in the network changed. The check counts as unstable |
| A job of CI fails outside of the checks | The keeper only prints it. The next push starts a new run |
| The Windows check is red | It cannot run alone here, so there is no proof. It counts as unstable. Its files are the ones that start it |
| A chat waits for the answer of its user and takes no message | The other messages go out, and the next look tries this one again |
| The keeper itself fails in three looks in a row, such as without a network | The manager hears of it once. The keeper tries again after each pause |

```sh
node checks/keeper/index.mjs <folder>       # looks once. A timer starts it again and again
node checks/keeper/index.mjs <folder> off   # turns it off, also in the middle of a search
node checks/keeper/index.mjs <folder> on    # turns it on
node checks/keeper/index.mjs <folder> try   # it only prints what it would send and where it would move main
```

The folder has `config.json`. [The start of the program](../checks/keeper/index.mjs) describes its fields. The program that runs a check alone gets SIGTERM when the keeper does not need the result any more, also when somebody turns the keeper off. It must then take its job out of the queue of the build machine. In `state.json` you find the open faults and the runs of each unstable check. A search that was interrupted goes on from there. The mode `try` has its own `tried.json`.

## Checks

The unit tests use a simulated host and need no agent and no browser:

```sh
node --test checks/*.test.mjs
```

The browser checks need `playwright-core` with its Chromium, and the Segoe UI fonts. They take all processors for some minutes, so they start only on a machine that you mark for them. Set these variables there, or write them to `.local/checks.env`:

| Variable | Value |
| --- | --- |
| `CHECKS_MACHINE` | `1` |
| `NODE_PATH` | The folder with `playwright-core` |
| `CHROMIUM_PATH` | Another Chromium, optional |
| `FONTCONFIG_FILE` | A configuration with the Segoe UI fonts |

```sh
node checks/run.mjs changed --jobs 2       # the checks that your change can break
node checks/run.mjs chat-settings projects # some of them
node checks/run.mjs all --jobs 8           # all checks
node checks/run.mjs embeds --delay 150     # each message of the host comes 150 ms later
node checks/run.mjs embeds --slow 6        # the page gets a sixth of a processor
node checks/run.mjs embeds --times 20      # twenty times
node checks/states.mjs                     # opens each state of the program, see states.md
```

Use `changed` for your work. CI runs all checks, so do not run them all by hand.

Each check has a browser of its own, so they can run at the same time. Each run also starts a preview of its own on a free port, so runs of several checkouts do not meet.

A check must pass on a slow machine too, or a red run says nothing about the app. It waits for the state that it needs and not for a time: for the answer of the host, for the place of the caret or for the drawn page. Try a new check with `--delay 150` and on two processors: `taskset -c 0,1 node checks/run.mjs <names> --jobs 2`. The prototype has no host, so `--delay` changes nothing in its checks. `--slow 6` works for them too.

A check that fails only sometimes has a cause as well: the check does not wait for something, or the app has a rare fault. Make the failure occur first, with `--slow`, `--delay` or `--times`. A longer limit or a second try only hides it. [The workflow repeat](../.github/workflows/repeat.yml) runs the checks of a branch many times on the machines of CI, which are slower than most others:

```sh
gh workflow run repeat --ref <branch> -f checks="comment-window files-disk" -f times=20
```

### Checks of a change

`changed` takes the commits since your branch left `origin/develop`, the edits on disk and the new files. It names these files, the checks that it selects and the reason for each. In a checkout of `develop` that has no own commits, name the start: `changed --since HEAD~1`.

A copy of a commit without the Git history, such as a job on another machine, cannot select. Select in your checkout, which needs no browser, and give the names to the job:

```sh
names=$(node checks/run.mjs changed --list)   # only the names; the reasons go to stderr
```

It is empty when no browser check uses the changed files, such as documents.

[selection.mjs](../checks/lib/selection.mjs) needs no list of its own:

| Changed file | Selected checks |
| --- | --- |
| A check, or a program that checks load | Each check that loads it, directly or through another file |
| A file of the page | The seven checks that share the most rare names with the changed lines, with the path or with a part of [the source map](./source-map.md), and `live` and `app-page`, which open the whole page |
| A source that neither way knows | All checks. The command names the file |

A new check needs no entry, but its line in the source map helps to find it.

The selection is a good guess and not a proof. In the last 200 commits before 2026-12-29, it found 73 of the 95 checks that a commit changed together with the page, and all of the five known breaks, one of them only because an unknown source selected all checks. The median was 9 checks for a change of the page, and 166 of 199 commits selected less than 10. So CI keeps the full run. [The unit test](../checks/selection.test.mjs) has the five breaks.

A record of the lines that each check really runs was not better: it found one check more of 46. Nearly every check runs the common lines of the page, and the record would need a full run after each merge.

### Load of the page

[page-load](../checks/page-load/index.cjs) measures how much of a processor the page takes while many agents work. It records the chats of this machine for some minutes and plays them to the page, so two versions get the same messages at the same times:

```sh
node checks/page-load/index.cjs record .local/load.jsonl                       # needs a running app with agents at work
node checks/page-load/index.cjs play .local/load.jsonl --open "Fix the cart"   # with this chat on the screen
```

- Compare two versions on the same machine, twice each. A busy machine makes the same page several times more expensive.
- A recording has real chats. Keep it in `.local/`.
- Each `<svg>` of the page costs time in each picture that the browser draws, also when it is hidden or in the page of another chat. So a drawing that stands on each row, such as [the chevron](../src/chevron.js) or [the signs on a step](../src/step-signs.js), is a mask. Ordinary elements cost nearly nothing there.

### Messages of the agents

[The list of the messages](../src/real/messages.js) names everything that an agent can send. Each entry has the module that reads the message, the task that adds its view, or the reason why the user does not need it. So no message gets lost without a trace:

- [The unit test](../checks/agent-message-list.test.mjs) compares the list with [the names of ACP](../checks/lib/acp-names.json) and with what the reader really reads. When you add a handler, change the entry too.
- [acp-names](../checks/acp-names.cjs) compares these names with the schema that Circus Core has in the version of [core.mjs](../src/real/core.mjs). It fails when a newer core has another release. Then run `node checks/acp-names.cjs --write`, and the unit test names each new message.
- A message without a handler leaves one line in the console of the page. A message without a session goes to all pages, and `watchNews` of [link.js](../src/real/link.js) reads it. Each name comes only once, because an extension can send its state many times in a second.

No file of the schema tells our own additions, so add a new one to the list by hand.

### Checks with real agents

Most checks play the agent. [real-agents](../checks/real-agents.cjs) runs [everything together](../checks/lib/real-app.cjs): the page, the watcher, Circus Core with its agent host, and Pi. It sees the faults between the parts. Only the window of Windows is played, and [the model](../checks/lib/scripted-model.cjs) is a local server with fixed answers, so a run costs nothing and always gives the same result.

- Circus Core has the version that [core.mjs](../src/real/core.mjs) asks for, so the check also shows that this version is new enough. The version of Pi is in [real-tools.cjs](../checks/lib/real-tools.cjs).
- The first run on a machine downloads both into `~/.cache/circus-checks`. `CHECKS_TOOLS` names another folder.
- Each scenario has a home, a core and a window of its own, so [three of real-agents play at the same time](../checks/lib/scenarios.cjs). At the end all of its processes stop. It needs Linux.

[core-update](../checks/core-update.cjs) uses the same parts with a Circus Core from before this version. Its release does not come at first. The chats work, and the update comes during the work of an agent. The list of the window goes to the core only after it.

[shared-list](../checks/shared-list.cjs) uses the same parts with a second app: another page with a watcher and a profile of its own on the same core. It checks that both show the same projects, chats, drafts, comments and questions.

CI runs all of them on GitHub for each push to `develop`, for each pull request and every night, see [ci.yml](../.github/workflows/ci.yml). Six machines share the browser checks. [parts.mjs](../checks/lib/parts.mjs) divides them by the times in `checks/lib/times.json`, so that all machines end at about the same time. A new check needs no entry. When one part takes much longer than the others, read the times of the last green run again with `node checks/times.mjs`. There the font is Selawik, which has the letter widths of Segoe UI. The browser, the packages of the system, the font, Circus Core and Pi come from the cache of GitHub, see [checks-tools](../.github/actions/checks-tools/action.yml). Only the first run after a change of a version or of the machine image downloads them, because a download can hang or fail. If a night fails, [nightly.yml](../.github/workflows/nightly.yml) opens an issue with the label `nightly`, and the GitHub intake service of the owner sends an email, also for a night without a run. The next night that passes closes the issue. The same report reads the nightly run of Circus Core.

### The Windows program

The nightly run also calls [release.yml](../.github/workflows/release.yml). It runs all checks on the commit of `main`, builds [a release for Windows](./architecture.md#a-release-for-windows), looks in it for [secrets, private paths and missing notices](../checks/release-content.mjs), and [installs it](../checks/release-install.mjs) with an update from the last release, also without Circus Core and over an older one. Then it publishes the release and keeps the last 14. The variable `CIRCUS_RELEASES` of the repository must be `on` for this. For a test, start it by hand with another branch: it publishes only `main`, and the files are an artifact of the run.

[windows.yml](../.github/workflows/windows.yml) builds the Windows program and runs these checks when a file of the program changes. The nightly run has it only as a part of a release. You can also start each check by hand:

- `dotnet run --project checks/windows-start -- <Circus.exe> <picture>` starts a built program with the Circus Core of Windows, waits until its window shows the message field, saves a file from the page into the folder for downloads and one into a chosen folder, presses a notification of Windows with the real mouse (not on a server, such as in CI, because it shows none), takes a picture of the screen and closes the window. Then it starts the program again with a watcher of its own and checks that a newer page waits for **Update**. The same program in the folder `CircusPrototype` must show the page at once. It needs a visible desktop that nobody uses. The program keeps its data next to its file, so give it a new build and not the installed app. CI keeps the picture for seven days.
- `dotnet run --project checks/agent-place` checks where the app looks for its agents, local diagnostics, crash notes and the report ZIP. On Windows it also checks crash dumps. To drop a real ZIP into a local Chromium form on Linux, run `FEEDBACK_WRITER="$PWD/checks/agent-place/bin/Debug/net10.0/AgentPlace" node checks/feedback.cjs` after that check.
- `dotnet run --project checks/recorder -- <Circus.exe>` checks the files of the recordings, the way to a played Super Whisper and the process that records. Without the program it checks only the files, on each system. CI has no microphone, so a real recording needs a computer with one: the check records two seconds and deletes them.
- `dotnet run --project checks/passwords` checks the import and the encrypted store of the passwords. It runs only on Windows, where the encryption is.
- `dotnet run --project checks/extension-databases` checks the databases of the extensions on any system.
- `dotnet run --project checks/folder-dialog -- <WSL distribution> <folder in it>` opens the folder dialog of Windows and compares the paths that come back. It runs only on Windows with WSL. CI installs a small Alpine Linux in WSL 1 for it, because WSL 2 can freeze the runners of GitHub.

## The package for npx

`node tools/npm-package.mjs <folder>` builds the package `circus-app`. Its version is `0.2.` and the number of commits, so a later commit always has a higher one. The text on its page at npm is [npm-readme.md](../tools/npm-readme.md).

[The workflow npm](../.github/workflows/npm.yml) tries the package on Linux and Windows computers that have nothing of Circus: the install of Circus Core, the start, the shortcut and an update. Do not start [its check](../checks/npm-package.mjs) on your own computer, because it installs and removes programs.

To publish, use a commit of `develop` with a green run of this workflow:

1. `node tools/npm-package.mjs /tmp/circus-npm`
2. `npm publish /tmp/circus-npm --access public`

## Architecture map

[The map](./architecture/map/) has a draw.io file for each page and their order in `order.json`. This command opens all pages together in the draw.io editor at http://localhost:41785/:

```sh
node docs/architecture/edit.mjs
```

Add the ID of a page to open it directly, such as http://localhost:41785/#extensions. The ID is in the `<diagram>` element of the page.

Edits in the browser save to the file, and changes of the file show in the browser. The editor itself loads from `embed.diagrams.net`, so it needs a network connection. The map stays in the browser and in the file.

## Architecture from the code

[circus-architecture](https://github.com/alexshpunt/circus-architecture) is a repository of its own. It reads the real structure out of the code of the app and of Circus Core and shows it as a graph. Clone it next to this checkout and run its commands in here, also in a worktree:

```sh
git clone https://github.com/alexshpunt/circus-architecture ../architecture && npm ci --prefix ../architecture
node ../architecture/cli.mjs serve                          # the graph, http://localhost:41786/
node ../architecture/cli.mjs show src/chat.js               # what the file uses, and what uses it
node ../architecture/cli.mjs check --since origin/develop   # the faults that this commit did not have
```

Its [README](https://github.com/alexshpunt/circus-architecture#readme) has all commands, the rules of the check and what the tool does not see. Its skill [circus-architecture](https://github.com/alexshpunt/circus-architecture/blob/main/.agents/skills/circus-architecture/SKILL.md) tells an agent how to ask questions of its own.

CI compares each push to `develop` and each pull request with the state before it, in the job `architecture`. It only warns: new faults are annotations and a list in the summary of the run, and nothing fails because of them. CI has only the app, so it does not check the links to Circus Core.

## UI kit

The UI kit is one page with the typical elements of the product, their states and ready combinations. It takes the styles, icons and menus from `src/`, so a change there shows in the kit too. Elements that the product does not have yet are marked as proposals. Their styles are in [proposals.css](../kit/proposals.css).

```sh
node kit/preview.mjs   # http://localhost:41784/, reloads on changes
node kit/build.mjs     # writes .local/ui-kit.html
node checks/run.mjs ui-kit
```
