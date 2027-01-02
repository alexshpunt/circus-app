# Design of a chat

What belongs to one chat: its messages, its field, the states of its agent and its answers. [Design](./design.md) has the principles that count for every part.

## Messages that wait

- **One list for everything that waits.** Messages and answers to questions stand in one list above the message field, in the order in which the agent gets them. Before, each kind waited in another place, and some could not be taken back. A message enters the chat when the agent has it, so the chat always shows what the agent really read.
- **Circus Core keeps the messages for after the work.** So the list works in the same way for all agents, also for one without a queue of its own, and it survives a reload, another window and the end of the agent. An older Core does not keep them: the list then has no buttons.
- **Each row can go now, change or leave.** **Send now** stops the current step, because the user presses it when the agent should not go on, and the other rows stay. An edit happens in the row, so the draft below stays, and it holds the messages behind it. The field keeps the focus until the user ends the edit, also while the agent works and the list changes: a key that goes nowhere looks like a lost change. **Remove** has an Undo for 6 seconds. After that, the question of an answer opens again.
- **A row has only the buttons that work.** Some agents take a message for the next step at once and do not give it back. Its row has no buttons.
- **Stop leaves the list.** The user stops the agent to look or to say something else, and a message that then goes alone would start the work again. The rows say **Waits for you** until the user sends something.

The microphone stands in the message field while the agent hears recordings, or while somebody turns them into text. Send during a recording sends the recording itself, so that the agent hears the tone and not only the words. The draft stays. A recording that did not arrive stays in its row with **Try again**, because the user cannot say the same again. **Turn into text** comes back beside Send when there is a service for it.

What the user said stands in italics below the player, because it is a reading of the message and not the message itself. Nobody makes these transcripts until the user chooses a model or a service in **Settings → Voice messages**: a recording must not leave the computer, and nothing must cost money, without that choice.

- An agent that hears gets the recording at once and never the transcript. The transcript comes later. **Try again** makes only the transcript, and the message does not go again.
- An agent that does not hear gets only the transcript, as an ordinary message. So it is made first, while the recording stays in its row. If it fails, nothing goes to the agent, and the row has the reason with **Try again**.
- **No recording gets lost.** A person cannot say the same again, and the page is often busy with the agents. So [a process of its own](./architecture.md#the-recorder-of-windows) records, and the sound is on the disk while the user speaks. The file stays for one day, also when the page or the app crashes.
- **The row says “Starting…” until the first sound is there.** Before, it drew a recording while the microphone was still closed, and the first words were missing.
- **Escape and the cross delete the recording at once**, also its file, because the user decided against it. The end of a recording by another chat is no such decision, so that file stays for the day.
- **Super Whisper can make the text.** Who has it on this computer has set up its models and words already. It stands below **Other programs** in **Settings → Voice messages** and not in the list of the services, because Circus can neither add it nor remove it. Circus records, so the recording stays for the day also when the program fails. It works in a mode of its own, “Circus”, which does not paste: the text belongs into the message, and not into the window that is in front by then. The mode and the clipboard of the user come back after each recording. Its window stays out of sight for the recordings of Circus, because the message field shows the progress already. Circus never gives it a recording in another mode, and the error then says what to do.
- **The list has of a conversation only what did not arrive.** A conversation makes a recording with each sentence, and these would hide the others. What the agent got is in the chat.
- **The last recordings stand over the microphone.** A long press or the right button opens them, and a short press records as before. Nobody finds a long press alone, so the title of the button names both. Each row has the time, the length, the first words and whether an agent got it, because the user looks for the one that did not arrive. The buttons are Listen, Send, Insert as text and Delete. Send and Insert as text go through the row of a recording, so they show the same progress and the same failures. Delete asks nothing: the file would go after a day in any case.
- **Hold to talk is not there.** The long press has a meaning already.
- A recording that still runs ends when the user leaves the chat, so no microphone stays open by mistake. After Send it is a message: it arrives also when the user is in another chat by then, and a failure waits in the row of its chat.
- Old messages get no transcript. Nobody asked for one, and a service would take money for each of them.

## Where a chat comes from

- **Breadcrumbs stand before the name of the chat, only if it belongs to another one**: **Backend › Retry tests** for a helper, **Pip › Morning digest** for a routine. More levels stand in one row. Each name is a button with the icon of its chat, so the user sees that it leads somewhere. A press opens this chat. An ordinary chat has only its name, and its project is in the sidebar.
- **A copy has the icon of Fork in place of the arrow**, because it is no helper of its source, although it [stands inside it](./helpers.md#forks). A source in the archive opens there. A deleted source has no breadcrumb. The list stores the source when the copy is made. A copy without it has only its name.
- **The tabs of a group do not move.** With several tabs in one group, the breadcrumbs stand after them.
- **The name of the chat keeps its room.** The names before it get shorter. Then they show only their icon, and at last they go into the list behind **…**, the outermost one first.
- **The tab Memory has the same breadcrumbs** above a catalog and a record, with the icon of the project and of the catalog.

## Settings of one chat

The three dots in the header of a chat open a card with the settings that can differ there. Its heading says for each part if it applies to **this chat** or to **all chats**. Above the settings stand the buttons that do something in this chat: those of extensions, and **Export…**. They are raised, as everything that the user can press: a flat row belongs only into a menu, and in a card it looks like a heading. The command **Rename Session** opens another card, only with the name, icon and color of the chat.

- **As in Settings** is the normal state. The chat keeps only what differs, so a new choice in the settings moves all chats without an own choice.
- An own choice is bold and has **Only this chat** below it. Nobody must open a menu to see why a chat sounds different.
- What is gone does not change to something else silently. The card says **not set up any more**, and a message fails with the reason. Another service could cost money or get a private recording.

## Exports

The three dots below a message of the user and below an answer save this message or answer, its full turn or the whole chat as a file. **Export…** in the card under the three dots of the chat and **Export Session…** in the commands save the whole chat too. All of them open the same small dialog with a name and a format.

- **A turn is a message with everything that the agent did for it.** An answer is only what the agent said after its last step: its words between the steps tell about the work and do not answer.
- **There are three formats.** Markdown is for a text, HTML has the look of Circus, and JSON is for a script. The next export begins with the format of the last one, and an ending that the user types into the name chooses the format too. The menu does not copy in these formats, because Copy next to it already takes the text.
- **All three have the same content**: the messages, the answers and one line for each step, because the results of the steps would hide the conversation. One message or answer stands alone, without the title and the names.
- **An HTML file needs nothing around it.** Its pictures, its styles, the quoted lines and the live pages are inside, and the pages still run. It is made for other people, so it cannot load anything from the network, and links to files of this machine become plain text. A block of an extension shows its source, because the extension is only in Circus.
- **A whole chat also has the part that is not loaded.** If an earlier part does not come, nothing is saved and Circus says so: a file with a hole looks complete.
- In Markdown the headings inside a message go below the heading with the name of its writer, so that they do not look like a new message.

**Settings → Export** has the folder for everything that Circus saves, also for the exports of **Resources** and for pictures. At first it is the folder for downloads. The Windows program keeps the choice, because it writes the files, so Circus and Circus Dev each have their own. A new file never replaces an earlier one. If the folder is away, such as on a drive that is not connected, the file goes into the folder for downloads and a message says so, because the export itself must not be lost.

## A text from an extension

An extension of Pi can write into the message field, or ask for a long text.

- **An empty field gets the text at once**, and a short note tells who wrote it. The focus stays where it is.
- **It never takes the place of what the user wrote.** Then it stands in [the row above the field](../src/real/offered-row.js) with **Add to my text** and a cross. It goes below the text of the user, and Ctrl+Z takes it out again. A newer text of an extension takes the place of the one in the row.
- **Each text comes once.** After a reload only a text that no page saw comes, and only if the user sent no message after it. The row stays over a reload.
- **A question for a long text has a field of several lines in its card**, because the user edits the text that the agent gave. All other answers in own words go into the message field. Enter makes a new line and Ctrl+Enter sends, as in the questions of an answer. What the user typed stays over a reload.

## Attachments of a draft

- **A draft of one line has its attachments on a shelf above the text.** With the second line they move to the start of the text, and the shelf goes away. The agent gets them there too. Before, old files stayed on the shelf and new ones went into the text, so one message had its files in two places.
- **In a draft of several lines each new file goes to the cursor**, from the plus menu, from the clipboard and from a drop.
- **They do not go back to the shelf** when the draft gets shorter, because the field would jump. The next empty draft begins with the shelf again.
- **A file in the text has the cross of the shelf** under the pointer. Undo brings the file back. Backspace takes a file out too, so Tab does not stop at the cross.
- **A skill or a prompt stays on the shelf.** An agent takes only one, and only at the start of the message, so it has no place in the text.
- **A file that Circus can show has its preview before it goes.** A film shows its first frame and its length, a text, code or a web page shows its start next to the name, and a sound has its player. Before, all of them had only a name, and a name such as `20270102-0809.mp4` does not tell if it is the right file. A file without a preview, such as an archive, keeps its name.
- **A press on the tile opens the large preview**, the one of the pictures, with the other files next to it. A page runs there without the web. In the tile it is a picture, because many running pages would slow the chat down.
- **A web link stays text.** To show its page, Circus would have to open each address that the user pastes.
- **In the low field the files are 64px high, as on the shelf.** The expanded field shows pictures and films large, and films and sounds with their players.

## Suggestions of the agent

An agent can suggest the next message. The suggestions are raised buttons directly above the message field, in one line each.

- **They come after the end of the work.** During the work the user steers the agent, and the suggestions are for what comes after it. They go away with the next message, also with one from another window.
- **A press fills the message field and sends nothing.** The user can change the text first. If the field has text, the suggestion comes below it, so a press never costs the user a word.

## Lines of extensions

An extension of the agent can keep lines in its terminal, such as the use of a plan or a search that runs. They stay and change, so they are no messages of the chat.

- **A short line stands below the message field, after the folder.** The folder and the branch keep their room. The button at the end counts the lines that have no room, and its menu has all of them with a checkbox. The order is the one of the names, so a line that comes and goes does not move the others past each other.
- **A block of lines is a row above the message field.** It is open, because the terminal shows it whole. A row that the user closed shows its first line and stays closed. The cross hides it.
- **What the user hides stays hidden in all chats**, because an extension says the same kind of thing in each of them. The menu brings it back.
- **A text for another program does not show**: it is JSON.
- **An update that changes nothing visible costs nothing.** One extension sent 93,000 updates in two days, up to 4,000 in a second, and all of them removed a line that was not there. The chat itself is never drawn for a line, and the lines are drawn at most ten times in a second.

## States of an agent

The sidebar answers three questions at a glance: who needs me, who works and who is stuck. Circus has no spinners, dots or badges for this. The card itself changes.

In Minimal, a faint line and the indent show the children of a project instead of nested cards. The current row has the one blue fill. Keep the status words and the keyboard focus ring.

**Signs in place of motion.** The theme field **State of an agent** chooses how a row tells the state. Motion is the play of Circus. [Signs](../src/agents/sign-styles.js) are for Minimal: the icon stands still, and a small sign at the end of the row says work, wait, silence, question, failure or finished. Each sign has a form of its own, so color is never alone. Only the ring of work turns. An icon without a row, such as one of a helper, has a dot in the same color. The user asked for it on 2027-01-02.

| State | Card | Word |
| --- | --- | --- |
| Works | The icon of the agent moves | None |
| Needs an answer or a permission | Warm light. Until the user acts, the icon jumps and the light blinks, softly and with pauses | **Needs you** |
| Failed | Red light, and the icon lies on its side | **Failed** |
| The agent says that its task is done, and the user did not look yet | Green light and a semibold name | None |
| Waits for a build, a helper or a service | The icon breathes, looks around, taps its foot and turns over like an hourglass, one after the other with long rests | None |
| Stopped without any of that | The icon stands still | None |
| No output for 3 minutes, or a used up limit | The icon leans and stands still | **Silent 8 min**, **Until 18:40** |
| Asleep | Gray icon and name | None |

- An icon moves only while its agent works or waits. So an icon that stands still means that nothing goes on. Before, an agent that waited for a build stood still too, and looked like one that forgot its work. All chats that wait for the user move at the same moment. The chat in use stays blue, so only its icon moves. With reduced motion nothing moves at all.
- **Only the agent knows that its task is done.** It says so with [`circus work done`](./extensions.md#the-work-of-a-chat) before its last answer, and the green light comes when it stops. Circus does not guess from the end of a turn, because an agent also stops to wait. The light goes when the user looks at the chat or writes a message. On a machine with an older Circus Core each reply gives the green light.
- **Circus knows a wait from facts, and the tooltip names it**, such as "Waits for npm test". The agent stopped, and one of its helpers works, a program runs that it started in its last turn, or it told the wait with `circus work wait`. An older program can be a server, which never ends, so it does not count, and nothing counts after `circus work done`. An agent that works waits too while it has a pause of 5 seconds or more, such as `sleep 60`, or while only its subagents work. A question to the user is no such wait: it calls.
- **No icon turns over in the second line of a folded card.** The name is close above it, and the icon reached into the text. It does the other motions there.
- **The motion of a wait is slow and stays low**, so nobody takes it for work or for a call. The four motions come in turn, because one alone gets dull in a long wait. A pendulum was a fifth one: it never rested, and at its turning point it looked like a silent agent.
- **Silent means that nothing came from the agent, its model or its commands for 3 minutes.** What extensions and the host tell does not count, and neither does the output of a terminal in the background, because it goes on while the agent hangs. The first news ends the state. It is a fact and not a guess, so Circus does not say that the agent hangs.
- **A wait that the agent told is not silence**: a question, a compaction, the pause before the next try, a tool that only waits, or a command that begins with `sleep`. After the end of such a pause, the silence counts from there.
- **A used up limit is a wait and not a failure.** The row says **Until 18:40** and the chat "Limit until 18:40.", with the day if it is not today. The time comes from the error of the agent, or else from [its limits](#limits-of-an-agent). At this time the state goes away by itself, and the chat rests. If nobody knows the time, the chat shows the failure with the words of the agent. "Continues by itself." comes only after an agent said that it tries again, because Codex and Claude Code end their turn at a limit and need a new message.
- After a minute without output, the line in the chat has the start of the command, how long it runs and how long it is silent. A command that prints nothing by its nature, such as a long build, also gets **Silent**: only the user can judge this.
- If the user has to act, a word comes with the color.
- While an agent [speaks](./extensions.md#spoken-messages), its card says **Speaking** and has a button that stops it. The button stays in sight, because the sound comes without a press and must end with one.
- A question in a reply counts too, also when the agent sleeps, until the user answers it or writes something else. The question itself stays open.
- A background question counts until the user answers it or closes it in the Inbox. The agent works on without the answer, so its next steps move the question out of sight, and without the mark the user does not notice it.
- In a folded project, [the icon of each chat](./helpers.md#folded-projects) shows its state. If the user took the icons away, the row of the project has the most urgent state inside. Each icon in a folded chat or project also stands for all below it.
- **The tooltip of a chat says what the agent is about, not which command it runs.** It has the whole name, the last words of the agent in at most two lines, and the state with the time of the work. The current step stood there before, and a script with ten commands filled the height of the window. Even one command tells nothing about the task. So a command is only "Running a command", or the words of the agent if it said what the command is for. An open question or a failure takes the place of the last words. The tooltip stands at the side of the sidebar, because below its row it would cover the next chats.
- A notification comes when an agent needs the user or failed, or when a program in a terminal of the user [sends one](./extensions.md#terminals), and only while another window is in front. A switch, which is off at first, adds the agents that finished their task: with many agents this comes often, and nobody waits for the user then. The result of a helper never comes, because it goes to its owner. In another window of Circus the user sees the same sidebar, so nothing comes there either. What already waited at the start of a window is no news.
- **A notification of Windows and a quiet sound come together, and each has a switch of its own** in Settings → Notifications. The page plays the sound, because Windows holds its own sound back together with a notification that is off. Several windows, also of two Circus apps, tell each news once, and several agents at once make one sound. A press brings the window to the front and opens the chat. When the user comes back to any window of the app, its notifications go away. A window in the browser has only the sound. The prototype draws the notification in its page.

## What fills the context

- The section **Context** shows what the model gets, and not only what the chat keeps. An extension can add, change or leave out a text for one request. Such a row says **Added once**, **Changed once** or **Removed once**, and the opened row tells who did it, if the agent knows it.
- A removed text keeps its row with 0 tokens. Without it the user reads it in the chat and believes that the model has it.
- Thinking that the provider hides has its size and the words "Text hidden". It can be a large part of the context.

## Limits of an agent

- The section **Limits** is the first one in the tab **Usage**, because a limit stops the work of all chats. Each limit has its name, its used part, a bar and the time of its reset. A limit counts for the agent on its machine and not for a chat, so the news of one chat changes all of them.
- From 80 percent on, the line below the message field also shows the limit that is nearest to its end, such as "· 5 h 86%". Before that it would only take room.
- An agent that tells nothing gets the line "This agent does not report its limits." OpenCode tells none. Claude Code tells them only while it has an open session.
- **Pi has no account of its own, so its chat shows the limits of the provider of its model,** and the heading names the provider. A change of the model changes them at once. Chats with different providers do not mix, so a used up limit stops only those of its provider. A provider without known limits gets the same line. **Settings → Limits** turns this off, because Pi has to ask the provider for it. It is on at first, because the answer costs no tokens and the user sees before the work when it stops.
- What has no used part, such as the rest of paid credits, does not show.

## The chat and History

- The chat is the only thing that scrolls in its column. Finished work folds under one line of text, such as "Worked for 13s".
- **A step says what the agent did**: "Edited", "Read 2 files", "Ran". The name of the tool is in the tooltip. A change shows its size and opens to the diff. A failure shows its reason without a click.
- **A script of the agent is one step, with the calls inside of it.** The row sums them up, such as "Changed 1 file · also ran 1 command, read 1 file". It opens to the script, to one row for each call and to the result. An agent can do most of its work in scripts, so a step that says only "Ran a script" hides the work, and a step for each call makes the chat many times longer. The list opens itself only when a call in it failed. While the script runs, the line of the current step shows only the call that it makes now and how many there were, such as "3 calls · Running npm test". This line is always one line. The block below it, of six lines, has a longer command and the end of its output.
- **A tool that Circus does not know says its name and its arguments**, and the tools that agents use often have a verb, such as "Clicked button “Send”". The table is in [call-names.js](../src/real/call-names.js). A name such as `mcp__shop__order` loses its prefix, because it is for programs.
- **A result shows without what is only for the model**: headers, anchors and escape codes. A picture shows as a picture. **A short result shows at once, and a long one is folded and says its length**, so an opened step never pushes the chat out of sight. Of a command, the end stays in sight, because it says how the command ended. A very long output shows only a part and says how much is missing, because a script that reads a thousand files stopped the page for seconds.
- **A message of another agent is a step, not a message of the user.** Only what the user wrote stands on the right. The row has the icon of the agent, the name of its chat, what happened, such as "finished" or "failed", and the start of the text. It opens to the whole text, and its arrow leads to that chat. A message during the work stands between the steps. One that woke the agent always stays in sight before the reply, because it tells why the agent works. The address of the terminal and the tags of Circus Core are only for agents, so the row does not show them. After a compaction Circus gives the agent its task again. This is such a row too, **Got its task again**, also when the text went to the agent inside the next message of the user.
- **The subagents that the agent starts itself are one step with a list**: name, task, and the state with the time. They are not in the sidebar as the helpers of `circus` are, because they are a part of this work and the user cannot write to them. Those that start together share a step. It is open while the work goes on, and the folded work says how many there were. A row opens the work of its subagent in the side panel: the task from the agent, the steps, the result, and a line that only the agent writes to it. So this view has no message field. When a subagent asks for a permission, the chat shows the card, because the user answers there. A step that is about a subagent, such as one that waits for it, has a link to the same view. Without news about the end, the list says nothing about it and does not claim a success.
- **A permission shows exactly what the user allows**: the command, and its folder when it is not that of the chat. A tool that runs no command shows its title. When the agent does not say what the permission is about, the card has only its text, because a guess would look like a command. A request that the agent takes back closes by itself.
- **All work in the background stands with the terminals**, also a tool or a subagent. It goes on after the turn, so the chat does not show the agent at work. **Stop** stands there only when the agent permits it.
- **A notice of the agent is a row like a step**, at its time: an error in red, a warning in the color of a call, a note in grey. Before, the chat showed none, and the reasons for a failure or a long wait were lost. The row has the kind of the notice and its first line, and it opens to the whole text. For an extension that failed, it has the name of the extension. The same notice in one turn is one row with a count, such as ×30, because an extension can fail at every step. After the work, an error stays in sight below the folded work, the folded line counts the warnings, and a note is only inside. A notice without steps around it has nothing to fold under, so it stays as it is. A notice does not mean that the agent works, also before the first message.
- **New tries of the model are one row that changes**: the reason in a few words, the number of the try and the time until the next one. The line of the current step says that the agent waits for the model, because it looks like an agent that hangs. When the model answers, the row turns grey. When the agent stops trying, the row turns red and says so, and the card of the failure follows. The agent host does not tell that a try worked: the first news of the model shows it.
- **A notice stays after a replay.** An agent does not tell its notices again, so the chat keeps those that it has and puts them into the same turns. The agent host keeps them in the journal only until the next whole replay, so a page that opens later shows only the newer ones.
- **A failure of the model is a failure of the chat.** The card stands at the end of the turn. Its heading says in plain words what happened, such as "The model did not answer", and the text of the provider stands below it, without the JSON around it. The heading is for everybody, and the text is what a search or the support needs. The sidebar says **Failed**, or the user takes the chat for a finished one. **Try again** asks the agent to go on in the same session. The agent has the message of the user already, so it does not go again: the request is a message of Circus, as a step. A stop of the user and a reached limit are no failures and stay a line below the turn. A restart of the agent does not finish the work, so the card stays. After an exit, the button only restarts the agent.
- **A missing login is a question to the user and no failure of the agent.** The card stands where the failure would stand, names the agent and offers only the ways that work: **Log in** opens the browser, **Use an API key…** stands only at an agent that takes a key, and an agent that logs in only in a terminal gets its command. On another machine there is no **Log in**, because the page would open there. The message stays in the chat and goes out one time after the login, also when the user logs in somewhere else. If the agent has the message already, it only gets the request to go on. The key goes to the agent and to no other place. With an older Circus Core the card does not offer a key, because the key would get into its journal. The sidebar says **Needs you**, and its tooltip names the login.
- **History** in the side panel has all steps in the same blocks as the chat. An arrow leads from a block or a step to the same place in the other column. **The steps come into it only when the user opens it.** Before, each open chat had all of its steps twice: half of the elements of the window were in a History that nobody saw.
- **History can show only a kind of steps**: those that failed, that took over 10 seconds or that changed files, and what changed the context. The bar over the steps has the choice and says how many of them there are. A kind that is rare in a long chat needs older parts, so up to ten of them load at once, and more when the user scrolls up. For failed steps the host counts those that are not loaded.
- **A search of the agent in the history is a step of its own**, "Searched history", with what it found, by chat. A press on a found step opens its chat at this place. A link `#step-<ID>` in an answer does the same, so the agent can prove what it says. A step opens in History, and a message in the chat. A chat that is in no row opens [as from the search](./search.md#all-chats), without a start of its agent.
- **"System prompt changed" is a step at the time of the change**: the user sees which instruction file, tool or skill came, went or has another text, and opens it to the diff. An agent that suddenly works in another way often has another prompt. The agent does not tell it. The host compares the versions, and names what it could not read. A change after the answer stands below it as a row of its own, because it is no work of the agent.
- A small model can write one line about each finished block. The line says what the agent did. It does not say that the work succeeded, because the model can be wrong.
- The chat opens at its end. It never plays its past again.
- **While the agent restarts**, a small clown runs on his ball above the message field, with the name of the agent below him. The conversation makes room for him and stays readable. Nothing else in the chat tells about the restart.

## Files and pages in an answer

- **An answer shows the real thing in place**: a picture, a film, a sound, a page, Markdown or lines of code. The file is read from the machine of the chat. The name in its header opens it in Files, at the line that the agent named.
- **Everything in an answer can be copied and expanded**, because a thing that the user sees but cannot take or read whole is only half there. One element frames all of it, [insert.js](../src/embeds/insert.js), and owns the buttons: the name, the lines or the size, the folder or the words of the agent, then **Expand**, **Open** and **Copy**. The bar is the one of Files. Copy is always the last on the right.
- **Copy gives the source** and not what the box shows: all lines of the range, the Markdown, the HTML, the picture itself. A film, a sound, a folder and an unknown file give their path. If the clipboard is blocked, a message says so.
- **A file that comes as content looks the same.** An agent can send a picture, a sound, a link to a file or a resource as a block of its message or of a result, and not as a path in its text. The user need not know the difference. The box has the name of the file, and no **Open**, because the content is in no file. Copy gives the picture or the text, and the address of a sound or an unknown file. In a step such a file stands below the result, and a picture there keeps the look of the pictures of a step.
- **Expand opens the content in its place**, at its full height and without a scroll bar inside. It is there only when the box hides a part. The header stays at the top of the chat meanwhile, and does not move when the content closes. What is open stays open while the agent goes on.
- **Everything in an answer takes comments and drawings**, with the buttons and the window of Files, in the header before Copy. The user need not open a file or a mockup elsewhere to say what is wrong with it. A text, a code and a page take them where they stand. A page keeps what the user did in it, so a comment can be about the second step of a mockup.
- A picture, a film and a sound first open and play as usual. **Comment** in the header puts the viewer of Files into their place, and the second press takes it away.
- A comment on a file belongs to the file: Files shows it too, and an edit is in both. A page that is in no file is “Title” in the chat for the agent.
- **The file tree is at the right edge of the panel**, in Files, Changes and Memory. An icon at the same edge shows and hides it. So the file keeps its place next to the chat.
- **Breadcrumbs above a file name its folders**, as in a file explorer. A press on one shows the folder in the tree, and the file stays open. A file outside of the project has its path in one piece.
- **Artifacts in Files has the pictures and files that the answers of the chat show**, the newest first, above the project. A file of the project stands in both places, and the row that the user pressed is the marked one. A chat without such files has no group.
- A question, a folder, an unknown file, a small picture without the header and a chat that is only to read take no comments of their own.
- A new kind of content goes into [kinds.js](../src/embeds/kinds.js), and says only what it shows and what Copy gives. [The check](../checks/embeds-kinds.cjs) takes the kinds from there and fails without both actions.
- Without the header: an option of a question, because the whole row is one button, and a picture in a link, in a cell of a table or with a width under 160 px, because the bar has no room. The menu of the right button copies such a picture.
- **A decoration has no frame.** With `<img frame="none">` the agent puts a picture into the text as a part of it: no header, no buttons, and a press does not enlarge it. The words of the agent show under the pointer. It is for a GIF, which in a frame looked like an attached file. A picture that the user must examine keeps its frame, because without it there is no Open, Copy or comment.
- A quote in the text has only Copy next to it, as a table.
- **HTML with styles, scripts or forms runs in a frame of its own**, without the network and without access to Circus or the chat. The agent writes it, and its text can come from a file or a web page that nobody checked. Plain tags such as `<details>` stay in the text, after a filter.
- An ordinary `html` block shows its source. Only `html live` and HTML outside of a block run. The root of a page in the answer follows the light or dark mode of the chat. The browser uses that root for the canvas, even when the page sets its text color on the body. A page can set its own colors.
- **The frame of an HTML file has no fill.** A transparent page that supports both modes shows the color behind it. A white sheet there would hide light text in dark mode. For a light-only page in dark mode, the browser supplies a light background.
- **A form in a page fills the message field and sends nothing.** The user sees what goes to the agent and sends it.
- Pictures from the web are links. To load one tells its server that the user reads the chat.
- **Every link shows its full address under the pointer**, also in a page and in a document. The site or the file stands out. The text and the title of a link come from its writer, so they do not count. A foreign letter in the name of a site shows as a code.
- A script in a page can change a link between the look and the press. Then the press shows the new address, and only the next one opens it.
- A page is as high as its content, up to 720 px, and without a limit after Expand. Each place loads when it comes near the screen, so a long chat opens fast.
- **What the user saw once does not load or jump again.** A place has its last height before its content comes, also after a restart. A file that did not change is not read again. A page goes on, with what the user did in it, while the agent writes and steps come above it. [This check](../checks/embeds-speed.cjs) prints what each of these costs.

## Another agent in a chat

The user decided on 2027-01-01 that the agent of each chat can change at any time, not only that of a clown. The reason is a limit that is reached in the middle of the work.

- **The button with the agent stands left of the model in each chat.** It rests while the agent works. A choice there changes nothing yet: the composer shows the chosen agent with its model and its level, and the chat and its row stay as they are.
- **The change happens with the next message.** Until then the way back is free and leaves no line. If the chosen agent does not start or has no login, the former one still has the chat, the message is in the field, and a line above it gives the reason and **Log in**. Stop during the start does the same without a line.
- **There is one feed.** All that was said stays above, and the line “**Codex** goes on from here” stands where the next agent begins. The chat keeps its name, its place, its task and its steps.
- **The new agent knows what the one before it knew.** Its first message carries the part of the conversation that the agent before had in its context, at most half of the context of the new one. Steps become short only when the whole does not fit.
- **An agent that comes back goes on in its own session** and gets only what was said in the meantime. If that session is gone, it begins as a new agent does, and the user sees no difference.
- **The helpers and the programs in the background go along.** They report to the new agent.
- **What a former agent said is only to read.** Search, the count of failed steps and Fork reach it, but no message there can be edited, because another agent went on after it.
