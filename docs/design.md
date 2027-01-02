# Design

This page has the principles of the interface and the reasons for them. The [UI kit](./development.md#ui-kit) shows most of them on live elements. The pages about [chat menus](./chat-menu.md), [project menus](./project-menu.md), [menus in general](./menus.md), [helpers](./helpers.md) and [extensions](./extensions.md) have the details of these parts.

## The product

- **A window for agents.** Circus is to a coding agent what a terminal is to a command line program. One chat runs one process of one agent with one session.
- **The agent works as it is.** Models, tools, commands, extensions and session files belong to the agent. Circus shows them and sends the input back. It adds no logic of its own to the agent.
- **No orchestration.** An agent can start [helpers](./helpers.md) through Circus Core. Each helper is one more chat, and the window only shows whose it is.
- **The first message starts the agent.** A new chat has a message field and the choice of a machine, a folder, an agent, a model and a level. There is no separate step to connect. The agent gets the model and the level that the chat shows, also when nobody chose them, because they decide the price and the quality of the work. If the agent keeps others, the chat shows those.
- **One interface for all agents.** The window offers only what the agent can do. For example, it shows the choice of a reasoning level only for a model that has levels.
- **The interface belongs to the user.** [Extensions](./extensions.md) can change everything in the window.
- **Facts, no guesses.** Circus shows what the agent reports. It does not say that an agent hangs, because a long build looks the same. It says how long nothing came.

## Immediate feedback

The interface answers each action on the next paint, also when the work itself is slow.

- Show the pending state at the place where the result will be.
- Do slow work in the background and keep the other controls available.
- Do not show an old state as the current one, or waiting work as done.
- Keep the input after a failure and after a cancellation.
- Ignore a result that comes after a newer request.

A message shows in the chat at once. If the agent does not start, the message stays there with **Try again**, or it goes back to the message field. A message that waits for a login, or for **Retry** after a failed start, keeps its chat in the list also after a new start of Circus. The chat opens by itself then: a message that waits for a login goes out one time as soon as the login is there, as its card says, and a failed start waits for the user. From the archive nothing goes out: the chat shows its message with **Retry**. A message that still waits for its agent survives a reload of the window: the next page sends it. If nobody can tell whether the agent has it already, such as after a restart of the agent host, it goes back to the message field and is not sent twice.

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
- **Super Whisper can make the text.** Who has it on this computer has set up its models and words already. It stands below **Other programs** in **Settings → Voice messages** and not in the list of the services, because Circus can neither add it nor remove it. Circus records, so the recording stays for the day also when the program fails. It works in a mode of its own, “Circus”, which does not paste: the text belongs into the message, and not into the window that is in front by then. The mode and the clipboard of the user come back after each recording. Circus never gives it a recording in another mode, and the error then says what to do.
- **The list has of a conversation only what did not arrive.** A conversation makes a recording with each sentence, and these would hide the others. What the agent got is in the chat.
- **The last recordings stand over the microphone.** A long press or the right button opens them, and a short press records as before. Nobody finds a long press alone, so the title of the button names both. Each row has the time, the length, the first words and whether an agent got it, because the user looks for the one that did not arrive. The buttons are Listen, Send, Insert as text and Delete. Send and Insert as text go through the row of a recording, so they show the same progress and the same failures. Delete asks nothing: the file would go after a day in any case.
- **Hold to talk is not there.** The long press has a meaning already.
- A recording that still runs ends when the user leaves the chat, so no microphone stays open by mistake. After Send it is a message: it arrives also when the user is in another chat by then, and a failure waits in the row of its chat.
- Old messages get no transcript. Nobody asked for one, and a service would take money for each of them.

### The plan of the agent

- **The plan stands above the message field and not in the chat.** It changes during the whole work, and in the chat the steps would push it out of view.
- **One plan is one row**: the step that runs, a bar and the count of the finished steps. A press opens the steps. The finished ones are one line, such as **12 done**, which opens them, because nobody needs a heap of finished steps in front of the open ones. The tab **Tasks** shows them the same way. A long plan scrolls inside of the row and opens at the step that runs, so the field stays in view.
- **A plan in Markdown has no steps to count.** Its row has the first heading as its name, and opens the text.
- **A finished plan stays until the next message.** It belongs to the answer above it. Few agents remove it, and it would stand there for good.
- **The steps of `circus todo` take its place**, with the name **To-do**. An agent that keeps its steps in Circus has them after a restart and a compaction too, and two rows with the same work would only confuse.
- **The row has the task of the chat on its right**, with the number and the title. A press opens its page in the tab **Tasks**. The row is there as soon as the chat has a task, also without steps, and a finished to-do stays while the chat has the task. Without a task the row says **Only this chat**, because nobody else finds these steps.
- **A helper without a task shows that of its owner**, marked with **Owner’s**. The steps in the row are always those of the chat on the screen.
- **A narrow row keeps its room for the step.** First the title of the task leaves, then the bar. The number always stays.

### The tasks of the agents

The agents keep their tasks in Circus Core with `circus tasks`. The user runs many of them and wants to see who works on what, so the side panel has the tab **Tasks**.

- **The tab only shows.** It has no fields and changes no task. The user asks an agent in the chat, as for all other work. The one exception is **Start work**.
- **Start work** is on each open task without a chat, on its page and in the menu of its row. A press opens a chat in the project of the task, with its number and title as the name, and sends the first message. The agent, the model and the level are those of the last launch in that project. If that was on another machine, the choices of the chat on the screen count, because only an agent on the machine of the task can reach it. A task that waits for another one says so next to the button and can start anyway.
- **The new chat takes the task before its first message.** So the task stays free when the agent does not start, and a second chat never works on it. The chat shows why it failed and keeps the message for the next try.
- **This chat** opens first, with all sections open and the description on top: the user must see at once what the task is about. An empty section does not show. A finished task stays until the chat takes another one. A chat without a task shows its own steps.
- **A press unfolds, and a button goes there.** A press on a row or a card of any view shows what is in it, in place, and one more press hides it: a milestone has its epics and tasks, an epic its tasks, and another task the start of its description and its steps. Each text has a cap, because the whole one is on the page. The page opens only with the button of [History](#the-chat-and-history): a thin line on hover, in its own column before the button to the chat. Enter and Space unfold, Right opens, Left closes, and Tab reaches the button. An open row has its whole title, and in a narrow panel each title has two lines. What is open stays open, also after a restart. The texts load at the press.
- **All tasks has a field over it: words, filters and the groups.** The words look in the number, the title, the epic, the milestone, the labels and the name of the chat. The search of the panel has the long texts. The button in the field opens the filters: status, priority, agent, milestone and label. Two values of one kind widen the result, and two kinds narrow it. Each filter is a chip, and a press removes it. A count tells what a value leaves next to the other filters.
- **The filters and the groups stay for each project,** in all windows. The words do not, because a forgotten word hides tasks without a reason that the user sees. What a filter found is open, also the finished tasks.
- **All tasks** has the tasks of the project in groups by status. The user can choose groups by milestone or priority. The milestones stand in the order of the user. Then the row has the icon of its status, and the finished tasks have one group at the end. A chat outside of a project has the tasks without one. A clown has those of all projects, in a group for each. A chat on another machine has all tasks of that machine, because the projects are only on the computer of the user.
- **An epic is a task that has others in it.** Its row has the icon of the stack before the bar, and **4 of 9** counts tasks and not steps. A press shows its tasks below it, and the finished ones are one line. An epic in progress is open at first. A group counts an epic as one row. With a filter the list is flat, and each task names its epic on the right. A row with a progress has room for this name only in a wide list, and its tooltip always has it. An open task of a finished epic stands by itself.
- **Milestones is the overview:** the date, the first line of the description and the progress of each milestone, in groups by its state. The bar has a dark part for what is done and a light one for what is in work. A press shows its epics and tasks, and its page has the whole description and the tasks by status. The open tasks without a milestone are one row at the end, and its button shows them in **All tasks**.
- **Graph is a sheet without an end.** It has the open tasks: each milestone, its epics on the right and their tasks behind them. A thin line means "belongs to", and an arrow leads from a task to one that waits for it. Only real links show. A closed epic stands for its tasks, also at the end of an arrow. More than three tasks without an epic are one card. A press unfolds a card on the sheet, its button opens the page, and the way back leads to the same place of the sheet.
- **The page of a task has the card Usage:** its start, its end, the clock time with the part in which the agent worked, the models, the tokens and the cost. Clock time includes the wait for the user, because the user also wants to know how long a task took from take to end. The work of helpers counts and also stands separately. An epic shows the sum of its tasks. The cost has the same words about a subscription as the tab **Usage**. A value that no agent reported is **unknown** and never zero.
- **Statistics compares what the tasks took:** a card with the average, the median and the total of each value, then the tasks sorted by one of them. Groups by priority, agent, model, milestone or label come in place of the one list, each with the same table. The median stands next to the average, because a few long tasks pull the average up.
- **Statistics has its own filters,** apart from those of **All tasks**, with the same controls. **Done** is chosen at first and is a chip like each other filter, because a task in work has only a part of its values. An epic is not in the numbers: its tasks count already. A task under one minute was only recorded after the work, so it does not count until the filter **Recorded afterwards** brings it back, and a line tells how many are missing.
- **A group of an agent or a model has only its own tokens and cost.** Nobody knows which part of the time it had, so the time is that of the whole task, and a line says so.
- **In a narrow panel the views share its whole width,** so all five names fit.
- **The hand moves the graph, and the wheel changes its zoom** at the pointer. The squares keep their size and only move along. From far away a milestone shows only its name, in large letters. The keys are **0**, **+** and **−**.
- **The user can put a card of the graph elsewhere.** What belongs to it goes along, and the other cards make room: no card lies on another one. The places stay for each project, in all windows, and **Tidy up** brings the order back. This changes nothing in a task. **Only what waits** has its own places.
- **The way up stands above a task:** the milestone with the flag and the epic with the stack. They are the [breadcrumbs](#where-a-chat-comes-from) of a chat. The milestone stands nowhere else on the page. A task without both has no way up. The arrow on the left leads to the place before, and the breadcrumbs lead up.
- **Only the agents change milestones and epics.** The view has no menu, field or dragging for them.
- **All rows have the same columns from the right:** the chat, then the progress. An empty column keeps its place, and the indent is only at the left, so the bars, numbers and buttons stand below each other. The progress is always an icon, a bar and a number: the stack counts tasks, and the checklist of the to-do counts steps. The tooltip says it in words. In a narrow list the number stands over its bar, without the icon.
- **The chat that works on a task is a button in its row,** at the right end. A press goes there. It shows only the icon of the agent, always has the same size, and has the name of the chat in its tooltip. The row of the chat on the screen has the color of the chosen chat in the sidebar. Each list with such a button takes it from [`chat-button.js`](../src/chat-button.js).
- **A change of an agent moves nothing under the user.** The focus stays on the same task, also in another group, and the page waits while the user presses a button.
- **The list has the tasks of the whole project.** A chat in a project inside of another one sees the tasks of the outermost one and of everything in it. A private project inside shares nothing with those around it.
- **A task tells when Linear got its copy,** or why Linear did not take it. The line is there only if the user has the copy turned on. The interval and the last round are the same for all tasks, so they are in **Settings → Linear**. The page is there only while a project has one in Linear.
- **The task stands only in the row above the message field.** The head of the chat does not repeat it. What is on the screen already is not shown again in another place.
- **An older Circus Core has no tasks.** Then only the tab says so. One that does not count what a task takes has no view **Statistics** and no card **Usage**. One without milestones has no views **Milestones** and **Graph**, and a task shows the name of its milestone below its title.

### Where a chat comes from

- **Breadcrumbs stand before the name of the chat, only if it belongs to another one**: **Backend › Retry tests** for a helper, **Pip › Morning digest** for a routine. More levels stand in one row. Each name is a button with the icon of its chat, so the user sees that it leads somewhere. A press opens this chat. An ordinary chat has only its name, and its project is in the sidebar.
- **A copy has the icon of Fork in place of the arrow**, because it is no helper of its source, although it [stands inside it](./helpers.md#forks). A source in the archive opens there. A deleted source has no breadcrumb. The list stores the source when the copy is made. A copy without it has only its name.
- **The tabs of a group do not move.** With several tabs in one group, the breadcrumbs stand after them.
- **The name of the chat keeps its room.** The names before it get shorter. Then they show only their icon, and at last they go into the list behind **…**, the outermost one first.
- **The tab Memory has the same breadcrumbs** above a catalog and a record, with the icon of the project and of the catalog.

### The memory of the agents

The agents store in Circus Core what a later chat needs, with `circus memory` and without a question. So the user must see what they wrote and remove what is wrong. The side panel has the tab **Memory** for this.

- **The tab is a tree:** the projects around the chat, the nearest first, then the global memory, each with its catalogs and records. It is the tree of **Files**. In a narrow panel a record opens in its place.
- **The only button of a record is Delete.** The user asks an agent for each other change. Undo takes the place of the button after it, and a deleted record keeps its history.
- **Home leads to the tree with one press**, from any depth, and the folders stay as they were. The arrow leads to the place before.
- **Each change names its chat**, with the icon from the sidebar. A press opens the chat, or shows the place in this one.
- **The answer has a row for each change of the agent**, such as **Remembered · Development / Pricing**. The user can take the change back there and does not have to open the tab.
- **There are two kinds of memory, without a permission.** The global memory is for all agents, and the memory of a project is for the agents that work there. The user does not have to decide who reads what. The tab only tells if a project is private: the menu of the project changes this.
- **A clown has no rule of its own.** It reads what each other agent of the project to which it is bound reads. The clowns that are bound to none share one memory, and their tab shows it as **Clowns**.
- **The answer shows which records the agent got for the message**, in the row **From the memory**. If the agent was ready before the search, the row says **Records came too late**, because the user must not think that the agent knew them. A press on a name opens the record. If the search failed, the row is there too, with the reason, because the agent then does not know what the memory has.
- **The user chooses who picks these records**, in Settings → Memory. At first it is nobody, because the message and the summaries go to the service of this model. The page names the service. Circus Core tries a model and its key before it takes them.
- **A switch turns the records off and keeps the model**, because the user needs them often but not always. It is in Settings → Memory and in [the settings of one chat](#settings-of-one-chat), and an agent can turn the general one with `circus settings`. The choice of a chat does not count for its helpers. Without a model neither switch is there.
- **The models start before the message.** After a rest they need some seconds. So the page tells Circus Core when the user begins to write or to speak, and never the text. A look at a chat is no sign, although Circus puts the cursor into the field then. A press into the field is one, and so are the way back from another program and the first key of a shortcut that another program takes, such as one for dictation.
- **An older Circus Core has no memory.** Then only the tab says so.

### MCP servers for the scripts

Each agent has its own settings and its own login for a server, and its scripts can use neither. So Settings → MCP servers has one list for all agents that work with scripts.

- **One login is enough for all agents.** Circus Core keeps it, not the agent. Only the window in which the user starts a login opens its page.
- **Servers come from the user or from the settings of the agents.** Circus copies the address and never the login, and it does not change those settings. A server that is in the list already shows there as such.
- **A row tells the state of its server:** the number of the tools, a login that is missing, or the reason of a failure. The button in the row does what helps.
- **A press on the name opens the details:** the line that tells the agents when to use the server, the secrets and a check box for each tool. A tool that changes data says so.
- **Scripts do not ask before a call.** The page says this below the list, because the check boxes are the only limit.
- **Undo takes the place of a removed server.** It brings back the login too.
- **An older Circus Core has no list.** Then only the page says so.

### Settings of one chat

The three dots in the header of a chat open a card with the settings that can differ there. Its heading says for each part if it applies to **this chat** or to **all chats**. Above the settings stand the buttons that do something in this chat: those of extensions, and **Export…**. They are raised, as everything that the user can press: a flat row belongs only into a menu, and in a card it looks like a heading. The command **Rename Session** opens another card, only with the name, icon and color of the chat.

- **As in Settings** is the normal state. The chat keeps only what differs, so a new choice in the settings moves all chats without an own choice.
- An own choice is bold and has **Only this chat** below it. Nobody must open a menu to see why a chat sounds different.
- What is gone does not change to something else silently. The card says **not set up any more**, and a message fails with the reason. Another service could cost money or get a private recording.

### Exports

The three dots below a message of the user and below an answer save this message or answer, its full turn or the whole chat as a file. **Export…** in the card under the three dots of the chat and **Export Session…** in the commands save the whole chat too. All of them open the same small dialog with a name and a format.

- **A turn is a message with everything that the agent did for it.** An answer is only what the agent said after its last step: its words between the steps tell about the work and do not answer.
- **There are three formats.** Markdown is for a text, HTML has the look of Circus, and JSON is for a script. The next export begins with the format of the last one, and an ending that the user types into the name chooses the format too. The menu does not copy in these formats, because Copy next to it already takes the text.
- **All three have the same content**: the messages, the answers and one line for each step, because the results of the steps would hide the conversation. One message or answer stands alone, without the title and the names.
- **An HTML file needs nothing around it.** Its pictures, its styles, the quoted lines and the live pages are inside, and the pages still run. It is made for other people, so it cannot load anything from the network, and links to files of this machine become plain text. A block of an extension shows its source, because the extension is only in Circus.
- **A whole chat also has the part that is not loaded.** If an earlier part does not come, nothing is saved and Circus says so: a file with a hole looks complete.
- In Markdown the headings inside a message go below the heading with the name of its writer, so that they do not look like a new message.

**Settings → Export** has the folder for everything that Circus saves, also for the exports of **Resources** and for pictures. At first it is the folder for downloads. The Windows program keeps the choice, because it writes the files, so Circus and Circus Dev each have their own. A new file never replaces an earlier one. If the folder is away, such as on a drive that is not connected, the file goes into the folder for downloads and a message says so, because the export itself must not be lost.

### A conversation without buttons

Send becomes a wave while the message field is empty and the agent does not work. It is there only when the recordings reach the agent and the agents can speak. A press opens the microphone, and the user only ends the conversation, with **Stop** or Escape.

- **Each piece goes at once, and the agent finds the end of the thought.** A piece ends after a pause of 0.5 seconds, or of 0.2 seconds after 10 seconds of speech. The agent takes the pieces into its current work. It tells with a few words that it listens, and can already read what the talk is about. The user tried this next to the other ways, and it felt most like a talk. It costs more answers of the agent, but the history before them comes from its cache.
- **The user can choose another way** in Settings → Spoken messages, or with `circus voice turns`. The length of the pauses is not there: nobody can judge such a number by ear, and a wrong one breaks the talk.
- **The chat shows the pieces as one message until the agent answers.** They have one player with the sound of all, one text and one row of buttons, and the silent work of the agent stands below. A bubble for each piece made one thought look like ten messages. A text or a spoken message of the agent begins a new one, also a short "yes", because otherwise it would stand in the wrong place. What the user marks stands in this message too, between the words before and after it, so that "this one" reads as it was said. The player still has the sound of all. A recording without a text has only the words "Voice message" there, which keep its place. Copy gives the same order.
- **With `typesafe` or `openrouter` a complete thought goes.** People stop in the middle of a sentence to think. After each piece [a judge](../src/built-in/voice/core-turns.ts) reads all words so far. A complete thought goes at once, about a second after the last word. An incomplete one waits for more, at most 6 seconds. All pieces go as one voice message.
- **This judge is Jev**, a model that only decides. In a trial with 29 Russian texts it made no mistake and answered in 0.17 seconds. It gets the words of the user, so it works only after the user chose it.
- **With `nobody` a pause of 1.2 seconds sends.** [The numbers](../src/speech/turns.js) come from real talks. A whisper, a click and a breath send nothing.
- **Nobody interrupts the other.** The agent speaks on while the user does, and its next words wait for their turn. The first version stopped the voice at the first words of the user. But a sigh stopped it too, and then the user could not hear the rest.
- **The agent begins only while the user is quiet**, after a pause of 1.3 seconds. When the user speaks on before the first word, the answer came too early: it does not sound, it is not in the chat, and `circus voice say` tells the agent to wait for the rest. In the first talks 8 of 23 answers came into the middle of a thought, and each time the user spoke already or half a second later. A sound without words only delays the answer.
- **No model listens for the end of a thought.** On 171 pauses of real Russian speech Smart Turn v3.2 took 4 of 10 pauses inside a thought for its end when it found 9 of 10 ends, and Inworld SAVA took 8 of 10. Many of these phrases sound complete, and only the next words show that they were not.
- **A quiet sound of two notes tells that a message went**, because the user does not look at the chat. It comes when the agent has the message, and not before. The settings turn it off.
- **The agent does not write again what it said.** The words stand in the chat with their player. When they are the whole answer, the agent ends its turn without a text.
- **The agent of the chat answers**, not a model of its own for the talk, because the user wants to talk with the one who does the work. A line in each message tells the agent that the user only listens. The user does not see this line. In a conversation the agent also tells before each larger step what it will do, because silence sounds as if it forgot the user.
- **The end stops the voice and not the work.** What the user said until then still goes to the agent, because nobody wants to say a long thought again.
- **It ends when the user leaves the chat**, as a recording does, and after five minutes in which nobody speaks and the agent does not work. So no microphone stays open by mistake.
- What did not reach the agent ends the conversation, and the recording waits in the row with the reason and **Try again**.
- **Everything that the user marks goes to the agent at once**, without a word and without a button, because the user talks about it at the same moment. This is the same for an answer, a file, a web page and the tab of an extension. The agent gets the words before the mark, the mark, and the words after it, so it knows what "this one" is.
  - The mark parts the recording in the last pause between two words, or in the next one within 3 seconds. No word is cut, and each transcriber can read both parts.
  - A line of a drawing waits 1.2 seconds for the next line, so an arrow and its circle are one drawing. What the user takes back in this time does not go.
  - Selected words alone send nothing, because people also select what they only read. A reaction or a comment sends them.
  - **The finger 👆 only points.** It stands in the place of the microphone, in the menu over a selection and in the window of a comment, and sends the words or the place at once. The user says the rest aloud, so a comment is not necessary. It is an emoji like the reactions, because it works like one, and below the quote it points at it. Outside a conversation it is not there: without words around it, it says nothing.
  - Escape first closes the window of the comment, or stops the pen or the choice of an element. The next Escape ends the conversation.
- **The rules for speech come with the first message of each conversation**, not with the instructions of the session. Other instructions would lose the cache of the whole history. The first message after the conversation tells the agent that the user reads again. An agent that still works hears it at once, and the chat shows this as a message between agents. Outside of a conversation the agent can still say its short messages.

The button for emoji and GIFs stands to the left of the microphone. An emoji goes to the cursor and closes the popup. With Shift it stays open for the next one. A GIF goes to the draft and not to the agent, so the user can still write to it. A drop anywhere in the chat takes files of any type.

### An answer read aloud

**Read aloud** below a finished answer reads it in [the voice of its chat](./extensions.md#spoken-messages). An agent speaks only in a conversation, and this is the way to hear an answer outside of one.

- **All that the agent answered since the message of the user sounds.** It can stop more than once: a helper or a long command wakes it, and it adds to its answer. The texts between the steps of a long turn tell about the work, as in [an export](#exports).
- **The button comes when the agent stopped**, because until then nobody knows if the answer is complete.
- **A selected text can sound alone**, with **Read aloud** in the buttons over it. A long answer has parts that the user wants to hear again, or only them.
- **A player stands at the top of the chat while a voice speaks**, also for a spoken message of an agent. The words and the cross stand above, and below them are [the controls of a sound in Files](../src/sound-controls.js): the time line, and under it one row with Play, the time, the volume and the speed. A player of its own, with Play next to the words, looked like nothing that the user knows. It is a raised panel such as a question, so it does not blend with the chat. The sound goes on while the user reads and changes chats, so it is in every chat, and its words lead back to their place.
- **The whole answer is made at once**, not only the sentences that are next. So the time line has its true length and moves to any place. The price is the sound of a long answer that the user stops early.
- **A voice gets words, not Markdown.** Code, pictures and addresses are left out.
- **It changes nothing in the chat.** The agent does not hear of it, and the history does not grow. The same words in the same voice are paid once, and when the agent adds to its answer, most of the earlier sound is used again.
- **An answer whose sound is on this computer has another icon**, with the name **Listen again**. So the user sees that it plays at once and costs nothing. It is the same button, because two of them would do the same. After a change of the voice or of the answer it is **Read aloud** again.

### A text from an extension

An extension of Pi can write into the message field, or ask for a long text.

- **An empty field gets the text at once**, and a short note tells who wrote it. The focus stays where it is.
- **It never takes the place of what the user wrote.** Then it stands in [the row above the field](../src/real/offered-row.js) with **Add to my text** and a cross. It goes below the text of the user, and Ctrl+Z takes it out again. A newer text of an extension takes the place of the one in the row.
- **Each text comes once.** After a reload only a text that no page saw comes, and only if the user sent no message after it. The row stays over a reload.
- **A question for a long text has a field of several lines in its card**, because the user edits the text that the agent gave. All other answers in own words go into the message field. Enter makes a new line and Ctrl+Enter sends, as in the questions of an answer. What the user typed stays over a reload.

### Attachments of a draft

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

## Minimal intervention

The interface moves only as much as the action needs.

- What the user pressed stays in view and keeps the focus.
- A block that opens scrolls into view by the smallest distance. [reveal.js](../src/reveal.js) does this for all blocks.
- An update during the work keeps the scroll position, the selection, the draft and the blocks that the user opened.
- The chat follows new text until the user scrolls up. **Jump to latest** follows it again.
- **A comment sent while reading earlier messages keeps the place.** The new turns, from that comment on, have their own scroll and the message field on the right. The reader can drag the divider. The side panel keeps its view and width. **Jump to latest** or a scroll to the end on the left brings the columns together at the end. The cross brings them together at the reading place.
- When there is room for only one column, **Jump to latest** shows the new replies and **Back to reading** returns. The cross keeps the end. A resize keeps both places, and the last column in use stays in view. An answer that ends does not close either view.
- This starts only for a comment in the chat, not a plain message or a comment in a side panel. **After a chat annotation** under the three dots can set all chats to jump instead.
- **An answer moves the chat only when it was the last one.** While other questions of the chat are open, it stays, also when the agent begins to write. The user goes from question to question, and each jump to the end took them away from the next one. After the last answer the chat goes to its end, as after a message. A question does not count here when the user wrote something else after it, or one old question would hold the chat for ever.
- A list does not grow or fold while the user reads it.

## Overlays

A menu, a popup or a dialog has a shadow and lies above all other content, also above headers that stay at the top. This is true while the user scrolls and resizes the window. Check both what is painted on top and what gets the pointer.

**Dim the area that a modal dialog blocks.** A shadow alone can make a dialog look like a window that the user can move aside. For example, **Feedback** dims the whole window. A dialog that blocks only one chat dims only that chat. Leave the background of a nonmodal menu or tooltip unchanged.

All modal dialogs use the same `--modal-backdrop` from [the kit](../src/kit.css) through [dialog-styles.js](../src/dialog-styles.js). Check the result in both light and dark modes. The build check refuses a separate backdrop.

**A press outside closes it and is a cancel**, as Escape is. The user need not aim at a button to leave. Nothing of a dialog is used then, also not a typed name.

- The press must begin and end outside. So a selection of text that ends beside the dialog does not close it.
- Only the top one closes: the first press closes an open menu in a dialog, and the next one the dialog.
- [modal.js](../src/modal.js) does this for each dialog, and `node src/build.mjs --check` refuses a dialog that opens without it.
- A card that shows each choice at once, such as the color of a project, keeps the choice, see [the menu of a project](./project-menu.md). [A recording](#comments-on-everything) goes on.

In a row of buttons, the three dots stand after all others, also after those of extensions. A button that acts comes first, and the last one holds what has no button of its own.

A menu under a button opens below it. If there is no room, it opens above. It keeps its direction while the user filters the list.

A card for one thing has no heading and no label with the name of this thing. The user has just pressed **Change Icon**, so the word Icon above the icons says nothing new. The name stays for a screen reader. Labels are for a place with several choices, such as **New project** with its name, icon and color.

### Tips

A tip teaches a shorter way at the moment when the user took the long one. A list of all keys does not do this: nobody reads it at the moment when it helps.

- **A tip stands where the action was:** in the window of the comment, or at the button that the user pressed. Without such a place it stands above the message field. A card in a corner is far from the eyes and covers other work.
- **It looks like nothing else.** A plate with a violet tint, the lamp, the word **Tip** and keys drawn as caps. A plain row of text in a window looked like a part of this window. Amber and red stay for what waits or failed, because a tip needs no answer.
- **It answers why.** The title is what the user gets, the next line is what to do, and the last one says what happens then and which steps the user saves. “Faster: hold Shift and click a word” does not say what gets faster.
- **The third long way brings it,** because one press can be an accident. The pen on a page is different: the tip comes when the first page opens, because nobody finds it by a detour.
- **At most one tip a day, and each one at most three times.** The assistants of old office programs came again and again, and the users learned to hate them. Who used the short way in the last 14 days does not get its tip.
- **It takes no focus and blocks nothing.** A tip at a button leaves after 20 seconds or at a press elsewhere. It waits while a menu is open.
- **The user can turn off one tip in the tip itself,** with **Undo**, and all of them in Settings → Tips.
- **The counts stay on this computer.** Circus sends them nowhere.

In code: [catalogue.js](../src/tips/catalogue.js) has the texts, and [watch.js](../src/tips/watch.js) the long ways.

## Choices

One of several values is chosen in a menu and not in a row of buttons. Buttons that stand next to each other look like actions, grow into a wall with each new value and do not say which question they answer.

- The one exception is the [width of the text](./text-width.md): three short values under their heading, which the user tries one after the other.
- A button shows the current value and opens the menu below it. A long list has a filter.
- A choice from many in groups, such as a model or a voice, has [one form](../src/choice-menu.js): the groups on the left, their rows on the right, and the facts about the marked row below.
- The button is as wide as its longest value, and a number field as its longest number. A wide empty control promises a long text. The width does not change with the choice. A very long name ends with an ellipsis. Only a control under a picture of its value, such as the sample of a theme, takes the width of the picture.
- A row of a font is drawn in that font, and a row of a theme shows its colors.
- A number has a [number field](../src/number-field.js): the user types it or steps through it. Fixed sizes to press are not enough.
- Yes or no is a checkbox. A choice that a checkbox makes for the user stays in its place, dim, with the value in use.

## Menus at the pointer

A menu of the right button opens at the pointer. It does not open at the row or the block, because that place can be far from the hand. The menu key has no pointer, so then the menu opens below the element. [at-pointer.js](../src/at-pointer.js) places all such menus.

## Relief

In Circus, the relief of an element shows what it does. Minimal uses a light fill for a surface and a line between rows instead. Only the message field and what floats, such as a menu, have an edge and a shadow. It keeps the same focus rings, hover and selection states.

In Minimal, small actions without a plate give the extra space to the adjacent text. Keep the 16 px icon and the focus ring. With a mouse, use a 24 px target and a 4 px gap in the composer. The shared icon button includes the gap in its 28 px target. Use 44 px targets for touch. Send keeps its fill and size.

| Element | Look |
| --- | --- |
| Text and the buttons next to it | Flat thin lines in 25% of the text color, in the full color under the pointer |
| Everything in the interface that can be pressed | Raised. Pushed in while it is held down or on |
| A card, such as a project or a chat | Raised, also when it is open |
| Content that opens in place, and fields | Sunken |
| The chosen tab of a row | A sheet of paper that goes over into its view. The other tabs are flat |
| A message of the user | A flat sheet with one sharp corner. No other element has this shape |
| Code, output and summaries in the chat | One quiet recess, never inside another one |

- **The main action is wider** than its neighbors, as Send in the message field and Play in the player. A group has one main action, or none if all are equal. Only the main action of the whole view has the fill color.
- **One depth for every recess.** A field, a pushed button, a chosen row and code have the same shade and the same line.
- **The accent is transparent.** A layer lets the color of its parent through. The share of transparency sets how much the element stands out.
- **A nested card keeps the color of its parent.** A change in lightness shows the level. In dark mode the child must not be darker than the parent. Mix a color of its own with the parent color. Limit the change in lightness so the text stays readable.

The tokens are in [kit.css](../src/kit.css).

## Tabs

Every row of tabs has one look, in the header of the window and in a view alike: the chats, the side panel, the sheets of a workbook, the emoji and the GIFs. The element is [look.js](../src/tabs/look.js), and nothing else draws a tab.

- The chosen tab has the color of what it opens and lies over the line of its bar, so the user sees which content belongs to it. A raised plate would look like a button next to the real buttons of the bar.
- The bar is a little darker than the view. A bar inside a view is lighter than the header, so two rows below each other do not look like one.
- The other tabs are flat and get a plate under the pointer. A color of the user or the state of an agent fills this plate.
- With several panes only the tab in use has the blue line at its top.
- A tab has a cross only when it can close.
- **The first tab stands two gaps from the edge in every row,** and the plate of the plus 2px behind the last tab. The user decided this on 2027-01-02, because the header and the rows in the views had different distances. [look.js](../src/tabs/look.js) has both.
- **What can have a tab of the side panel gets no second row of tabs inside a view.** Each terminal is an ordinary tab. Until 2027-01-02 the tab Terminals had a row of its own, and the user saw two rows, two plus buttons and two ways to close. The cost is one more press for the next terminal: the plus, and then **Terminal**.
- **The cross says what it does.** It reads **End** when the thing ends with its tab, such as a terminal of the user, and **Close** when it goes on.
- A row below its view hangs from it, as the sheets of a workbook do.
- A choice moves nothing: each name keeps the room of its bold form.
- A name is whole while the row has room. In a short row the long names of the other tabs get shorter, and then the one of the chosen tab. Then the row scrolls, fades at the end where more tabs are, and keeps the chosen tab in view.
- **The title of a chat is its tab, also when the chat is alone.** A press shows the chat and does nothing more. The user decided this on 2027-01-01: the title looked like a button, and it was not clear that it is a tab. A chat alone has no cross, because there is nothing to go back to, and its name keeps the same room on both sides. The user also decided on 2027-01-01 that the first tab stands two gaps from the sidebar, for a chat and for a tab without an agent.
- **The menu of the tab of a chat is the menu of its row in the sidebar,** so that the user does not go there for a rename or a restart. The rows of the tab, such as **Close**, stand before Archive and Delete, and a chat alone has them only when one of them works. A card or a question of the menu opens below the tab, also without a sidebar.

## Cursors

The cursors of Windows are white with a thin dark line, and on the paper they get lost. So Circus draws the cursor over a text and the cursors that resize: dark, with a white edge that keeps them visible on a dark terminal.

- The pictures are the tokens `--cursor-…` in [kit.css](../src/kit.css). Take the token, not the word `text` or `col-resize`.
- The browser cannot use a picture where it chooses the cursor itself. So [kit.css](../src/kit.css) names each kind of text to read or to select. Add a new kind there.
- A drawn cursor is as large as the one of Windows at the usual size: with its edge, 9 × 17 px over a text, 23 px long on a line. A larger one covers the text and looks like a fault.
- A drawn cursor does not follow the size and the color from the settings of Windows. The arrow and the hand stay those of Windows.
- The edges of the window, web pages and the HTML pages of an answer keep their own cursors.

## Text styles

All text of the interface takes one of the styles of [kit.css](../src/kit.css), which **Type** in the UI kit shows. A view with sizes of its own looks foreign next to the chat.

- `--font-body` is for all text: messages, rows, tabs, controls, notes and times.
- `--font-title` is for the title of a panel or of a page in it. `--font-code` is for code, commands and paths.
- `--font-large` is for a short text that stands alone in an empty window, such as the greeting of a new chat.
- `--font-small` stays in the tooltips, menus and hints that have it. A new view does not take it.
- Weight and color show what is more important: a name is semibold, and a note is muted. Write `font-weight:var(--strong,600)` for a name, because Minimal has the lighter 500. The user chose it on 2027-01-02. Segoe UI draws 500 as semibold, so [the theme](../src/themes/look.js) takes the variable file of Segoe there. Windows 10 does not have this file and keeps the semibold. A smaller size does not show this.
- If no style fits, ask the user before you add one to the UI kit. [A check](../checks/text-sizes.test.mjs) refuses new sizes in `src/` and names the exceptions, such as an emoji, a sample page and the headings of a document.

## Gaps and sizes

- Leave 8px on each side of the text or placeholder in a field, and never less than 4px to the visible edge. In a field with buttons or attachments, draw the ring around the whole field, not the text inside. Use `--field-outline` for focus and the thin `--field-mark` for the last answer that takes comments. Only keyboard focus needs the stronger ring. A focus ring is 1px everywhere. The user decided this on 2027-01-01: a 2px ring around a card looked heavy.

- A small raised button has 8px to every edge of its bar or popup, and 4px to the next button. The token is `--edge-gap`. In a card of the sidebar the gap to the edges is 4px. In a card with two lines the button stands in the middle of the height and keeps 4px on the right, so that it is in one column with the button of its group.
- The edge of the side panel and each line between two panes take the pointer 5px on both sides, above everything in the panel.
- Neighbors that belong together form one plate, such as the machine, the folder and **Open Session…** below the message field: one line of 1px divides them, and only the outer corners are round. A new part joins the plate, also in a narrow window. A round corner in the middle would make it look like a stranger.
- The buttons that finish a card, a form or a dialog stand next to each other on the right, and the main one is the last. So a question, a permission and a comment end at the same edge as the message field with its Send. The forms of the agents and the cards of an error or a login had them on the left until 2026-12-31.
- Equal buttons have the same plate and the same icon size everywhere. [icon-button.js](../src/icon-button.js) is the only button with just an icon.
- Icons in one row are drawn in the same way. A row of line icons, such as the buttons of a message, takes no solid one, because it looks like a selected or filled button.
- Icons of one set must look equally large. Measure the visible drawing, because the box can have empty margins.
- [The check of the insets](../checks/insets.cjs) measures the painted plates and refuses other values.

## One element for one purpose

Before you add an element, look for one that does the same work, in the UI kit and in `src/`. The cross, the chevron, the slider, the dialog, [the field for text](#one-field-for-text), the shelf of attachments, the comment window and [the row above the message field](../src/field-row.js) exist once. A second version drifts away from the first, and the user has to learn both.

Every button has a tooltip, because an icon alone does not say what it does.

### One field for text

Each field in which the user writes free text is the message field: [the same element](../src/editor/answer-field.js) with files, a recording and the emoji. It is so for the answer to a question, for the change of a message that was sent and for a message that waits. The user decided this on 2027-01-02. A field with less looks like the same thing and then refuses what the user does everywhere else. And who cannot type, or does not want to, must be able to speak in every place and not only in one.

- **A place only takes away.** If a text goes where no file can go, the field there has no plus. Nothing is added or drawn in another way for one place.
- **Dictation stays in each field.** Where a recording cannot go, its words go into the field. So [a field that holds only text](../src/editor/text-field.js), such as the instructions in the settings, the prompt of the work summaries, the task of a clown or a message in Feedback, has the microphone **Dictate** and the emoji, but no files and no GIFs. The words also arrive when the user opened another page meanwhile.
- **No emoji in a dialog of the sidebar.** The dialog covers the whole page, so the list of the emoji cannot open above it.
- **The window of a comment keeps its own tools.** It has the same files and the same recording, but its reactions stand in place of the emoji.
- **A secret has no microphone,** because a service could get it with the recording.
- **A conversation by voice stays in the message field,** because it belongs to the chat and not to one answer.
- **Send works during a recording.** The recording ends and goes along. If it got lost, nothing goes, and the field says why.
- **A short value is another thing.** A name, an address, a key, a number and a search have a field of one line without buttons.

## Custom color

A chat, a project and a mark on a picture take any color from one [picker](../src/panels/color-picker.js). A chat and a project open it from the end of one [row of colors](../src/color-choice.js).

- **The picker** has a field for saturation and brightness, a bar for the hue and one line with the value. The button before the value names its format and opens the list: HEX, RGB, HSL, HSB and OKLCH. It is a menu and not a row of buttons, because five names do not fit into a narrow sidebar. All pickers keep the last format.
- **Any value goes in as it is.** The field reads all these formats, with commas or spaces, and also the names of CSS. A pasted value brings its own format with it, so the user never chooses the format before. The text does not change under the cursor. After the field loses the focus, it shows the color in the usual form. A value that is not complete changes nothing.
- **No transparency.** The color is mixed with the paper anyway, so the transparency of a pasted value is left out.

## Three sets of icons

- **Interface icons have three sets.** Relief is the color drawings from Fluent System Icons. [Flat](../src/flat-icon.js) is the same drawings in plain colors, made from them by the program: ten hues with three tones each, no gradient, no light and no depth. Line is the monochrome [line drawings](../src/minimal-icons.js). All share a name and a 16 px box. The theme field **Icons** chooses the set. Its automatic value is Relief in Circus and Flat in Minimal. The user decided on Flat for Minimal on 2027-01-02, because gray outlines have no character and all look alike.
- **An icon with two drawings works in each set.** An extension that supplies its own SVG uses `--color-drawing` and `--line-drawing` to show one drawing at a time. To have a flat drawing too, it uses `--relief-drawing` and `--flat-drawing` in place of `--color-drawing`. The logos of agents and editors have only two: their colors belong to the brand.
- **Chats and projects take their icons from one library.** The picker, the sidebar and the chat header use the same drawings. Changing the style does not change the stored choice or recolor an uploaded picture. In Circus, the color of a chat or project belongs to its card. In Minimal, a chat with a color has a light fill. With line icons, the color tints the icon.
- **Agent marks and clown portraits follow the set too.** With line icons, the shape of the hat identifies the clown without color, and emoji in the picker, reactions and annotations use Noto Emoji. The text of a message keeps its own emoji.
- **The search over the library is in English and Russian**, as the one of the emoji. Each icon has [words](../src/sidebar/icon-words.js) of its own next to its name. The field has the focus when the panel opens. Enter takes the first icon, and the card stays open, because the row or the header already shows the choice.
- **The color set in the icon picker shows parts of one picture**, not an image for each icon. For the browser, an image of an SVG is a document of its own, which takes 1 ms. A place with a few icons that repeat, such as the sidebar, has images.
- **Text has thin lines in the color of the text**, such as Copy, Quote and the row below the message field.

Signs without a body, such as arrows, the plus, the cross and the buttons of the window, are plain in both places.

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
- A notification comes only when an agent needs the user or failed, and only while another window is in front. The prototype draws it in the page. The app has no notification of Windows yet.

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

## The workspace

- A window shows several chats as tabs and next to each other. A click on a chat in the sidebar opens its space, or the group that it belongs to.
- **A new chat with something in it keeps its row**, as New chat, while the user is in another chat: with a text, a file, a comment on a file or a page, or a running terminal. Before, its row went away, and the next **New chat** brought the old text back, so the text seemed lost first and then stood where the user wanted an empty chat. Only an empty new chat goes when the user leaves it, and **New chat** always opens an empty one. × on the row deletes it and always asks, because nothing brings a draft back.
- **A tab without an agent is a row of the tree**, because the user looks at the tasks or a web page of a project without a chat. The buttons that create stand in the order New tab, New project, New chat, because chats and projects are made most, and the user kept pressing New tab by habit where it stood last. Its page is only the side panel: alone in the window it has no name above its tabs, and next to other chats the name stays, to switch and to close. The panel is without the views that belong to an agent: History, Changes, Resources and Routines. It takes the name of its first view, unless the user named it. A tab in which the user opened no view goes when the user leaves it, as an empty new chat, so that it makes no rows of its own. Closing a tab keeps nothing in the archive, and it asks only when terminals of the user run in it.
- **A closed tab stops no agent.** × on a tab closes the view. Only the sidebar closes a chat: its menu, the menu of its project, or × on a chat [that rests](#archive).
- The tabs of the chats and of the side panel take the mouse and the keys of a browser. They share [one module](../src/tabs/index.js), and a new row of tabs must use it. The [look](#tabs) is shared by all tabs.
- **The user arranges Circus once.** The window stores each change of the layout after one second, so all is there again after a restart, an update or a crash: the tabs, panes and width of the side panel of each chat, the groups of chats, and the windows with their places. A web page loads again when the user comes to its tab. A layout that comes back takes no focus.
- The end of the app keeps all windows. When the user closes one of several windows, it does not come back. The first window always opens.
- Each chat has a side panel of its own. It takes [the room that the text leaves](./text-width.md#width-of-the-side-panel), or only [what a small view needs](./text-width.md#small-views), until the user drags its edge. Spread over the chat, it also takes the header: only the name of the chat stays, or its row of tabs, and the tabs of the panel start next to it. The button that closes the panel is not there, because next to the name it would look like a button of the chat.
- **The tab Tasks goes along from task to task.** A press on the button of a chat there opens the chat, and its side panel shows the same list: with the view, the words, the open groups, the place and the width. The row of the open chat is marked, so the user goes through the work of many agents without a new search for each one.
  - A pin next to the name says that the tab is held. Its tooltip tells the rest.
  - The own panel of the chat waits behind it and stays as it was, also open or closed. It is back when the user closes the held tab, or comes to the chat in another way, such as from the sidebar.
  - The list belongs to the chat that it came from. A press that leads back there brings it home: it is an own tab of this chat again, without the pin, in front of the others and in the state that it has now.
  - What the user opens meanwhile, such as a file, stands next to the held tab and belongs to the chat. It joins the own panel, which is then open.
  - In a group the list stays in its chat, because it is on the screen already. In a narrow window, where the panel covers the chat, the button only leads to the chat.
  - A held tab is there again after a restart. Each view can have this, see [held.js](../src/panels/held.js), but only Tasks uses it.
- **A list in the sidebar leads to the chats, and the window stays the same.** The Inbox takes only the place of the tree on the left. A press on a question opens its chat at this place, as a press on the chat does, and the list stays for the next one. An answer leads to that one, see [the rules of the Inbox](./extensions.md#the-questions-of-an-agent). The chat already has the context: the messages, the files and the results of this agent. A second screen for the same question looked like a chat but was none, and the user did not understand where they were. Only Settings takes the whole window.
- **A text of an agent has one renderer.** Wherever Circus shows it, it is drawn by [one module](../src/embeds/answer.js) with the look of the chat.

## Search

[Search](./search.md) has the rules of all searches: over all chats in the sidebar, in the open chat, and in the side panel.

The buttons inside a search field are flat, because the field is a recess and a raised plate in it would be a second layer. Their plate comes with the pointer. They keep 4px to each edge of the field, as the buttons of a card do.

## Settings

**Settings** and **Feedback** stay at the bottom of the sidebar, below [Hidden](#hidden) and outside the scroll of the list. Feedback is always below Settings, so both stay in reach even with a long list. Ctrl+, opens the settings too. The name **Circus** at the top has no menu: it held only the settings and the commands, and those have Ctrl+Shift+P. While a page such as the settings is open, the sidebar shows the rows of that page, and **Back** at the top leads out at the first level.

**Instructions** starts empty. The user saves one text for all agents and helpers in Circus, so tools outside Circus do not get it. An explicit **Save** keeps an unfinished edit out of the next chat.

**Shortcuts** lists each Circus command, even one without a key. The command keeps its ID when its label changes. Settings, the keyboard, the menus, the palette and Help use the same list, so an old key cannot run one command and advertise another. A new binding replaces all defaults for the command on this computer. Check for conflicts before saving and again on reset. Use the physical key for letters so a change of keyboard layout does not move a shortcut. Keep text editing, dialog navigation and the keys of programs in a terminal local to those controls.

**All pages have one layout,** so the user learns once where a thing is. Before this rule, each page had buttons in places of its own.

- A page is its title, one line that says what the page is for, and groups.
- A group is a heading and one raised card of rows. An action for the whole list, such as **Add a provider…**, stands on the right of the heading.
- A row has its name and a muted note on the left, and all its controls on the right edge.
- What a row asks for, such as a login or a key, unfolds inside that row. Its buttons stand at the bottom right, and the main one is last.
- Only a large task, such as the list of all providers or a new profile, has a page of its own, with a step in the path.

The styles are at the end of [styles.js](../src/settings/styles.js).

**The field over the sections searches the pages.** It is the field of the sidebar, as over the Inbox. A section with a match stays in the list, and the places found stand below it, as the messages below a chat that [Search](#search) found. The search reads the pages themselves, so a new setting is in it without a word list.

**Inside Settings, Back goes one step along the path the user took.** A link or a page of its own, such as a new profile, adds a step. A form that unfolds inside its row adds none: Cancel or Esc closes it. Both Back buttons and Esc return to the previous place, with its scroll position and focus. The breadcrumbs at the top go straight to any earlier step. For example, **Tools** can lead back to **Codex** and then **All agents**, but a choice of **Tools** in the sidebar starts there. Leaving a form this way has the effect of **Cancel**, not **Save**.

**A setting shows its result.** When a setting changes anything in sight, its page shows how it looks before and after. The user compares with one look, and does not leave the settings for each value.

- **A few fixed results stand next to each other,** such as the two looks of a folded chat. A press on an example chooses it, and a blue-gray edge marks the one in use. The examples take the place of a menu or a checkbox, so that one thing has one control. If another control has the choice, as in **Voice messages**, the examples say **In use now**.
- **A result with many values has a live sample,** such as the font and the size of the terminals, or the theme. It follows each choice at once.
- **A list of switches has an example at each switch,** as in **Questions** and **Extensions**. It fades when the switch is off. A built-in extension draws its own in `example.js`.
- **An example has the markup and the styles of the product.** It does nothing itself and takes no focus. In code: [examples.js](../src/settings/examples.js) and [samples.js](../src/sidebar/samples.js).
- **What nobody sees has no example:** passwords, the keys for GIFs and for the web search, the profiles of Workflow and the updates. A voice has **Listen**.

### Installation of agents

A message field without an agent makes no sense. So on a computer without any of the supported agents, a dialog opens before the first chat, and after **Skip** a new chat shows one button in place of the field.

- **Only a full answer opens the dialog.** A slow search, a failure or an older Circus Core is not "no agent". A user with an agent never sees the dialog, and after **Skip** it does not come back.
- **The command and the button do the same.** The user can copy the command or let Circus run it. It comes from Circus Core and is that of the maker of the agent, so the page cannot run another one.
- **The installation is a terminal**, because an installer asks questions. The log shows its text and takes the answer. Circus answers only one question itself: it says no when an installer wants to start its agent in this terminal.
- **The program that tells its version is the end**, not the end of the command. An installer can end without an error and without an agent.
- One installation runs at a time, and all of them have one log below the list. So no row changes its height, and nothing moves under the pointer.
- **Settings → All agents** has the same list, and the menu of a chat has only the installed agents.

Below it, **Added agents** has what the user added: each agent that speaks ACP can work in Circus.

- **The list to choose from comes from the public registry of ACP,** with some known agents that are not in it. Circus asks for it only when the user opens **Add an agent…**, so no window goes to the web for it on its own. What is on the computer already comes first.
- **Circus installs such an agent for itself**, in its own folder, and takes the program of the user if there is one. The list does not log in, because each maker has its own way. The chat does: its card has a button for each login that the agent offers, with the name that the maker gave it. If the agent offers none, the card repeats what the agent says about its login. **Try again** is there in each case, because the user can log in outside of Circus.
- **Circus starts an agent once before it takes it into the list.** So a wrong command gives its reason in the form and not in the first chat.
- **The mark of an added agent has the color of the text.** The registry has only shapes, and a shape in one color fits each theme.
- **An added agent has no page of its own.** Circus does not know its login or its options before a chat has them. Its command and its variables are in its row.
- **An agent from an extension has no buttons.** It comes and goes with its extension.

Each installed agent has a page of its own below **All agents**. It has only what belongs to one agent: the version, the login and the options that no other agent has. The model and the reasoning stay in the chat, and scripts stay in **Tools**.

- **The version is that of the chats.** Claude Code and Codex run inside an adapter, which brings its own version. The program of the user is named beside it only if it differs.
- **The login is that of the agent**, for all its chats and for its own program. Circus passes a key on and keeps nothing. Pi and OpenCode do not tell their login, so their pages name the command and do not guess.
- **Circus asks an agent only when its page opens,** because the question can start a process.
- **A logout asks first if chats of this agent work.** They would stop in the middle.
- **Nothing chosen means "As in Claude Code"**, and then Circus sends nothing. So an option that the user set in the agent itself keeps its effect.
- **Pi keeps a choice in its own settings,** so it also counts outside of Circus. The page says it, because Circus cannot take it back.
- **The page of an agent never waits without an end.** It says that Circus asks, asks again after a restart of the agent host, and after 30 seconds or a failure gives the reason with Try again.
- **A choice is for new chats and helpers.** An open chat keeps its values, because a change in the settings must not change the permissions of an agent at work.

## Archive

**Archive** in the menu of a chat closes it, and so does × on a chat that rests. Each project has its own archive, so a closed chat stays near its work. A press on an archived chat brings it back, and its agent sleeps until the next message. If the agent does not stop, its chat comes back, because an agent that runs must be in sight. **Sleep** in [the menu of a chat](./chat-menu.md) also ends the process, but leaves the chat in its place.

- **Only a chat that rests has ×.** It shows on hover and closes the chat with its helpers in one press, so the user can clear finished chats fast. An × stood next to each name before, and a press by mistake stopped an agent or a whole project. So there is no × while the chat or one of its helpers works, runs a terminal, waits for the user, speaks, starts, stops or is not connected yet. It comes and goes with this state. If work starts at the moment of the press, the question about the work comes.
- **A project in use has no ×,** because it holds many chats. It closes only from the menu of the right button. An archived chat has a trash, and a project in the archive has ×.
- **An agent that works never stops without a question.** Archive and Delete of a chat and Close Project ask each time, and this question has no **Don’t ask again** and no switch in the settings. An agent works while it has a turn, waits for the user or runs something in the background, and also while Circus is not connected to it yet, because then nobody knows. The helpers of a chat count too. If another agent starts to work while the question is open, the question comes again.
- **What has stopped goes in one step** to the archive, because it comes back as it was.

The archive has a trash of its own, which shows on hover as in any row. It deletes all chats in this archive at once, closes the projects in it and asks first, with the number of both. **Don’t ask again** for one chat does not cover it. The archives of open projects inside the same place stay.

**Settings → Archive** turns the archive off, for a user who starts and closes agents all the time. Then the menus have only **Delete**, and × deletes too. The choice holds for all windows, and the archive is on at first, so that nobody loses a chat by accident. Without it:

- Delete and × stop the agent and remove the chat from the sidebar, without Undo. They ask, and the user can turn the question off for chats without work in progress. A project closes as it always does.
- An agent that does not stop still brings its chat back.
- The row of a chat goes before its agent has stopped. Its project can close or go at once too, and waits for the agent out of sight.
- What is in the archive already stays there, with its trash.

### A project closes and stays

**Close Project** in the menu of a project takes it out of the sidebar. Its agents stop, and its chats go to **Settings → History**, as deleted ones do. The project itself stays with its name, look, folder, instructions, memory and tasks, because the user often comes back to a folder after weeks, and the knowledge about it must not be lost. So the sidebar has no Archive and no Delete for a project. The user decided this.

- **It comes back in two ways:** **Open** in **Settings → Projects**, or its folder in the dialog of New project. Only one project has a folder on a machine, so this dialog then offers **Open Project** and hides the name and the look. The projects that closed with it come back with it. A chat that the user restores from History also opens its project.
- **It asks if there are chats,** and says where the project and the chats go. An empty project closes at once, with **Undo**.
- **Only Settings → Projects deletes a project for good.** The question counts what goes with it: the texts of instructions, the tasks and the records of the memory. If Circus Core cannot delete them, the project stays there closed, and the user can try again.
- **A project that went to an archive before this** stays there. A press brings it back with its chats, and × closes it.

### Deleted chats

A deleted chat leaves the sidebar, and its history stays. **Settings → History** lists it with its project, the date and the size of its history. The helpers that agents closed are there too, because they can also hold a secret.

- **Open** shows the chat without a start of its agent. **Restore** starts the agent and brings the chat back to its project: that of its owner, or else that of its folder.
- **Delete history** removes the messages, the steps, the pictures and the recordings for good. It always asks and has no **Don’t ask again**, because nothing brings them back.
- **A fork needs the messages of its source.** So the question names all forks, and the only answers are **Delete with its forks** and **Cancel**. If the forks changed in the meantime, nothing goes and the question comes again. A fork that is open stops first.
- **Only the user can do it.** `circus` has no command for it.
- **What stays:** the session files of the agent, which Circus never deletes, and for some hours the text in the journal of the agent host. The question names the first.
- The chat leaves the lists at once. The host then needs some seconds to remove the last pieces of the text from its file, and the page says so until it is done.
- The chat of a deleted clown comes back as an ordinary chat, because the clown itself is gone.
- A chat without a message is not in the list. A chat that was deleted before this list existed is not in it either.

## Clowns

A clown is an agent that stays. It has a name, a folder of its own and one chat, and it takes any work.

- **The clowns stand in a panel like a project,** with the same frame, indent and fold. When it is folded, it shows the clowns that work or need the user, as a folded project shows its chats. It has no menu, and nothing can move into it.
- **The button New clown is always there,** also while Circus Core restarts. Only a Circus Core from before the clowns has none.
- **A chat can become a clown.** Its menu has **Make Clown**, which asks for a name and a look. The same chat goes on as the clown, with its history, its agent and its folder: the user decided on 2027-01-01 that no copy is made. The chat leaves its project, and the clown is bound to it. A clown from a private project stays closed to other agents. The entry rests while the agent works, and a helper or a chat of another computer has none.
- **A clown can go on with another agent in the same chat,** as [each chat](#another-agent-in-a-chat) can. It keeps its name, its folder, its notes and its routines, and its face gets the mark of the new agent.
- **The panel stands above the projects** and takes at most 45% of the height. Without a clown there is no panel, and the button to create one stands with the other create buttons.
- **A clown never belongs to a project.** The user decided on 2027-01-01: each clown is an autonomous bot, each one is made on its own and stands in Clowns, and it can be bound to a project or start its work there. **New Clown** in the menu of a project makes a clown that is bound to it, and so do **Make Clown** and an agent that makes one. The panel shows the name of the project beside the name. A bound clown works in the folder of the project. The archive, the removal from view and the deletion of the project do not touch the clown: after a deletion it is bound to none.
- **The icon is the mark of its agent with a hat, eyes and a nose.** The shape tells the agent, and the hat and the colors tell the clown. It has the size of all other icons and must be clear at 16 px. An agent without a drawing gets the general clown.
- **The hats are soft:** muted cloth, a light trim, round corners and a faint edge. The user found strong colors with white lines too hard on 2027-01-02. Circus draws a stored face again in the present style, so older clowns change too.
- **A clown stands in its chat as a moving figure.** Its head is its icon, made of the same layers, so nobody draws a face twice. It stands beside the text, and on the message field when there is no room. It never takes a press. An empty chat has the greeting in its place.
- **The figure shows the state of the chat:** it thinks, runs on its ball while a tool works, moves its mouth while it writes or speaks aloud, waves at a question, is glad at the end and falls after a failure. Then the ball loses its air. To go on, the clown blows it up, puts its hat on and jumps onto it. Steps shorter than about a second do not change what it does, because an agent changes between thoughts and tools all the time.
- **No change of the figure jumps.** All movements start from standing on the ball, and [the movement](../src/clown-figure/motion.js) goes on from the pose of that moment. A chat that opens shows the right state at once. [A check](../checks/clown-motion.test.mjs) measures the way of each part in each picture.
- **At rest the figure costs nearly nothing:** only a blink and a breath draw. In motion it takes every second picture of the screen, up to 30 in a second, as the clown on the page of a new chat does. Each picture makes the browser go through the whole window, and the eye sees no difference. With reduced motion there is one still picture for each state. The user turns the figure off in **Settings → Clowns**, and a clown makes a movement of its own with `circus clown move`.
- **A picture that the user chose gets the same eyes, nose and hat,** also in the sidebar. They are smaller than on the icons of Circus, so the picture stays clear at 16 px.
- **The user has the last word on the look.** A clown can draw an icon for itself until the user chooses one. **New Clown Colors** and the icon of the agent permit it again.
- **The menu has no Hide, Sleep, Fork and Reset to Default Name,** because they do not fit an agent that stays. Archive stops the clown, and Delete keeps its folder and says where it is.
- **A new user finds one clown there,** the guide, which knows Circus. [Its definition](../src/clowns/built-in.js) comes with Circus: name, look, task and greeting. The greeting is a fixed text in the empty chat, so it costs nothing until the user writes.
- **The guide comes once.** The user can put it away with **Archive** and has no Delete for it. **New clown** brings it back with its chat, its name and its look. An update never brings it back and never changes what the user chose.
- **A clown without a task introduces itself,** because an agent keeps no session without a message.
- **What it sees** is what each other agent of the project to which it is bound sees, so there is nothing to choose. The clowns that are bound to none are a project of their own, and a private project is closed to them.

### Routines

A routine is work that a clown does by a schedule. The clown writes and changes it, as the user says in the chat. So nothing in the tab edits its words or its time.

- **The tab Routines has two views.** The timeline shows the results since yesterday, now, and the next starts. **All routines** also has the paused ones. A routine that runs all day has one row for its quiet runs of a day.
- **The page of a routine tells what it does** and has its last runs. The user can start it, turn it off and delete it there. It asks before it deletes, because nothing brings the routine back.
- **A change by the clown is visible.** The page tells what the clown changed and why, with **Undo**. For a routine that the clown made without a request, it tells the reason.
- **A result is one row in the chat of the clown.** It starts no turn, and its buttons open the run and the routine.
- **A run that goes on, failed or waits has a row below the clown.** The row of a finished run goes, and the timeline still opens its chat.
- **An important result lights up the clown** until the user looks at its chat. After three failures in a row the routine stops, and the clown needs the user.
- **Archive asks first** if the clown has routines that start by themselves, because they do not start from the archive.

## Another agent in a chat

The user decided on 2027-01-01 that the agent of each chat can change at any time, not only that of a clown. The reason is a limit that is reached in the middle of the work.

- **The button with the agent stands left of the model in each chat.** It rests while the agent works. A choice there changes nothing yet: the composer shows the chosen agent with its model and its level, and the chat and its row stay as they are.
- **The change happens with the next message.** Until then the way back is free and leaves no line. If the chosen agent does not start or has no login, the former one still has the chat, the message is in the field, and a line above it gives the reason and **Log in**. Stop during the start does the same without a line.
- **There is one feed.** All that was said stays above, and the line “**Codex** goes on from here” stands where the next agent begins. The chat keeps its name, its place, its task and its steps.
- **The new agent knows what the one before it knew.** Its first message carries the part of the conversation that the agent before had in its context, at most half of the context of the new one. Steps become short only when the whole does not fit.
- **An agent that comes back goes on in its own session** and gets only what was said in the meantime. If that session is gone, it begins as a new agent does, and the user sees no difference.
- **The helpers and the programs in the background go along.** They report to the new agent.
- **What a former agent said is only to read.** Search, the count of failed steps and Fork reach it, but no message there can be edited, because another agent went on after it.

## Hidden

**Hide** in the menu of a chat or a project takes it out of the way for some time. The archive is for finished work and stops the agent. Hide only takes the row out of sight, and an idle agent keeps its process.

- **The place stays.** Hide is a mark on the row and not a move. **Show** brings the row back between the same neighbors.
- **Hidden keeps to the bottom, right above Settings,** outside the scroll of the list, so it is always one press away. It takes at most half of the sidebar and scrolls inside. Without a hidden row there is no block.
- **The projects around a hidden row stand there too,** in pale rows of their own, so the tree in the block reads like the tree above it.
- **Each row has the eye.** It brings back that row alone, and the rest of a hidden project stays hidden. The eye of a project, also of a pale one, brings back all that is hidden in it.
- **No notice after Hide and Show.** Each of them undoes the other in one step.
- **An active agent must be in sight.** The row Hide is off while the agent works, waits for the user, has helpers or an active fork, or runs something in the background, and says which. A project with such an agent cannot go either. A hidden agent that becomes active comes back alone, and a short message names it. A terminal that the user started in the chat counts as well. Circus knows only these and the terminals that the agent reports, and no other processes.
- **A drag does not hide.** A drag out of Hidden puts the row at the new place, and its Undo hides the row again.

## Comments on everything

The user can comment on everything that the side panel or [an answer](#files-and-pages-in-an-answer) shows, with the same comment window, the same list and the same drawing tools. The buttons for it stand at the right end of the bar that the view has. Only the Browser has a second bar for them. A tab with a row of names has them in this row, and **Select element** is only an icon there. A terminal has its bar below it, because the first line of a screen belongs to its program: the facts are on the left, and the buttons of the comments stand before **Stop**. The drawing tools then open above this bar. A comment belongs to the place that fits its content: words, a line, a cell, an element of a page, a moment of a film or a point on a 3D model.

A comment goes to the agent with the next message. Enter in its window saves it for that. Ctrl+Enter sends only this comment at once, and the draft and the other comments stay. Where the window has **Ask agent**, Ctrl+Enter asks. The buttons say **Add annotation** and **Send now** over the chat and in each view, because **Save** next to **Send** did not say that the comment joins a list. Only for the answer to a question it is **Add to answer**. A comment names the file and the exact place. A drawing goes as a picture with numbers on it, and the text uses the same numbers.

**One word needs one click.** In chat text, Shift+Click opens a comment with the caret in the field. Ctrl+Click starts its microphone, or opens the field if recording is unavailable. Use the word under the pointer, as in the menu of the right button. With the same keys, a drag starts the same action on the full selection when the user releases the mouse button. A drag without a key, a link and Shift+Click to extend a selection keep their usual behavior. Do not use Alt+Shift: Windows can change the keyboard layout before the click.

**A comment can be a recording.** The microphone stands next to **Comment**, in the menu over a selection and in the window. It is there when the message field has one, except in a conversation, where the user talks already and [the finger](#a-conversation-without-buttons) has its place.

- A recording is a file of the comment, so it takes the same keys and buttons: **Send now** sends it at once, **Add annotation** keeps it for the next message, and the user can write next to it. The window then has no empty field: a press on **Comment** opens it. A second press of the microphone only ends the recording. Escape discards it.
- The agent gets it as a voice message, right after the words or the place that it is about. An agent that does not hear gets the text there. If nobody can make the text, nothing goes, and the window has the reason with **Try again**.
- A press elsewhere does not close the window during a recording, so the user can scroll and look while speaking. When the chat leaves the screen, the recording ends and stays in its comment.
- Several recordings in one message have their own text each, below its player, because each one is about another place.

What was sent stays in its place, pale and read-only. Only [a drawing on a live view](#drawings-on-a-live-view) leaves it. The user can take it off the view at any time: each row of the list has a cross, and the window of the comment has **Remove**. The agent keeps what it got. The cross also reaches a drawing without a comment, which opens no window, and one whose place is out of view.

### Drawings on a live view

A drawing on a picture, a film, a sound or a 3D model belongs to the file and stays there. All other views are live, such as a page, a document, a table or a terminal. There a drawing in the draft hides while the content under it is another one, and leaves the view when it is sent. Other drawings on the same screen that are still in the draft stay.

The reason is that Circus cannot always see a change, for example inside a diagram, a canvas or a frame of another site. A sent drawing would lie over other content for good. The list opens it on the picture that the agent got.

## Look

Circus, Light, Paper and the automatic accent keep the original warm paper and cream sidebar. Paper Dark uses [Gruvbox Dark Medium](#paper-dark). Minimal uses flat edges, plain colors, a system font with lighter names, closer spacing and two simple faces. Paper is plain there too: a white page, one light gray beside it and black text, or the same in near black. Its warm colors belong to Circus. Both styles use the same components, keyboard behavior and states. Choose a palette and its light or dark colors separately from the style. A chat keeps its own icon and color.

### Coding palettes

Paper, Mist, Sage and Graphite are palettes of Circus. The others come from popular themes of editors, such as Solarized, Dracula and Nord, and each has a light and a dark side. All are in [palettes.js](../src/themes/palettes.js).

- **One palette colors the window, the code and the terminals.** The user can give the code and the terminals a palette of their own, and keep the terminals light or dark. All of this is one theme in **Settings → Themes**, so a saved theme and a theme file have it too. Before 2027-01-01 the terminals had their own themes on their own page. The first start after that moves the old choice into the theme.
- **A color that is too weak gets the nearest legible shade.** Many of these palettes have comments and quiet text below 4.5:1, and here such text is small. Only the lightness moves, and only as far as needed. The terminals keep the original 16 colors, because programs choose their own pairs.
- **The code keeps the surface of the window,** also with a palette of its own. So its colors become legible on the page of the window.
- **The dark side has the structure of [Paper Dark](#paper-dark).** The surfaces between the page and the text are mixed from both, so a new palette needs no rules of its own in `kit.css`.
- **The page and the sidebar are the original ones,** where the other project has both. Some are almost the same color, so the contrast check asks there only that a surface differs.
- **What another project lacks is ours:** the light side of Nord comes from its light shades, and the light side of Palenight is Material Lighter. Graphite is a palette of Circus with the colors of an earlier theme of the terminals.

### Paper Dark

Paper Dark has the structure of Paper Light in the colors of Gruvbox Dark Medium. The shades of a dark palette are close to each other and a shadow does not show on them, so four rules keep the parts apart:

- **The sidebar is the ground.** It is `#1d2021`, and the page is the lighter `#282828`. A light sidebar leaves no room for the cards on it.
- **Each card is one step lighter than its parent,** along the shades of Gruvbox. One common limit for all levels made the third and the fourth level look the same.
- **A color replaces the color below it more than in the light.** Violet and the warm brown of the paper, or olive in violet, cancel each other to a dirty gray. So a card takes a larger share of its own color, and its lightness comes only from its level.
- **The pattern of the sidebar is almost invisible.** The cards let it through, and strong lines look like dirt there.

Code has the roles of the Gruvbox theme of VS Code, in the steps, the files, the quotes and the code blocks of an answer: red words, green strings, purple numbers and constants, aqua calls, yellow types and orange properties. Red and the gray of comments are lighter than there, to stay legible on the lines of a diff. Mist, Sage and Paper Light have two colors for the same roles.

The main button has the blue of Gruvbox, because a button made from the cream of the text is a muddy green.

The text is the cream of Gruvbox, `#ebdbb2`, and not a white. The second text, such as the name of a chat in the sidebar, is `#d5c4a1`, and the quiet text is `#bdae93`. A lighter cream had the contrast of Paper Light, but next to the other colors it looked white. So the contrast check asks less here: 7:1 for text, and 5.5:1 for a chat on the cards of the sidebar. The colors of projects and chats have the low saturation of Gruvbox too. It has no violet, so this one is ours.

The [contrast check](../checks/lib/theme-contrast.cjs) uses fixed ratios from Circus with Paper Light and its automatic accent. Each built-in combination must meet those ratios for the same text, fields, controls, icons and states. Only the text of Paper Dark and of the coding palettes has a lower limit, 7:1. A change to Paper must not move the reference. The check takes the palettes of Circus and three coding palettes. After a change of a surface or a palette, run it with `PALETTES=all`.

Compare each layer with the surface directly behind it. The [file check](../checks/lib/file-contrast.cjs) samples the chat and an open file at the same height on the gradient. It checks the header, buttons, text, rules and code against their own backgrounds. It also checks the message above the file and the draft field at the bottom, where the paper has almost the color of the sidebar. The [sidebar check](../checks/lib/sidebar-contrast.cjs) reads the painted cards, including the tint of the parent.

The theme preview and the sidebar header use the same tent. The Circus tent has curved sides. The Minimal tent has straight sides. Both use a lighter shade of the edition color on dark backgrounds so the tent stays visible. The same rule applies to the costumes in the greeting, the wait and the chat. The eyes and the mouth stay dark against the light face. In Minimal the moving figure uses the outline of its chat icon and keeps the same movements.

The kit defines the tokens on each theme root, not just the document. This lets a preview show another theme and keeps the window, its shadow trees and its chat frames in sync. Use semantic tokens, not the colors of the default theme. [Theme files](../src/built-in/guide/pages/settings.md#themes) contain differences from a built-in style, never selectors or executable code.

The app that shows each commit looks like the finished one, because the user judges the real look in it. Only its name, Circus Dev, and a teal plate with the word DEV on its Windows icon tell them apart. The plate has letters and a wide shape, so it does not look like a number of new messages. Until 2027-01-02 the tent and the headers were teal, and the app felt different from the finished one.

The Windows icons of all apps have a cream outline, because the dark tent was hard to see on a dark desktop. The tent inside the window has none: it gets a lighter shade on a dark background.

### Panels

**No panel is plain white.** Each large surface has the paper of the chat. In Circus, both Light and Dark use a fixed gradient. The first 14% has a touch of the chat color on the paper of the current mode. The rest changes to the sidebar color. Minimal keeps a flat background, and with Paper it is white: the user decided this exception on 2027-01-02. The rule applies to the chat, a new chat, the side panel with all its views, and the pages of the window, such as Settings. The user decided this on 2027-01-01.

A view paints nothing, or `var(--paper-fill,var(--bg))` when it must cover what lies below it, such as a bar over text that scrolls. The fill is fixed to the window, so such a bar does not show as a strip. [chat.css](../src/chat.css) defines it. `--bg` alone is for what is no panel: a menu, a dialog, a card or a field. A file that has a white page of its own, such as a sheet or a web page, keeps it, and so does a terminal with other colors than the window.
