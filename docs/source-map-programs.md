# Where the code of the programs is

[The first page](./source-map.md) has the other parts and the rule for a new line.

## Launcher and session

- [window](../src/frame.html)
- [behavior](../src/prototype.js)
- [clown of the empty chat](../src/circus.js)
- [running clown](../src/circus-runner.js)
- [the wait with it](../src/clown-wait.js)
- [shared controls](../src/kit.js)
- [icon button](../src/icon-button.js)
- [chevron](../src/chevron.js)
- [focus of text fields](../src/field-focus.js)
- [number field](../src/number-field.js)
- [row above the message field that opens](../src/field-row.js)
- [scroll to an opened block](../src/reveal.js)
- [its check](../checks/reveal.cjs)
- [action icons](../src/action-icons.js)
- [buttons of other parts over a selected text](../src/selection-actions.js)
- [line drawings](../src/minimal-icons.js)
- [flat drawings](../src/flat-icon.js)
- [sign of "Go to"](../src/goto-icon.js)
- [styles](../src/kit.css)

## Updates

- [follows main](../src/follow.mjs)
- [builds after a commit](../src/publisher.mjs)
- [package](../windows/build-package.sh) for [a commit](../windows/publish.sh) and for [a release](../windows/release.sh)
- [command that installs a release](../windows/get.ps1)
- [check and preparation](../windows/Updates.cs) with [the installed core](../windows/CoreProgram.cs)
- [the version of a program](../windows/ProgramVersion.cs)
- [installation and return](../windows/Installer.cs)
- [when it installs](../windows/UpdateControl.cs)
- [folders](../windows/InstallFolder.cs)
- [button and question](../src/updates/button.js)
- [settings](../src/updates/settings.js)
- [sample](../src/updates/source.js)
- [browser check](../checks/updates.cjs)
- [package check](../checks/package.test.mjs)
- checks of [the files of a release](../checks/release-content.mjs) and [its installation](../checks/release-install.mjs)

## UI kit

- [blocks](../kit/sections)
- [page](../kit/page.js)
- [proposed controls](../kit/proposals.css)
- [composition](../kit/compose.mjs)
- [build](../kit/build.mjs)
- [browser check](../checks/ui-kit.cjs)

## Extensions

- [interface and first design](./extensions.md)
- [in one chat](../src/extensions/index.js)
- [calls](../src/extensions/api.js)
- [their tabs](../src/extensions/tabs.js)
- [comments on tabs and views by default](../src/extensions/plain-comments.js)
- [their check](../checks/extension-comments.cjs)
- [that of a tab with several things](../checks/comment-places.cjs)
- [own comments](../src/extensions/comments.js)
- [built-in ones](../src/extensions/bundle.mjs)
- [what their half for `circus` gets](../src/extensions/core-kit.js)
- [their check](../checks/built-in.test.mjs)
- [switches](../src/extensions/switches.js)
- [the half next to the sidebar](../src/extensions/window.js) with [what the sidebar gives it](../src/sidebar/extensions.js)
- [its check](../checks/extension-window.test.mjs)
- [their blocks in the text](../src/extensions/blocks.js)
- [check](../checks/extension-blocks.cjs)
- [what they put below a message](../src/extensions/footers.js)
- [answer field](../src/editor/answer-field.js)
- [content split](../src/panels/content-split.js)
- [what the user typed in their views](../src/extensions/fields.js)
- [errors](../src/extensions/views.js)
- [packages and files](../src/real/extensions.mjs)
- [their check](../checks/extension-files.test.mjs)
- [servers of extensions](../src/real/servers.mjs)
- [their check](../checks/extension-servers.test.mjs)
- [switches in Settings](../src/settings/extensions.js)
- [check](../checks/extensions.cjs)
- [the way to the half in Pi](https://github.com/alexshpunt/circus-core/blob/master/crates/agent-host/README.md#extensions)

## [Creative Studio](./extensions.md#creative-studio)

- [start](../src/built-in/creative-studio/index.js)
- [in the window](../src/built-in/creative-studio/window.js)
- [a file in its viewer](../src/built-in/creative-studio/viewer.js)
- [works of the prototype](../src/built-in/creative-studio/samples.js)
- [styles](../src/built-in/creative-studio/styles.js)
- [icons](../src/built-in/creative-studio/icons.js)
- [check](../checks/by-hand/studio.cjs)
- the programs for [the list of works](../src/built-in/creative-studio/server/assets.mjs) and [a viewer](../src/built-in/creative-studio/server/viewer.mjs) with [their web server](../src/built-in/creative-studio/server/serve.mjs)
- [the search for works](../src/built-in/creative-studio/server/works.mjs)
- [their check](../checks/studio-servers.test.mjs)
- what a viewer gets: [the look](../src/built-in/creative-studio/server/parts/circus.css) that [a tool](../tools/studio-look.mjs) takes from Circus, [own styles](../src/built-in/creative-studio/server/parts/viewer.css) and [the comments](../src/built-in/creative-studio/server/parts/frame-page.js)

## Real agents

- [connection through Circus Core](../src/real/core.mjs)
- [agents of one machine](../src/real/host.mjs)
- [instructions of projects for another machine](../src/real/project-instructions.mjs)
- [of all machines](../src/real/hosts.mjs)
- [their check](../checks/host-restart.test.mjs)
- [the line about a failed update](../src/real/core-notice.js) with [its check](../checks/core-update.test.mjs)
- [the one with a real core](../checks/core-update.cjs)
- [all parts together](../checks/real-agents.cjs) with [their start](../checks/lib/real-app.cjs)
- [the play of the scenarios](../checks/lib/scenarios.cjs)
- [the programs](../checks/lib/real-tools.cjs)
- [the model with fixed answers](../checks/lib/scripted-model.cjs)
- [a reload before the message arrives](../checks/reload-unsent.cjs)
- [journal by session](../src/real/index.mjs) with [what stays of its old lines](../src/real/lasting.mjs)
- [its check](../checks/journal-index.test.mjs)
- [page at /live](../src/real/routes.mjs)
- [link](../src/real/link.js)
- [chat](../src/real/chat.js)
- [conversation](../src/real/conversation.js)
- [all chats connect after a start](../src/sidebar/reconnect.js)
- [the page of a sleeping chat goes](../src/sidebar/unload.js)
- [older turns](../src/real/older-turns.js)
- [their check](../checks/older-turns.cjs)
- [pictures and files](../src/real/pictures.js)
- [the way of a file](../src/real/keep-file.js) to [the machine of the agent](../src/real/kept-files.mjs) with [its line](../src/message/attached-file.js)
- [their](../checks/kept-files.test.mjs) [checks](../checks/sent-files.cjs)
- [steps](../src/real/steps.js)
- [notices of the agent](../src/real/notices.js) with [their words](../src/notice/words.js) and the checks of [the session](../checks/notices.test.mjs)
- [the chat](../checks/notices.cjs)
- [silence of the agent](../src/real/silence.js) with its checks of [the session](../checks/silence.test.mjs)
- [the chats](../checks/silence.cjs)
- [login of the agent](../src/real/login.js) with [how an agent asks for it](../src/real/login-needed.js)
- [its](../checks/login.test.mjs) [checks](../checks/login.cjs)
- [a message that waits over a new start](../checks/waiting-message.cjs)
- [requests](../src/real/requests.js) with [their](../checks/real-requests.test.mjs) [checks](../checks/agent-requests.cjs)
- [the text of an extension for the message field](../src/real/offered-text.js)
- [its row](../src/real/offered-row.js) with [their](../checks/offered-text.test.mjs) [checks](../checks/offered-text.cjs)
- [list of all messages](../src/real/messages.js) with [its check](../checks/agent-message-list.test.mjs)
- [the names of ACP](../checks/lib/acp-names.mjs) with [theirs](../checks/acp-names.cjs)
- [options](../src/real/options.js)
- [how the page learns them](../src/real/learn-options.js)
- [skills and prompts](../src/real/commands.js) with [their](../checks/agent-commands.test.mjs) [checks](../checks/agent-commands.cjs)
- [window](../src/real/session.js)

## Chat of a commit

- [rules](./development.md#chat-of-a-commit)
- [hook that writes it](../.githooks/commit-msg)
- [command that finds it](../.githooks/chat.mjs)
- [check](../checks/commit-chat.test.mjs)

## [States of the program](./states.md)

- [panel](../src/states/shell.js) and its [page](../src/states/shell.html)
- [the list](../src/states/catalog/index.js)
- [how a state opens](../src/states/play.js)
- [the usual world](../src/states/world.js) with its [disk](../src/states/disk.js)
- [the hands of the user](../src/states/user.js)
- the simulated [Windows app](../src/states/window.js) and [agent host](../src/states/host.js)
- [build](../src/states/assemble.mjs)
- [check](../checks/states.mjs)
- [what ran in the page](../checks/lib/coverage.mjs)
- [what needs a state](../checks/lib/uncovered.mjs)
- [their test](../checks/states-coverage.test.mjs)

## Run of the checks

- [rules](./development.md#checks)
- [command](../checks/run.mjs)
- [checks that a change can break](../checks/lib/selection.mjs)
- [the change](../checks/lib/changes.mjs)
- [its check](../checks/selection.test.mjs)
- [parts for CI](../checks/lib/parts.mjs) with [their check](../checks/parts.test.mjs)
- [the times](../checks/times.mjs)

## A change from its start to develop

- [rules](./development.md#a-change)
- [start, finish and list](../tools/change.mjs)
- [what others change now](../tools/overlaps.mjs)
- [worktrees and their chats](../tools/worktrees.mjs)
- [check](../checks/change.test.mjs)
- [order of the lists of modules](../checks/module-lists.test.mjs)

## Keeper of develop

- [rules](./development.md#the-keeper-of-develop)
- [one look](../checks/keeper/index.mjs)
- [runs of CI](../checks/keeper/runs.mjs)
- [one check alone](../checks/keeper/alone.mjs)
- [search of the commit](../checks/keeper/search.mjs)
- [message](../checks/keeper/tell.mjs)
- checks of [the search](../checks/keeper.test.mjs) and [the messages](../checks/keeper-agents.test.mjs) in [their world](../checks/lib/keeper-world.mjs)

## Architecture from the code

- [rules](./development.md#architecture-from-the-code)
- in [a repository of its own](https://github.com/alexshpunt/circus-architecture)

## Installation of agents

- [composition](../src/agents/setup.js)
- [rows](../src/agents/setup-list.js)
- [output](../src/agents/setup-log.js)
- [dialog of the first start](../src/agents/setup-dialog.js)
- [hint of a new chat](../src/agents/setup-hint.js)
- [styles](../src/agents/setup-styles.js)
- [page of all agents](../src/settings/installed-agents.js)
- [page of one agent](../src/settings/agent-page.js)
- [installation through Circus Core](../src/real/installs.js)
- [logins](../src/real/agent-logins.js)
- [providers of Pi and OpenCode](../src/real/agent-providers.js)
- [the ways to log in](../src/real/login-ways.js)
- [questions to an agent](../src/real/agent-questions.js)
- [options for new chats](../src/real/agent-options.js)
- [sample](../src/agents/setup-source.js)
- [its states in the prototype](../src/review/agent-setup.js)

## Agents that the user adds

- [list, search and questions](../src/own-agents/settings.js)
- [form](../src/own-agents/form.js)
- [command in one line](../src/own-agents/command.js)
- [requests to Circus Core](../src/own-agents/client.js)
- [styles](../src/own-agents/styles.js)
- [sample](../src/own-agents/samples.js)
- [states](../src/states/catalog/own-agents.js)
- [check](../checks/own-agents.test.mjs)
- [marks of all agents](../src/agents/marks/README.md), a pack of SVG files with its [list](../src/agents/marks/pack.json) and its [check](../checks/agent-marks.test.mjs)

## Sandboxed reviews

- [desktop](../src/sandbox/desktop.js)
- [session](../src/sandbox/session.js)
- [browser check](../checks/plannotator.cjs)

## Packaging

- [assembly](../src/assemble.mjs)
- [page of the app](../src/app/stand-ins.mjs)
- [build](../src/build.mjs)
- [preview server](../src/preview.mjs)

## Libraries

[packages.json](../src/editor/vendor/packages.json) lists the bundled dependencies of the editor, and [modules.json](../src/editor/vendor/modules.json) the modules of Circus itself, and [agent-modules.json](../src/editor/vendor/agent-modules.json) those of the agents and of the connection to them, and [work-modules.json](../src/editor/vendor/work-modules.json) the views of what the agents keep in Circus Core, and [settings-modules.json](../src/editor/vendor/settings-modules.json) the pages of the settings and the tips. Each package runs in its own CommonJS scope. For larger packages, assembly joins named sections in upstream order before wrapping them. Keep the [dependency lock](../src/editor/package-lock.json) and [third-party notices](../THIRD-PARTY-NOTICES.md) with the sources.

The colors of code use [highlight.js](../src/steps/vendor/highlight.js) with its common languages. [All others](../src/steps/vendor/highlight-languages.js) are a megabyte, which makes the start of a chat slower. So they stand once in the page around the chats, and a chat takes them when a file or a code block needs one. To update them, use [build-highlight.mjs](../src/steps/vendor/build-highlight.mjs). JavaScript, TypeScript, JSON and shell have [a reader of our own](../src/steps/highlight.js), because a readable script in a step needs its parts and highlight.js does not find the command in a line.

The 3D viewer in Files uses a packed copy of [three.js](../src/document-review/vendor/three.js). It unpacks only when a model opens. To add a part of the library or to update it, use [build-three.mjs](../src/document-review/vendor/build-three.mjs).
