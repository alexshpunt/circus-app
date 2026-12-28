# Development

Enable the hook of the repository once in each checkout: `git config --local core.hooksPath .githooks`. The hook refuses a commit with a file of more than 1,000 lines, except lock files and the generated `prototype.html`.

Edit the sources in `src/`. Do not edit the generated pages. No package install is needed to assemble them.

```sh
node src/build.mjs          # writes prototype.html and windows/app.html
node src/build.mjs --check  # refuses old pages and a second version of shared elements
```

Commit `prototype.html` together with the change of its sources. `windows/app.html` is the page that the Windows build embeds.

`node src/preview.mjs --demo` serves [the prototype](./prototype.md) at http://localhost:41783/ and loads it again after each change. Without `--demo`, it also serves the page of the app with real agents at `/live`. The server listens on loopback only.

The Windows app shows the last commit of its checkout, not the files on disk. So an edit that is not complete cannot break the open window.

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
node checks/run.mjs all --jobs 8           # all checks
node checks/run.mjs chat-settings projects # some of them
```

Each check has a browser of its own, so they can run at the same time. Each run also starts a preview of its own on a free port, so runs of several checkouts do not meet. A check can fail on a loaded machine only. Run it alone before you look for a fault.

### A check with real agents

Most checks play the agent. [real-agents](../checks/real-agents.cjs) runs [everything together](../checks/lib/real-app.cjs): the page, the watcher, Circus Core with its agent host, and Pi. It sees the faults between the parts. Only the window of Windows is played, and [the model](../checks/lib/scripted-model.cjs) is a local server with fixed answers, so a run costs nothing and always gives the same result.

- Circus Core has the version that [core.mjs](../src/real/core.mjs) asks for, so the check also shows that this version is new enough. The version of Pi is in [real-tools.cjs](../checks/lib/real-tools.cjs).
- The first run on a machine downloads both into `~/.cache/circus-checks`. `CHECKS_TOOLS` names another folder.
- Each scenario has a home, a core and a window of its own. At the end all of its processes stop. It needs Linux.

CI runs all of them on GitHub for each push to `main`, for each pull request and every night, see [ci.yml](../.github/workflows/ci.yml). There the font is Selawik, which has the letter widths of Segoe UI. If a night fails, [nightly.yml](../.github/workflows/nightly.yml) opens an issue with the label `nightly`, and the GitHub intake service of the owner sends an email, also for a night without a run. The next night that passes closes the issue. The same report reads the nightly run of Circus Core.

### The Windows program

[windows.yml](../.github/workflows/windows.yml) builds the Windows program and runs these checks when a file of the program changes. It is not a part of the nightly run. You can also start each check by hand:

- `dotnet run --project checks/windows-start -- <Circus.exe> <picture>` starts a built program without agents, waits until its window shows the message field, saves a picture of the screen and closes the window. The program keeps its data next to its file, so give it a new build and not the installed app. CI keeps the picture for seven days.
- `dotnet run --project checks/passwords` checks the import and the encrypted store of the passwords. It runs only on Windows, where the encryption is.
- `dotnet run --project checks/extension-databases` checks the databases of the extensions on any system.
- `dotnet run --project checks/folder-dialog -- <WSL distribution> <folder in it>` opens the folder dialog of Windows and compares the paths that come back. It runs only on Windows with WSL. CI installs a small Alpine Linux in WSL 1 for it, because WSL 2 can freeze the runners of GitHub.

## Architecture map

[The map](./architecture/map/) has a draw.io file for each page and their order in `order.json`. This command opens all pages together in the draw.io editor at http://localhost:41785/:

```sh
node docs/architecture/edit.mjs
```

Add the ID of a page to open it directly, such as http://localhost:41785/#extensions. The ID is in the `<diagram>` element of the page.

Edits in the browser save to the file, and changes of the file show in the browser. The editor itself loads from `embed.diagrams.net`, so it needs a network connection. The map stays in the browser and in the file.

## UI kit

The UI kit is one page with the typical elements of the product, their states and ready combinations. It takes the styles, icons and menus from `src/`, so a change there shows in the kit too. Elements that the product does not have yet are marked as proposals. Their styles are in [proposals.css](../kit/proposals.css).

```sh
node kit/preview.mjs   # http://localhost:41784/, reloads on changes
node kit/build.mjs     # writes .local/ui-kit.html
node checks/run.mjs ui-kit
```
