# Where the code of a chat is

[The first page](./source-map.md) has the other parts and the rule for a new line.

## Long chats

- [turns that the browser leaves out](../src/far-turns.js)
- [check of slow style rules](../checks/style-rules.test.mjs)
- [check of the older turns](../checks/older-turns.cjs)
- [load of the page](../checks/page-load/index.cjs)

## Reading after a comment

- [two positions in one chat](../src/reading.js)
- [place across line breaks](../src/reading-place.js)
- [shared divider](../src/panels/column-grip.js)
- [check](../checks/reading.cjs)
- [fixture](../checks/lib/reading.cjs)

## Width of the text

- [rules](./text-width.md)
- [section and change in the page of a chat](../src/text-width.js)
- [stored choice](../src/workspace/text-width.js)
- [widths](../src/chat.css)
- [check](../checks/text-width.cjs)
- [room for the header of the side panel](../src/panels/header-room.js)
- [its check](../checks/panel-header.cjs)

## Links in the chat

- [press and menu](../src/links/index.js)
- [check](../checks/links.cjs)
- [files](../src/links/files.js)
- [their lines](../src/links/line.js)
- [the names of paths](../src/links/names.js)
- [those of the watcher](../src/real/names.mjs) with [their check](../checks/path-names.test.mjs)
- [where a link leads](../src/links/where.js) with [its check](../checks/link-address.test.mjs)
- [their search](../src/real/files.mjs)
- [their programs](../src/real/programs.mjs)
- checks of [the chat](../checks/file-links.cjs)
- [the search](../checks/files-of-machine.test.mjs)
- [the programs](../checks/programs.test.mjs)

## Fork from an answer

- [behavior](./chat-menu.md#fork-from-an-answer)
- [button](../src/message/fork.js)
- [place in the session](../src/real/fork-place.js)
- [new chat](../src/sidebar/chat-menu.js)
- [check](../checks/fork-chat.test.mjs)

## Edit of a sent message

- [behavior](./chat-menu.md#edit-a-sent-message)
- [button and field](../src/message/edit.js)
- [places of the agent](../src/real/cursors.js)
- checks of [the chat](../checks/edit-message.cjs) and [the session](../checks/edit-chat.test.mjs)

## Exports of a chat, a turn, a message and an answer

- [dialog and formats](../src/export/index.js)
- [the parts, Markdown and JSON](../src/chat-export.js)
- [the HTML page](../src/export/page.js) with [its styles](../src/export/used-styles.js)
- [its files](../src/export/freeze.js)
- [the three dots](../src/message/more.js)
- [the download](../src/save-file.js)
- [the folder](../windows/ExportFolder.cs) with [its settings](../src/settings/export.js)
- checks of [the text](../checks/chat-export.test.mjs)
- [the files](../checks/chat-export.cjs)
- [the folder](../checks/export-folder.cjs)

## Chat name, icon and color

- [name from the agent and from the user](../src/chat-name.js) with [its check](../checks/chat-name.test.mjs)
- [panel](../src/panels/chat-settings.js)
- [layout](../src/panels/chat-settings-styles.js)
- [sidebar icon and fill](../src/sidebar/chat-look.js)
- [choice of an icon](../src/icon-picker.js) with [the squares](../src/look-choices.js)
- icons: [drawings](../src/sidebar/chat-icons.js)
- [groups](../src/sidebar/icon-library.js)
- [words of the search](../src/sidebar/icon-words.js) with [their check](../checks/icon-search.test.mjs)
- [mark for no color](../src/no-color.js)
- [choice of a color](../src/color-choice.js)
- [Cancel and Apply of a card](../src/card-actions.js)
- [color picker](../src/panels/color-picker.js)
- [formats of a color](../src/panels/color-formats.js)
- [browser check](../checks/chat-settings.cjs)
- [picker check](../checks/color-picker.cjs)

## Chat, Activity and work

- [chat](../src/chat.js)
- [signs on the steps](../src/step-signs.js)
- [updates in place](../src/patch.js) with [the check of the selection](../checks/streamed-selection.cjs)
- [display model](../src/native-chat.js)
- [copy formats](../src/call-hints.js)
- [Copy of a code block, a table and a quote](../src/copy-block.js) with [its check](../checks/copy-block.cjs)
- [row of a notice](../src/notice/rows.js) with its [styles](../src/notice/notices.css)
- [playback](../src/playback.js)
- [styles](../src/chat.css)
- [user's message](../src/message/message.css) and its [text](../src/message/text.js)
- [message of another agent](../src/message/from-agent.js) with its [styles](../src/message/from-agent.css)
- [the chat that sent it](../src/message/senders.js)
- [its form in the journal](../src/real/agent-message.js)
- [its check](../checks/agent-messages.cjs)
- [subagents of the agent](../src/real/subagents.js) with [their list](../src/subagents/list.js)
- [the work of one in the side panel](../src/subagents/view.js)
- [styles](../src/subagents/subagents.css)
- [check](../checks/subagents.cjs)
- [work group](../src/work-group/group.js)
- [blocks of History and jumps](../src/work-group/history.js)
- [lines about the work](../src/work-group/summaries.js)
- [parts of long work](../src/work-group/parts.js)
- [their check](../checks/work-summaries.cjs)
- [jump check](../checks/history-jump.cjs)
- [step rows](../src/call-row-styles.js)
- [row check](../checks/call-rows.cjs)

## What a step did

- [words for the row](../src/steps/describe.js)
- [opened parts](../src/steps/results.js)
- [diff and code lines](../src/steps/diff.js)
- [colors](../src/steps/highlight.js)
- [colors of the other languages](../src/steps/languages.js)
- [their check](../checks/code-colors.test.mjs)
- [script format](../src/steps/format.js)
- [styles](../src/steps/steps.css)
- [example](../src/steps/example.js)
- [check](../checks/steps.cjs)
- what the page takes from a real call: [the changed files](../src/real/edits.js)
- [the name and the arguments](../src/real/call-names.js)
- [the result](../src/real/results.js)
- [their check](../checks/real-steps.test.mjs)

## Quotes and annotations

- [draft insertion](../src/editor/quote.js)
- [selection and highlights](../src/built-in/annotations/selection.js)
- [selected text](../src/contents/text.js)
- [places in the chat](../src/contents/chat-places.js)
- [in its steps](../src/contents/step-places.js) with [their check](../checks/step-comments.cjs)
- [large picture](../src/editor/large-picture.js) in the [preview](../src/editor/image-viewer.js)
- [its check](../checks/large-picture.cjs)
- [the window of a comment](../src/built-in/annotations/window.js)
- [its check](../checks/comment-window.cjs)
- [its toolbar](../src/built-in/annotations/toolbar.js)
- [comments of the chat](../src/built-in/annotations/editor.js)
- [the place by the chosen field](../src/built-in/annotations/by-field.js)
- [what stops one that goes at once](../src/built-in/annotations/send-block.js)
- [collection](../src/built-in/annotations/collection.js)
- [Markdown context](../src/built-in/annotations/context.js)
- [quotes in the message](../src/built-in/annotations/draft-quotes.js)
- [picture of the quoted marks](../src/built-in/annotations/quoted-picture.js)
- [check of quoted drawings](../checks/quoted-drawings.cjs)
- [photo walk](../src/review/photo-walk.js)

## Lines of extensions

- [what they told](../src/real/extension-lines.js) with [its check](../checks/extension-lines.test.mjs)
- [when they are drawn](../src/extension-lines/index.js)
- [the lines below the message field](../src/extension-lines/status.js)
- [the blocks above it](../src/extension-lines/widgets.js)
- [the menu](../src/extension-lines/menu.js)
- [what the user hid](../src/extension-lines/hidden.js)
- [rows with a checkbox](../src/check-rows.js)
- [browser check](../checks/extension-lines.cjs)

## Messages that wait

- [list](../src/queue/list.js)
- [styles](../src/queue/styles.js)
- [the messages in a real chat](../src/real/waiting.js)
- [what the user does with them](../src/real/queue.js)
- [the same in the prototype](../src/queue/demo.js)
- checks of [the list](../checks/queue.cjs) and [the messages](../checks/queue.test.mjs)

## Suggestions of the agent

- [buttons](../src/suggestions.js)
- [what the agent sends](../src/real/suggestions.js)
- checks of [the buttons](../checks/suggestions.cjs) and [the messages](../checks/suggestions.test.mjs)

## Plan of the agent

- [rows above the message field](../src/plan/rows.js)
- [how far it is](../src/plan/progress.js)
- [what the agent told](../src/real/plans.js)
- checks of [the rows](../checks/plans.cjs) and [the messages](../checks/plans.test.mjs)

## Context compaction

- [progress, notices and summary](../src/compaction/view.js)
- [styles](../src/compaction/view.css)
- [simulated operation](../src/compaction/operation.js)
- [check](../checks/compaction.cjs)

## Tab Usage

- [tab with its sections](../src/usage/panel.js)
- [how tokens and money read](../src/usage/amounts.js)
- [a section](../src/usage/section.js)
- [section This chat](../src/usage/spending.js) with [its styles](../src/usage/spending.css)
- [its sample](../src/usage/sample-spending.js)
- [what a real agent tells](../src/real/spending.js)
- [who pays for Claude Code](../src/real/payer.js) with [its check](../checks/real-spending.test.mjs)
- [styles](../src/usage/usage.css)

## Limits of an agent

- [what the agent tells about each limit](../src/limits/meters.js)
- [when a chat asks and hears of them](../src/limits/source.js)
- [the work that waits for a limit](../src/limits/used-up.js)
- [section of the tab Usage](../src/limits/section.js)
- [styles](../src/limits/limits.css)
- [sample](../src/limits/sample.js)
- checks of [the page](../checks/limits.cjs) and [the data](../checks/limits.test.mjs)

## Context

- [report](../src/context/report.js)
- [when a real chat asks for it](../src/real/context.js) with [its check](../checks/real-context.test.mjs)
- [sample](../src/context/sample-report.js)
- [ring and hover card](../src/context/gauge.js)
- [section of the tab Usage](../src/context/panel.js)
- [styles](../src/context/context.css)

## Model and reasoning menus

- [sample catalog](../src/models/catalog.js)
- [model menu](../src/models/picker.js)
- made of [the form for a choice from many](../src/choice-menu.js) with [its styles](../src/choice-menu.css)
- [reasoning scale](../src/models/levels.js)
- [styles](../src/models/models.css)
- [facts that an agent tells](../src/real/options.js)
- [last models of the user](../src/models/recent.js)
- [their test](../checks/recent-models.test.mjs)
- [browser check](../checks/models.cjs)
- [check with a played agent](../checks/model-facts.cjs)

## Composer

- [draft](../src/editor/draft.js)
- [shelf of its files](../src/editor/attachment-shelf.js)
- [the tile of a file](../src/editor/file-tile.js)
- [what a file shows before it goes](../src/editor/file-sight.js)
- [check of the previews](../checks/attachment-previews.cjs)
- [a file in its text](../src/editor/inline-file.js)
- [their cross](../src/editor/remove-cross.js)
- [the base of each field for text](../src/editor/text-field.js) with [those that hold only text](../src/editor/text-fields.js)
- [buttons of extensions in each field](../src/editor/message-tools.js)
- [what goes with the message](../src/message-parts.js) and its [check](../checks/message-parts.test.mjs)
- [formatting](../src/editor/format.js)
- [resources](../src/editor/resources.js) with [samples](../src/editor/command-samples.js)
- [styles](../src/editor/format.css)
- [dictation](../src/speech/dictation.js) and its [check](../checks/dictation.cjs)
- [voice message](../src/speech/voice-message.js) in its place in the app with its [recorder](../src/speech/recorder.js)
- [that of the Windows app](../src/speech/app-recorder.js) with its [check](../checks/app-recorder.cjs)
- [how loud a sound is](../src/speech/loudness.js)
- [the last recordings](../src/speech/recording-list.js) with [what became of them](../src/speech/kept-recordings.js)
- [samples](../src/speech/sample-recordings.js) and their [check](../checks/recording-list.cjs)
- host: [process that records](../windows/RecorderProgram.cs) with [a recording](../windows/Recording.cs)
- [the microphone](../windows/Microphone.cs)
- [the file](../windows/SoundFile.cs)
- [its link to the windows](../windows/RecorderDesk.cs)
- [the recordings of a day](../windows/RecordingFolder.cs)
- [their check](../checks/recorder/Program.cs)
- [text](../src/speech/voice-text.js)
- [check](../checks/voice-message.cjs)
- [recording in a comment and in an answer](../src/speech/voice-note.js) with [its row](../src/speech/voice-row.js)
- [recordings that become only words](../src/speech/words-only.js)
- [the sample sound of the prototype](../src/speech/sample-recorder.js)
- [check](../checks/voice-comment.cjs)
- [their row](../src/speech/sound-row.js)
- [styles](../src/speech/row-styles.js)
- [those of a conversation](../src/speech/sound-row.css)

## Voice conversation

- [in the app](../src/speech/talk.js) with [the microphone](../src/speech/ear.js)
- [where the user speaks](../src/speech/turns.js) with its [check](../checks/turns.test.mjs)
- [the signal](../src/speech/chime.js)
- [what the agent reads about it](../src/speech/talk-rules.js)
- [the pieces of a thought as one message](../src/speech/pieces.js)
- [when the thought is complete](../src/speech/thought.js) with its [check](../checks/thought.test.mjs)
- [the judge](../src/built-in/voice/core-turns.ts)
- [the detector](../src/speech/detector.js)
- [its weights](../src/speech/detector-weights.js)
- [sample](../src/speech/call.js) of the prototype, [row](../src/speech/call-row.js)
- [level of the voice](../src/built-in/voice/sound-level.js)
- checks of [the talk](../checks/conversation.cjs) and [the marks in it](../checks/conversation-marks.cjs) with [their sounds](../checks/lib/wav.cjs)
- [the microphone of the checks](../checks/lib/user-voice.cjs)
- [the texts for the agent](../checks/lib/talk-lines.cjs)

## Files, pictures and pages in answers

- [what the text names](../src/embeds/markup.js)
- [the list of it for extensions](../src/embeds/named.js) with [the reader of HTML](../src/embeds/read-html.js)
- [loading](../src/embeds/index.js)
- [files that come as content](../src/embeds/given.js) from [the blocks of ACP](../src/real/content.js) with their [test](../checks/answer-content.test.mjs)
- [check](../checks/content-blocks.cjs)
- [an answer outside of the chat](../src/embeds/answer.js)
- [the kinds of content](../src/embeds/kinds.js)
- [header with Expand, Open and Copy](../src/embeds/insert.js)
- [what stays in memory](../src/embeds/memory.js)
- [HTML pages](../src/embeds/page.js)
- [comments and drawings on them](../src/embeds/comments.js)
- [files of the user](../src/embeds/attached.js) with [their names](../src/message/file-label.js)
- [styles](../src/embeds/styles.js)
- [what the agents know](../src/built-in/guide/package.json)
- checks of [the content](../checks/embeds.cjs)
- [Copy and Expand of each kind](../checks/embeds-kinds.cjs)
- [the comments](../checks/embeds-comments.cjs)
- [the speed](../checks/embeds-speed.cjs)

## Questions, Inbox and Resources

- [in one chat](../src/built-in/questions/index.js)
- [in the window](../src/built-in/questions/window.js)
- [questions and answers of all chats](../src/built-in/questions/store.js)
- [those of one chat](../src/built-in/questions/asked.js)
- [as text](../src/built-in/questions/text.js)
- [blocks](../src/built-in/questions/blocks.js)
- [tab Resources](../src/built-in/questions/resources.js) with [what it lists](../src/built-in/questions/found.js)
- [the export](../src/built-in/questions/export.js) with [its lists](../src/built-in/questions/lists.js)
- [the archive](../src/zip.js) with its [check](../checks/zip.test.mjs)
- its [check](../checks/resources.cjs)
- [`circus resources`](../src/built-in/questions/core.ts) with [its reader of a chat](../src/built-in/questions/core-resources.ts)
- [its types](../src/built-in/questions/core-types.ts)
- [check](../checks/resource-commands.test.mjs)
- [`circus questions`](../src/built-in/questions/core-questions.ts) with its [check](../checks/question-commands.test.mjs)
- [rows of the Inbox](../src/built-in/questions/list.js)
- [form](../src/built-in/questions/form.js)
- [list above the message field](../src/built-in/questions/panel.js)
- [comments and files of an answer](../src/built-in/questions/context.js)
- [check](../checks/questions.cjs)
- [check of the store](../checks/questions.test.mjs)

## Work of a chat

- [`circus work` and the reminder after a stop](../src/built-in/work/core.ts)
- [what the entries say](../src/built-in/work/record.ts)
- [what an agent waits for](../src/built-in/work/waits.ts)
- [the words of the reminder](../src/built-in/work/reminder.ts)
- [test](../checks/work.test.mjs)

## Emoji and GIFs

- [Minimal emoji font](../src/emoji-font.css)
- [start](../src/built-in/emoji/index.js)
- [reactions](../src/built-in/emoji/reactions.js)
- [their check](../checks/reactions.cjs)
- [commands of `circus`](../src/built-in/emoji/core.ts) for [reactions](../src/built-in/emoji/core-reactions.ts)
- [GIFs](../src/built-in/emoji/core-gifs.ts) with [their types](../src/built-in/emoji/core-types.ts)
- [check](../checks/emoji-commands.test.mjs)
- [popup](../src/built-in/emoji/picker.js)
- [emoji](../src/built-in/emoji/emoji-list.js) with [their rows](../src/built-in/emoji/emoji-rows.js)
- [the favorites and the last used](../src/built-in/emoji/own-emoji.js)
- [their search](../src/built-in/emoji/find-emoji.js)
- [the emoji in the middle of a line](../src/built-in/emoji/centered-sign.js)
- [names](../src/built-in/emoji/data.js)
- [where they come from](../src/built-in/emoji-data.mjs)
- [GIFs](../src/built-in/emoji/gif-list.js) from [the commands](../src/built-in/emoji/gifs.js) or [samples](../src/built-in/emoji/samples.js)
- [their key](../src/built-in/emoji/key-form.js) in the popup and in [the settings](../src/built-in/emoji/settings.js)
- [styles](../src/built-in/emoji/styles.js)
- [check](../checks/emoji.cjs)

## Transcripts of voice messages

- [those of a chat](../src/speech/transcripts.js)
- [look](../src/speech/transcript.js)
- [sample](../src/speech/source.js)
- [Circus Core](../src/speech/core-source.js) as the source, [the own transcriber of a chat](../src/speech/chat-source.js)
- [commands in the watcher](../src/real/commands-of-core.mjs)
- [switch](../src/built-in/voice/index.js) with [the page of the settings](../src/built-in/voice/page.js)
- [the form of a service](../src/built-in/voice/editor.js)
- [check](../checks/voice-transcripts.cjs)
- [Super Whisper](../src/speech/super-whisper.js) and its [check](../checks/super-whisper.cjs)
- host: [its modes and texts](../windows/SuperWhisper.cs) with [a played one](../checks/recorder/PlayedWhisper.cs)
- [its program and the clipboard](../windows/SuperWhisperDesk.cs)
- [its window, out of sight meanwhile](../windows/SuperWhisperWindow.cs)

## Settings of a chat

- [card under the three dots](../src/chat-options.js)
- [width of the text](../src/text-width.js)
- [voice and transcriber](../src/built-in/voice/chat-voice.js)
- [check](../checks/chat-voice.cjs)
- [check of the transcriber](../checks/chat-source.test.mjs)
- [check of the voice](../checks/speaker.test.mjs)

## Spoken messages

- [window half](../src/built-in/voice/window.js) with [the queue](../src/built-in/voice/speaker.js)
- [the sentences of a message](../src/built-in/voice/early-speech.js)
- [what an agent will say in an unfinished command](../src/built-in/voice/written-speech.js)
- [the settings](../src/built-in/voice/speech.js)
- [player in the chat](../src/built-in/voice/messages.js)
- [button that reads an answer aloud](../src/built-in/voice/read-button.js) with [the words that a voice can say](../src/built-in/voice/spoken-words.js)
- [its pieces](../src/built-in/voice/reading.js)
- [the player at the top of a chat](../src/built-in/voice/player.js) with [its controls](../src/sound-controls.js)
- [the speeds](../src/built-in/voice/speeds.js)
- [their test](../checks/spoken-words.test.mjs)
- [page of the settings](../src/built-in/voice/spoken-page.js) with [the rows of the conversation](../src/built-in/voice/conversation-rows.js)
- [spoken sample of a voice](../src/built-in/voice/sample.js)
- [stand-in](../src/built-in/voice/samples.js)
- [commands of `circus`](../src/built-in/voice/core.ts) for [speech](../src/built-in/voice/core-speech.ts)
- [transcripts](../src/built-in/voice/core-transcripts.ts)
- [models of this computer that speak](../src/built-in/voice/core-speakers.ts) with [the program of Supertonic](../src/built-in/voice/core-supertonic.ts)
- [their download](../src/built-in/voice/core-downloads.ts)
- [rows of models and services](../src/built-in/voice/source-list.js) with [the credit](../src/built-in/voice/credit.js) on both pages, [what the services tell about it](../src/built-in/voice/core-credit.ts)
- [entries in the answers](../src/extensions/answer-entries.js)
- [check](../checks/spoken-messages.cjs)
- [check of the commands](../checks/speech-commands.test.mjs)
- [check of the downloads](../checks/voice-downloads.test.mjs)

## Another agent in a chat

- [button](../src/prototype.js)
- [start of the next agent and the way back](../src/real/agent-change.js) with [its check](../checks/agent-change.test.mjs)
- [change of the row](../src/sidebar/clowns.js)
- [one feed of several sessions](../src/real/feed.js) with [its check](../checks/feed.test.mjs)
- [states](../src/states/catalog/agent-change.js)
- [check of the button](../checks/clowns.cjs)
- [check with real agents](../checks/real-agents.cjs)
