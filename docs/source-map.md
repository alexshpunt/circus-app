# Where the code is

Three pages list the files of each part:

- this page: the window around the chats, its panels and its views
- [a chat](./source-map-chat.md): the conversation, the message field and what belongs to one chat
- [the programs](./source-map-programs.md): the start, the updates, the extensions, the agents, the checks and the libraries

Each line has one file or one small group of files. Git joins the lines of two branches by itself, so keep one line for each new file.

## Simulated windows and review controls

- [desktop](../src/desktop.html)
- [review bar and simulated agent](../src/review)
- [clock](../src/clock.js)

## Workspace

- [spaces and chats](../src/workspace/index.js)
- [layout](../src/workspace/layout.js)
- [tabs](../src/workspace/tabs.js)
- [drag of a tab](../src/workspace/tab-drag.js)
- [drop places](../src/workspace/drop.js)
- [lines between the panes](../src/workspace/sashes.js)
- shared with the side panel, [the same in the page of an extension](../src/workspace/panes.js)
- [styles](../src/workspace/styles.js)
- [shared styles](../src/workspace/tile-styles.js)
- [check](../checks/workspace.cjs)

## Phone

- [decision](./design-window.md#on-a-phone) and [drawing](./architecture/map/phone.drawio)
- [what a phone is, and its scale](../src/phone/index.js)
- [order of the panels and back](../src/phone/window.js) with [styles](../src/phone/window-styles.js)
- [a chat and its work](../src/phone/chat.js) with [styles](../src/phone/chat-styles.js) and [Back](../src/phone/back-button.js)
- [styles of the views of the work](../src/phone/work-styles.js), and [what is open there](../src/phone/open-tabs.js)
- [a picture under two fingers](../src/phone/pinch.js)
- [styles of the list](../src/phone/list-styles.js)
- [swipe](../src/phone/swipe.js)
- [motion of the panels](../src/phone/slide.js)
- [selected text](../src/phone/selection.js)
- [the two buttons below the message field](../src/phone/choices.js): [agent, model and level](../src/phone/agent-sheet.js), and [folder and computer](../src/phone/place-sheet.js), with [styles](../src/phone/choice-styles.js)
- [menus from below](../src/phone/sheet.js) with [styles](../src/phone/sheet-styles.js)
- [menu of a finger that stays](../src/phone/long-press.js)
- [page that stands still](../src/phone/still-page.js)
- [phones on a computer](../tools/phone-sizes.html)
- [states](../src/states/catalog/phone.js)
- [check](../checks/phone.cjs)

## Test sidebar

- [tree](../src/sidebar/rows.js)
- [new chats that keep their row](../src/sidebar/draft-rows.js) with their check in [archive](../checks/archive.cjs)
- [visibility and width](../src/sidebar/panel.js)
- [appearance](../src/sidebar/appearance.js)
- [sessions](../src/sidebar/sessions.js)
- [choices of the last launch](../src/sidebar/last-launch.js)
- [their check](../checks/last-launch.cjs)
- [check that the agent gets the shown model and level](../checks/new-chat-options.cjs)
- [fixtures](../src/sidebar/example.js)
- [clowns](../src/sidebar/clowns.js) with the [choice of their model](../src/sidebar/clown-choice.js)
- their [faces](../src/clowns/face.js)
- [records](../src/clowns/client.js)
- [samples](../src/clowns/samples.js)
- [check](../checks/clowns.cjs)
- [test](../checks/clowns.test.mjs)
- the routines of the clowns: [records](../src/clowns/routines.js)
- [schedule in words](../src/clowns/schedule.js)
- [runs in the sidebar](../src/sidebar/routines.js)
- [tab and rows in the chat](../src/built-in/clown-routines/index.js)
- [check](../checks/routines.cjs)
- [test](../checks/routines.test.mjs)
- [place of a menu below its button](../src/below-button.js)
- [drag](../src/sidebar/drag.js)
- [rows of a tab without an agent](../src/sidebar/tab-rows.js)
- [their check](../checks/sidebar-tabs.cjs)
- [browser and Windows bridge check](../checks/projects.cjs)

## Operations on the list

- [names and the shared fields](../src/sidebar/operations.js)
- [rows and their comparison](../src/list/rows.js)
- tests of [the rows](../checks/list-rows.test.mjs) and [the operations](../checks/list-operations.test.mjs)
- [part of other checks that finds a change without an operation](../checks/lib/operations.cjs)

## List of all windows and apps

- [decision](./architecture.md#all-windows-and-apps-of-a-computer-have-one-list)
- [copy and queue in the window](../src/list/copy.js)
- [exchange with Circus Core](../src/list/client.js)
- [its test](../checks/list-client.test.mjs)
- [pairs of IDs](../src/list/ids.js)
- [comparison of values](../src/list/same.js)
- [way of an own list into the common one](../src/list/adopt.js)
- [its test](../checks/list-adopt.test.mjs)
- [two changed drafts](../src/list/merge-drafts.js)
- [lists](../src/list/merge-lists.js) with [their test](../checks/list-merge-drafts.test.mjs)
- [start in the sidebar](../src/sidebar/sharing.js)
- [changes from another window](../src/sidebar/outside.js)
- [what a chat has besides its row](../src/sidebar/chat-parts.js)
- [its changes](../src/sidebar/shared-parts.js)
- [data of extensions](../src/extensions/stored.js)
- [check with two apps and a real core](../checks/shared-list.cjs)

## Agents

- [states and their words](../src/agents/state.js)
- [what the agent said last](../src/agents/words.js)
- [tooltip of a chat](../src/sidebar/agent-tip.js)
- [performance of the icons](../src/agents/performers.js)
- [signs in place of motion](../src/agents/sign-styles.js)
- [what a real agent waits for](../src/real/wait.js) with [its check](../checks/wait.test.mjs)
- [the turn in the chat](../src/agents/turn.js)
- [question, failure and current step](../src/agents/views.js)
- [card of a missing login](../src/agents/login-card.js)
- [the field for a long answer](../src/agents/answer-form.js)
- [plain words for a failure](../src/agents/failure-words.js)
- [cards](../src/sidebar/agents.js) and their [styles](../src/agents/row-styles.js)
- [archive](../src/sidebar/archive.js)
- also [of projects](../src/sidebar/project-archive.js) and [its trash](../src/sidebar/empty-archive.js)
- [close, open and delete of a project](../src/sidebar/closed-projects.js)
- [its check](../checks/archive.cjs)
- [hidden rows](../src/sidebar/hidden.js)
- [their check](../checks/hidden.cjs)
- [private projects](../src/sidebar/private.js)
- [their check](../checks/private.cjs)
- [helpers](./helpers.md) with their [rows](../src/sidebar/helpers.js)
- [folded card](../src/sidebar/folded.js)
- [terminals of the user under a chat](../src/sidebar/own-terminals.js)
- [styles](../src/sidebar/helper-styles.js)
- the [names before that of a chat](../src/panels/origin.js) with the [breadcrumbs](../src/breadcrumbs.js) and [their check](../checks/helpers.cjs)
- [the check of a folded project](../checks/folded-project.cjs)
- [questions at a row](../src/sidebar/question.js)
- [sample turns](../src/agents/samples.js)
- [check](../checks/agents.cjs)

## All tabs

- [look](../src/tabs/look.js)
- [mouse, menu and commands](../src/tabs/index.js)
- [keys](../src/tabs/keys.js)
- [keys in a chat](../src/tabs/chat-keys.js)
- [closed tabs](../src/tabs/closed.js)
- [text before the new chat is there](../src/workspace/type-ahead.js)
- [rows of the menu](../src/row-menu.js)
- [check](../checks/tab-rules.cjs)

## Right panel

- [tabs and resizing](../src/panels/panels.js)
- [new tab](../src/panels/new-tab.js)
- [a panel that is the whole page](../src/panels/alone.js)
- [cards that fold](../src/cards.js)
- [button of a row that leads to a chat](../src/chat-button.js)
- [panes](../src/panels/tiles.js)
- [their styles](../src/panels/tile-styles.js)
- [layout](../src/panels/panels.css)
- [shot list](../src/panels/shot-list.js)
- [the layout that a chat keeps](../src/panels/saved-layout.js)
- [its check](../checks/saved-layout.cjs)
- [a tab that goes along to another chat](../src/panels/held.js)
- [its check](../checks/held-panel.cjs)
- [check](../checks/panel-tabs.cjs)
- [check of the panes](../checks/panel-tiles.cjs)

## Menu of the right button

- [for any area](../src/context-menu.js)
- [chat text](../src/chat-text-menu.js)
- [clipboard check](../checks/copy-block.cjs)
- [place at the pointer](../src/at-pointer.js)
- [check](../checks/open-with.cjs)

## Look of the menus

- [rules](./menus.md)
- [element](../src/row-menu.js)
- [right button](../src/context-menu.js)
- [kit](../kit/sections/menus.js)

## Dialogs

- [rules](./design.md#overlays)
- [opening, and the press outside](../src/modal.js)
- [title, fields and buttons](../src/prompt-dialog.js)
- [styles](../src/dialog-styles.js)
- [check](../checks/folders.cjs)

## Choice of a folder

- [rules](./menus.md#choice-of-a-folder)
- [menu](../src/folders/index.js)
- [dialog of Windows](../windows/FolderDialog.cs)
- [dialog for other machines](../src/folders/dialog.js)
- [paths](../src/folders/paths.js)
- [last folders and the machine](../src/folders/source.js)
- [sample](../src/folders/samples.js)
- [styles](../src/folders/styles.js)
- [check](../checks/folders.cjs)
- [check of the dialog of Windows](../checks/folder-dialog/Program.cs)
- [check of the paths](../checks/folders.test.mjs)

## Open Session in a new chat

- [behavior](./open-session.md)
- [button, list and way into the chat](../src/open-session/index.js)
- [question about a terminal](../src/open-session/question.js)
- [sessions of a real agent](../src/real/earlier-sessions.js)
- [samples](../src/open-session/samples.js)
- [list of all agents in a running chat](../src/real/stored.js)

## History of the chats

- [which steps show](../src/work-group/filter.js)
- [step of a search](../src/real/found-steps.js)
- [what it found, and links to a step](../src/history/search-result.js)
- [way into another chat](../src/sidebar/found-step.js)
- [step System prompt changed](../src/real/prompts.js)
- [settings](../src/settings/history.js) with [the deleted chats](../src/sidebar/deleted-chats.js)
- [their check](../checks/deleted-chats.cjs)
- checks of [the window](../checks/kept-history.cjs) and [the steps](../checks/history-steps.test.mjs)

## Search

- [behavior](./search.md)
- [field and results in the sidebar](../src/sidebar/search.js)
- [where it looks](../src/sidebar/search-source.js)
- [the closed chats](../src/sidebar/closed-chats.js)
- [their styles](../src/sidebar/search-styles.js)
- [bar in a chat](../src/chat-find.js)
- [the field](../src/find-field.js)
- [its signs](../src/find-icons.js)
- [words and quotes](../src/find-text.js)
- [sessions of the agents](../src/real/session-list.js)
- [check](../checks/chat-search.cjs)
- [places of a text in elements](../src/find-places.js); the side panel: [start](../src/panel-find/index.js)
- [list over all tabs](../src/panel-find/list.js)
- [bar in a tab](../src/panel-find/bar.js)
- [what a view gives](../src/panel-find/parts.js)
- [in a web page](../src/live-page/find.js)
- [styles](../src/panel-find/styles.js)
- [check](../checks/panel-search.cjs)

## Menu of a chat

- [behavior](./chat-menu.md)
- [rows](../src/sidebar/chat-menu.js)
- [menus of the sidebar](../src/sidebar/menus.js)
- [check](../checks/chat-menu.cjs)

## Menu of a picture

- [copy and save](../src/picture-menu.js) with [the download](../src/save-file.js)
- [check](../checks/quoted-drawings.cjs)

## Drawing on any view

- [snapshots, tools and history](../src/built-in/annotations/drawing.js)
- [what a view shows](../src/snapshots/content.js)
- [picture of it](../src/snapshots/still.js)
- [styles](../src/built-in/annotations/drawing-styles.js)
- [check](../checks/snapshots.cjs)

## Browser, a [built-in extension](./extensions.md#built-in-extensions)

- [start](../src/built-in/browser/index.js)
- [sample pages with their view](../src/built-in/browser/samples.js)
- [content](../src/built-in/browser/pages.js)
- [bar](../src/built-in/browser/bar.js)
- [styles](../src/built-in/browser/styles.js)
- [check](../checks/browser.cjs)
- [check of the switch](../checks/browser-switch.cjs)
- [check of pages in other extensions and of a failure](../checks/extension-pages.cjs)

## Real web pages

- [tab and links](../src/built-in/browser/site.js)
- [addresses](../src/built-in/browser/address.js)
- [pages for all extensions](../src/web-pages/index.js)
- [their place and the menus above it](../src/web-pages/place.js)
- [host](../windows/WebPages.cs)
- [check](../checks/web-pages.cjs)

## Comments on web pages that run apart from Circus

- [comments, shared by the Browser and HTML files](../src/live-page/marks.js)
- [sheet under the page](../src/live-page/sheet.js)
- [styles](../src/live-page/styles.js)
- script inside the page: [events](../src/live-page/inside.js)
- [places](../src/live-page/anchors.js)
- [marks](../src/live-page/layer.js)
- [its text](../src/live-page/source.js)

## Comments on real web pages

- [comments, for the pages of all extensions](../src/extensions/page-comments.js)
- [comments of closed tabs, for all extensions](../src/extensions/comments.js)
- [script inside the page](../src/live-page/script.js)
- [host](../windows/PageScript.cs)
- check of [the Browser](../checks/site-notes.cjs) and of [another extension](../checks/extension-pages.cjs)

## HTML files

- [page with its files, in Files](../src/files/html.js)
- [frame of its own](../src/live-page/frame.js)
- [check](../checks/files-html.cjs)

## Files and their comments in extensions

- [viewer](../src/files/viewer.js)
- [kinds of files](../src/files/kinds.js)
- [place for comments](../src/contents/target.js)
- [calls for extensions](../src/extensions/comments.js)
- [check](../checks/file-views.cjs)

## Bookmarks of the browser

- [star](../src/built-in/browser/bookmark-star.js)
- [rows of an empty tab](../src/built-in/browser/bookmark-start.js)
- [store](../src/built-in/browser/bookmarks.js)
- [changes in all chats and windows](../src/built-in/browser/bookmark-changes.js)
- [check](../checks/browser-bookmarks.cjs)
- [check of the store](../checks/browser-bookmarks.test.mjs). The list and the suggestions are those of the browsing history

## Browsing history

- [address field with suggestions](../src/built-in/browser/address-field.js)
- [list of visits and bookmarks](../src/built-in/browser/history-view.js)
- [styles](../src/built-in/browser/history-styles.js)
- [store](../src/built-in/browser/history.js)
- [order and completion](../src/built-in/browser/suggest.js)
- [secrets in addresses](../src/built-in/browser/secrets.js)
- [sample](../src/built-in/browser/sample-history.js)
- [database of each extension](../windows/ExtensionDatabases.cs)
- [its check](../checks/extension-databases/Program.cs)
- [check](../checks/browser-history.cjs)
- [check of the store](../checks/browser-history.test.mjs)

## Saved passwords

- [settings and import](../src/built-in/browser/password-settings.js)
- [key in the bar](../src/built-in/browser/password-key.js)
- [link to the app and the sample](../src/passwords/source.js)
- [form of the site](../src/built-in/browser/inside/sign-in.js)
- host: [messages](../windows/PasswordDesk.cs)
- [CSV file](../windows/PasswordFile.cs)
- [its list during the import](../windows/PasswordOffer.cs)
- [encrypted store](../windows/PasswordStore.cs)
- [check](../checks/passwords.cjs)
- [check of the file and the store](../checks/passwords/Program.cs)

## Changes

- [files and comments](../src/changes/index.js)
- [comments on lines and words, shared with Files](../src/changes/line-notes.js)
- [one column and side by side](../src/changes/layout.js)
- [names of lines](../src/changes/lines.js)
- [styles](../src/changes/styles.js)
- [example files](../src/changes/example.js)
- [diff engine](../src/steps/diff.js)
- [check](../checks/changes.cjs). In a real chat: [what Git tells](../src/real/changes.mjs)
- [the view follows it](../src/changes/source.js)
- [comments find their lines again](../src/changes/places.js)
- [check](../checks/changes-disk.cjs) with [a temporary repository](../checks/lib/git-folder.mjs)
- [check of the reading and the places](../checks/changes-of-git.test.mjs)

## Open in another app

- [button and menu](../src/files/open-with.js)
- [apps and the last choice](../src/files/apps.js)
- [double click in the tree](../src/files/double-press.js)
- [check](../checks/open-with.cjs)

## Files

- [view](../src/files/index.js)
- [file tree](../src/files/tree.js)
- [its place](../src/files/tree-place.js)
- [styles](../src/files/tree-styles.js)
- shared with Changes and Memory, [filters of extensions](../src/files/filters.js)
- [code and text](../src/files/text.js)
- [the line that a link names](../src/files/show-line.js)
- [the file that an address means](../src/links/path.js)
- [pages of PDF, Word and slides](../src/files/pages.js)
- [workbooks](../src/files/sheet.js)
- [styles](../src/files/styles.js)
- [example project](../src/files/example.js)
- [sample scripts](../src/files/samples/scripts.js)
- [sample documents](../src/files/samples/documents.py)
- [the script that draws them](../src/files/samples/pages.mjs)
- [check](../checks/files.cjs)

## Files of a real chat

- [reading from the machine](../src/files/disk.js)
- [kinds of files](../src/files/formats.js)
- [loading and changes](../src/files/content.js)
- [places of comments after a change](../src/files/again.js)
- [folders that load when they open](../src/files/disk-tree.js)
- [films and moving pictures](../src/files/film.js)
- [sounds](../src/files/sound.js)
- [check](../checks/files-disk.cjs) with [played disks](../checks/lib/disk-app.cjs)
- [check of the reading and the places](../checks/disk-files.test.mjs)

## Documents of the agent in Files

- [what Files gets](../src/document-review/review.js)
- [where the views register for comments](../src/contents/index.js)
- [its check](../checks/contents.test.mjs)
- [what the annotator gets from Circus](../src/contents/annotators.js)
- [the comments that a chat keeps](../src/contents/kept.js)
- [start of the annotator](../src/built-in/annotations/index.js)
- [the core for its files](../src/built-in/annotations/core.js)
- [the check of its switch](../checks/annotations-switch.cjs)
- [the buttons in the bar](../src/built-in/annotations/bar-buttons.js)
- [comments over one view](../src/built-in/annotations/annotator.js)
- [their list and highlights](../src/built-in/annotations/notes.js)
- [selection and picking](../src/built-in/annotations/passages.js)
- [threads](../src/built-in/annotations/thread.js)
- [what a content tells about its places](../src/contents/places.js)
- [comments from earlier versions](../src/contents/old-marks.js)
- [pricing example](../src/document-review/pricing.js)
- [pictures](../src/document-review/picture.js)
- [their tools](../src/document-review/picture-tools.js)
- [the player for video and GIF](../src/document-review/player.js)
- [sounds](../src/document-review/sound.js)
- [their player](../src/document-review/sound-player.js) with [the controls of each sound](../src/sound-controls.js)
- [3D models](../src/document-review/model.js)
- [their comments](../src/document-review/model-marks.js)
- [Undo for both](../src/document-review/mark-history.js)
- [uses of a mark](../src/document-review/mark-uses.js)
- [example films](../src/document-review/film-sample.js)
- [clean shapes](../src/document-review/shapes.js)
- [example picture](../src/document-review/picture-sample.js)
- [browser check](../checks/document-review.cjs)
- [picture check](../checks/picture-review.cjs)
- [video check](../checks/film-review.cjs)

## Shortcuts

- [commands, conflicts and saved keys](../src/shortcuts.js)
- [settings](../src/settings/shortcuts.js)
- [word clicks](../src/contents/chat-places.js) and checks of [changes](../checks/settings.cjs)
- [comments](../checks/voice-comment.cjs)

## Tips

- [behavior](./design.md#tips)
- [what Circus teaches](../src/tips/catalogue.js)
- [when a tip comes](../src/tips/index.js)
- [what the user does and where the tip stands](../src/tips/watch.js)
- [card](../src/tips/card.js)
- [settings](../src/settings/tips.js)
- [check](../checks/tips.test.mjs)

## Tasks of the agents

- [start in a chat](../src/tasks/index.js)
- [what Circus Core tells](../src/tasks/client.js)
- [tab](../src/tasks/view.js) with its [list](../src/tasks/list.js) and the [filter](../src/tasks/filter.js)
- [page of a task](../src/tasks/page.js)
- [milestones and the way up to them](../src/tasks/milestones.js)
- [graph](../src/tasks/graph.js) with the [order of its cards](../src/tasks/graph-order.js)
- its [check](../checks/tasks-graph.cjs) and [test](../checks/graph.test.mjs)
- [row that unfolds](../src/tasks/fold-row.js) with [what a task shows in it](../src/tasks/peek.js)
- the [button to the page](../src/goto-button.js) and [what is open](../src/tasks/folds.js)
- [bar of the progress](../src/tasks/progress.js)
- [what a task took](../src/tasks/spent.js)
- [view Statistics](../src/tasks/statistics.js) with its [check](../checks/tasks-statistics.cjs)
- [test](../checks/statistics.test.mjs)
- [samples](../src/tasks/samples-spent.js)
- [start of a chat for a task](../src/tasks/start.js)
- [the copy in Linear in the settings](../src/tasks/copy-settings.js)
- [steps](../src/tasks/steps.js)
- [names, icons and times](../src/tasks/words.js)
- [styles](../src/tasks/styles.js)
- [samples](../src/tasks/samples.js)
- [check](../checks/tasks.cjs)
- [test](../checks/tasks.test.mjs)

## Instructions of the user

- [what Circus Core tells](../src/instructions/client.js)
- [field with its changes](../src/instructions/field.js)
- [rows in the answers](../src/instructions/notes.js)
- [file of a project](../src/instructions/project-file.js)
- [samples](../src/instructions/samples.js)
- [test](../checks/instructions.test.mjs)

## Memory of the agents

- [start in a chat](../src/memory/index.js)
- [what Circus Core tells](../src/memory/client.js)
- [places and rows of the tree](../src/memory/places.js)
- [tab](../src/memory/view.js)
- [pages](../src/memory/page.js)
- [rows in the answers](../src/memory/notes.js)
- [row of a change with Undo](../src/memory/change-row.js)
- [records that came with a message](../src/memory/recall-notes.js)
- [settings](../src/memory/settings.js)
- [choice of what picks the records](../src/memory/recall-settings.js)
- [form for a decision model of the user](../src/memory/model-form.js)
- [for which projects the settings of the records are](../src/memory/recall-scope.js)
- [how the records are picked](../src/memory/recall-rules.js)
- [try of a message](../src/memory/recall-trial.js)
- [a record and its place in the settings](../src/memory/settings-record.js)
- [the choice of one chat](../src/memory/chat-recall.js)
- [early start of its models](../src/memory/early-start.js)
- [what it needs from the list](../src/sidebar/memory.js)
- [names and times](../src/memory/words.js)
- [elements](../src/memory/dom.js)
- [styles](../src/memory/styles.js)
- [samples](../src/memory/samples.js)
- [check](../checks/memory.cjs)
- [test](../checks/memory.test.mjs)

## Title bar

- [layout](../src/titlebar/bar.html)
- [styles](../src/titlebar/bar.css)
- [caption](../src/titlebar/caption.js)
- [controls](../src/titlebar/controls.js)

## In a browser without the app

- [decision](./architecture.md#circus-in-a-browser-without-the-app)
- [server](../src/server.mjs)
- [its routes](../src/server/site.mjs)
- [who can use it](../src/server/access.mjs) with the checks for [this computer](../checks/server.test.mjs) and [other devices](../checks/server-outside.test.mjs)
- [page for a device without a key](../src/server/no-key.mjs)
- [its key and port](../src/server/kept.mjs)
- [start of the browser](../src/server/open-browser.mjs)
- [system and its commands](../src/server/system.mjs)
- [version and page of this copy](../src/server/release.mjs)
- [the server that runs already](../src/server/running.mjs)
- [install of Circus Core](../src/server/install-core.mjs)
- [shortcut and start at login](../src/server/shortcut.mjs)
- [address in Tailscale](../src/server/tailscale.mjs)
- [QR code](../src/server/qr.mjs)
- [icon](../src/server/icon.svg), [for Windows](../src/server/icon.ico) and [for a phone](../src/server/icon.png)
- [the connection of the page](../src/browser-window/transport.js)
- [the window](../src/browser-window/index.js)
- [check with a real core](../checks/server.cjs) and [its start](../checks/lib/real-server.cjs)
- [package for npx](../tools/npm-package.mjs), [its files](../tools/program-files.mjs), [its text](../tools/npm-readme.md) and [its check](../checks/npm-package.mjs)

## Windows

- [host](../windows/Program.cs)
- [frame](../windows/WindowFrame.cs)
- [windows that come back](../windows/OpenWindows.cs)
- [stored data](../windows/Profile.cs)
- [icon](../windows/icon.py)
- [the apps](../windows/Edition.cs) and their looks, [finished](../src/edition.js)
- [development](../src/edition-development.js)
- [prototype](../src/edition-prototype.js)
- [button in the taskbar](../windows/Taskbar.cs)
- [locks of both apps](../windows/MachineLocks.cs)
- [their use](../src/machine-locks.js)
- [check](../checks/two-apps.test.mjs)
- [WebView2](../windows/SessionWindow.cs)
- [addresses in the web that the page may read](../windows/WebServices.cs)
- [bridge](../src/windows.js)
- [what a window remembers, also in a browser](../src/window-memory.js)
- [check of the stored window](../checks/window-state.cjs)
- [check of the start](../checks/windows-start/Program.cs) and [of a notification](../checks/windows-start/Notification.cs)
- [place of the agents](../windows/AgentPlace.cs)
- [its check](../checks/agent-place/Program.cs)
- [start of the watcher](../windows/Watcher.cs)
- [Node.js for it](../windows/NodeProgram.cs)
- its [pipe](../src/app-pipe.mjs)
- the programs [in WSL](../src/windows-preview.mjs) and [on Windows](../src/windows-agents.mjs)

## Themes

- [fields and files](../src/themes/model.js)
- [saved choices and agent settings](../src/themes/store.js)
- [kit tokens](../src/themes/look.js)
- icons as characters: [the sets](../src/themes/glyphs.js), [their drawings](../src/themes/glyph-sets.js), and [the program](../tools/glyphs/make.py) that makes them from [the table](../tools/glyphs/names.txt)
- Terminal: [states of other places in this style](../src/states/catalog/terminal-style.js), [the page](../src/themes/terminal.css), [the sidebar](../src/themes/terminal-sidebar.js) and [the old monitor](../src/themes/old-monitor.js)
- [palettes](../src/themes/palettes.js)
- [the former themes of the terminals](../src/themes/former-terminals.js)
- [preview and controls](../src/settings/themes.js)
- [files and recovery](../checks/themes.test.mjs)
- [window check](../checks/themes.cjs)
- [contrast checks for controls](../checks/lib/theme-contrast.cjs)
- [sidebar cards](../checks/lib/sidebar-contrast.cjs)
- [open files](../checks/lib/file-contrast.cjs) with [the palettes that they try](../checks/lib/palettes.cjs)

## Terminals

- [start](../src/built-in/terminals/index.js)
- [row above the message field and rows of a new tab](../src/built-in/terminals/terminals.js)
- [their tabs](../src/built-in/terminals/tabs.js)
- [a terminal with its line](../src/built-in/terminals/pane.js)
- [its screen](../src/built-in/terminals/screen.js)
- [its links](../src/built-in/terminals/links.js) and [the files among them](../src/built-in/terminals/paths.js) with [their check](../checks/terminal-links.test.mjs)
- [copy of a selection](../src/built-in/terminals/selected.js)
- [its buttons](../src/built-in/terminals/tools.js)
- [what runs, ends and fails](../src/built-in/terminals/work.js)
- [cleared ones](../src/built-in/terminals/cleared.js)
- [message about the typing](../src/built-in/terminals/typed.js)
- [words](../src/built-in/terminals/text.js)
- [settings](../src/built-in/terminals/settings.js) with [their values](../src/built-in/terminals/look.js)
- [fonts of the computer](../src/built-in/terminals/installed.js)
- the engine wterm: [code](../src/built-in/terminals/engine.js)
- [libghostty](../src/built-in/terminals/engine-core.js)
- [styles](../src/built-in/terminals/engine-styles.js)
- [what an agent tells about them and about other work in the background](../src/real/background.js) with [its check](../checks/real-background.test.mjs)
- [those of the user](../src/real/own-terminals.js)
- the stream of a terminal: [in the page](../src/real/screens.js) and [in the watcher](../src/real/attachments.mjs) with [its check](../checks/terminal-stream.test.mjs)
- [samples](../src/terminal-samples/index.js)
- [check](../checks/agent-terminals.cjs)
- [check of those of the user](../checks/own-terminals.cjs)
- [check of the mouse in them](../checks/terminal-mouse.cjs)

## Moving figure of a clown

- [movement](../src/clown-figure/motion.js)
- [drawing](../src/clown-figure/figure.js)
- [place and state in the chat](../src/clown-figure/chat.js)
- [layers of the face](../src/clowns/face.js)
- [switch](../src/settings/clowns.js)
- [`circus clown move`](../src/built-in/clown-routines/core.ts)
- [check of the movement](../checks/clown-motion.test.mjs)
- [check in the chat](../checks/clown-figure.cjs)

## User guide and the clown that knows it

- [the pages](../src/built-in/guide/pages)
- [`circus guide`](../src/built-in/guide/core.ts)
- [the clowns that come with Circus](../src/clowns/built-in.js)
- [check of the pages](../checks/guide.test.mjs)

## Web search

- [start](../src/built-in/web-search/index.js)
- [page of the settings](../src/built-in/web-search/page.js)
- [form of a key](../src/built-in/web-search/key-form.js)
- [what is left](../src/built-in/web-search/credit.js)
- [samples](../src/built-in/web-search/samples.js)
- [check](../checks/web-search.cjs)
- [commands of `circus`](https://github.com/alexshpunt/circus-core/blob/develop/crates/agent-host/src/extensions/commands/built-in/websearch/core.ts)

## Workflow

- [start](../src/built-in/workflow/index.js)
- [list of the profiles](../src/built-in/workflow/page.js)
- [form of one](../src/built-in/workflow/editor.js)
- [agent, model and reasoning level](../src/built-in/workflow/choice.js)
- [where the profiles are](../src/settings/profiles.js)
- [check](../checks/workflow.cjs)
- [what the host does with them](https://github.com/alexshpunt/circus-core/blob/master/crates/agent-host/README.md)

## Feedback

- [sidebar and error prompts](../src/sidebar/feedback.js)
- [field selection](../src/sidebar/feedback-diagnostics.js)
- [pictures and ZIP](../src/sidebar/feedback-files.js)
- [local settings](../windows/FeedbackDiagnostics.cs)
- [event log](../windows/FeedbackLog.cs)
- [ZIP writer and drag](../windows/FeedbackFiles.cs)
- [diagnostic check](../checks/agent-place/FeedbackDiagnosticsCheck.cs)
- [ZIP check](../checks/FeedbackFilesCheck.cs)
- [crash note](../windows/CrashReport.cs)
- [states](../src/states/catalog/feedback.js)
- [browser check](../checks/feedback.cjs)

## Settings

- [row at the bottom of the sidebar](../src/sidebar/foot.js)
- [view](../src/settings/index.js)
- [search in the pages](../src/settings/search.js)
- [pages in place of the chats](../src/window-pages/index.js)
- [the check of a page of an extension](../checks/extension-page.cjs)
- [their rows in the sidebar](../src/sidebar/sections.js)
- [examples of the results](../src/settings/examples.js) with [the cards of the sidebar](../src/sidebar/samples.js)
- [instructions for all agents](../src/settings/instructions.js)
- [work summaries](../src/settings/summaries.js)
- [tools of the agents](../src/settings/codemode.js)
- [MCP servers for the scripts](../src/mcp/settings.js) with [the form and the servers of the agents](../src/mcp/add.js)
- [what Circus Core tells](../src/mcp/client.js)
- [samples](../src/mcp/samples.js)
- [styles](../src/mcp/styles.js) and the checks [of the page](../checks/mcp-servers.cjs)
- [with the real Circus Core](../checks/mcp-real.cjs)
- [limits](../src/settings/limits.js)
- [questions](../src/settings/questions.js)
- [notifications](../src/settings/notifications.js) with [when they come](../src/sidebar/notifications.js), [their sound](../src/chime.js), [the part of Windows](../windows/Toasts.cs) and the [check](../checks/notifications.cjs)
- [archive](../src/settings/archive.js) with [its choice](../src/sidebar/keep-closed.js)
- [projects](../src/settings/projects.js)
- [helpers](../src/settings/helpers.js) with [their choices](../src/sidebar/helper-look.js)
- [models of the agents](../src/settings/agents.js)
- [their menus](../src/settings/agent-menus.js)
- [where the settings are](../src/settings/source.js)
- [button of a choice](../src/settings/pick.js)
- [styles](../src/settings/styles.js)
- [browser check](../checks/settings.cjs)
