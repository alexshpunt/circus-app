# Circus

Use the skill [circus-interface](./.agents/skills/circus-interface/SKILL.md) and read [the design](./docs/design.md) before you change the interface and [the architecture](./docs/architecture.md) before you change how the parts work together. [Development](./docs/development.md) has the build and the checks. [Where the code is](./docs/source-map.md) lists the files of each part.

## A change

Make each change in a short worktree of its own. Several agents work at the same time, and in one checkout their unfinished work gets into the commits and the checks of the others.

```sh
node tools/change.mjs start keep-the-cart   # makes ../app-keep-the-cart from develop
node tools/change.mjs finish                # in that folder, after your commits: merges, tests, pushes to develop, removes the folder
```

- Use the full path of the worktree in each command and for each file. The folder of your chat is the shared checkout.
- Change and commit nothing in the shared checkout. It only follows `develop`. Changes that you find there belong to another agent.
- Finish as soon as one part works, and start again for the next part. An old worktree gets conflicts.
- Bring only a complete change to `develop`, never to `main`. Circus Dev, one of [the two apps](./docs/architecture.md#two-apps-next-to-each-other), offers it to the user at once, behind the button **Update**.
- `start` tells which files others change now, and a commit tells who else changes the files in it. Before you change a file much, ask with `node tools/change.mjs others src/chat.js`. At **the same lines**, read the other version and agree with its chat. Nobody has to wait.
- Do not wait for others or for CI. [The rules](./docs/development.md#branches) say which failures are your work.
- Each commit names its chat. `node .githooks/chat.mjs <commit>` gives you its address, so ask there about a change of another agent.

## Structure

- Before you change how files work together, ask what uses them: `node ../architecture/cli.mjs show src/chat.js`. After it, `check --since origin/develop` finds new circles, crossed borders and names that nothing declares. To examine or plan the architecture, read `../architecture/.agents/skills/circus-architecture/SKILL.md`. If the folder is missing, [clone it](./docs/development.md#architecture-from-the-code).
- Give each screen, panel, control and state a module of its own. Keep its markup, styles and behavior together. Keep the composition in the parent and shared elements in the kit.
- No tracked file has more than 1,000 lines, except lock files. The [hook](./docs/development.md) refuses it. Split by responsibility, and do not compress source to meet the limit.
- `prototype.html` is built by `node src/build.mjs` and is not in Git. Never edit it by hand.
- Register a new file in `src/editor/vendor/modules.json`, or next to it in `agent-modules.json` for a file of `src/real/` or `src/agents/` and in `work-modules.json` for a view of what the agents keep in Circus Core and in `settings-modules.json` for a page of the settings or a tip. `node checks/module-lists.test.mjs --write` puts it into its place. Also update [the list of the files](./docs/source-map.md).
- A new file that the watcher imports also goes into `windows/watcher-files.txt`.
- What the agent must know about an extension is in its `circus.instructions`, which are short, and in its skill, `skill/SKILL.md`, which has all the rest: see [docs](./docs/extensions.md#what-the-agent-has-to-know). Change both in the same commit as the behavior. When you add or change something that an answer can show, the instructions also need an example.
- What the agent must know about `circus` itself is in the skills of Circus Core, which `circus --skill` lists. A new or changed command of Circus Core changes its skill in the same commit. The guide has only the start and the end of a helper, and that `circus` can get new commands.
- Put samples only into files that [the list of stand-ins](./src/app/stand-ins.mjs) replaces in the app.

## Reuse elements

Before you add an element, look for one that does the same work in the UI kit and in `src/`. Search by what it does, not by the place where you need it.

1. If the element exists, use the same module, styles and behavior. If it is tied to its first place, extract it into a shared module and use it in both.
2. If it does not exist, build it by [the principles](./docs/design.md).
3. If the principles do not cover the case, update them and the UI kit in the same commit.

Blocks marked as proposals in the kit are not a part of the product.

- A button with only an icon is always [icon-button.js](./src/icon-button.js). Do not set the size of its plate or icon where it stands.
- Everything that opens has the chevron from [chevron.js](./src/chevron.js), on the right of its name. The only cross is in [cross.js](./src/cross.js).
- Every field for free text is [answer-field.js](./src/editor/answer-field.js), the message field in a block, or [text-field.js](./src/editor/text-field.js) where only text can go. Switch off there what a place cannot take, and do not build a second field. [Why](./docs/design.md#one-field-for-text).
- Every tab, in every row, is from [look.js](./src/tabs/look.js).
- Every button has a `title`. [tooltip.js](./src/tooltip.js) shows it.
- A menu of the right button opens with [at-pointer.js](./src/at-pointer.js). An opened block scrolls into view with [reveal.js](./src/reveal.js).

## Verify

- Try each changed flow with the mouse and the keyboard, in a narrow and in a wide window. Include delays, a failure, a cancellation and a retry.
- Extend a check in `checks/` instead of writing a script for one use. Take the browser of the checks from [browser.cjs](./checks/lib/browser.cjs).
- A new error, menu, dialog, view or kind of step gets an entry in `src/states/catalog/` in the same commit, see [the states](./docs/states.md). The user looks for faults there, and CI refuses a changed line of the interface that no state shows.
- [insets](./checks/insets.cjs) measures the gaps and the icons. Add each new bar or card with buttons to its views.
- The checks and the prototype at `/` never reach a real model. Only [real-agents](./checks/real-agents.cjs), [core-update](./checks/core-update.cjs) and [shared-list](./checks/shared-list.cjs) start a real agent, and its model has fixed answers.
- Never commit a recording of a real session, a real screenshot or another private file. Keep them in `.local/`.

## Documentation

Write documents and comments in plain English. Put a lasting decision with its reason into the page that owns the topic, in the same commit as the change. When a discussion needs a drawing, add a page to [the architecture map](./docs/development.md#architecture-map).

## User guide

The agents explain Circus to the user from the pages in `src/built-in/guide/pages`. The first line of each page names the files that it describes. When you change what the user sees or does there, change the page in the same commit. A new page also goes into `files` of the `package.json` next to it. `checks/guide.test.mjs` finds a name or a key that the app does not have, but not a wrong description.
