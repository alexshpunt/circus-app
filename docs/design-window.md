# Design of the window

What is around the chats: the workspace, the search, the settings, the archive, and the comments on every view. [Design](./design.md) has the principles that count for every part.

## The workspace

- A window shows several chats as tabs and next to each other. A click on a chat in the sidebar opens its space, or the group that it belongs to.
- **A new chat with something in it keeps its row**, as New chat, while the user is in another chat: with a text, a file, a comment on a file or a page, or a running terminal. Before, its row went away, and the next **New chat** brought the old text back, so the text seemed lost first and then stood where the user wanted an empty chat. Only an empty new chat goes when the user leaves it, and **New chat** always opens an empty one. × on the row deletes it and always asks, because nothing brings a draft back.
- **A tab without an agent is a row of the tree**, because the user looks at the tasks or a web page of a project without a chat. The buttons that create stand in the order New tab, New project, New chat, because chats and projects are made most, and the user kept pressing New tab by habit where it stood last. Its page is only the side panel: alone in the window it has no name above its tabs, and next to other chats the name stays, to switch and to close. The panel is without the views that belong to an agent: History, Changes, Resources and Routines. It takes the name of its first view, unless the user named it. A tab in which the user opened no view goes when the user leaves it, as an empty new chat, so that it makes no rows of its own. Closing a tab keeps nothing in the archive, and it asks only when terminals of the user run in it.
- **A closed tab stops no agent.** × on a tab closes the view. Only the sidebar closes a chat: its menu, the menu of its project, or × on a chat [that rests](#archive).
- The tabs of the chats and of the side panel take the mouse and the keys of a browser. They share [one module](../src/tabs/index.js), and a new row of tabs must use it. The [look](./design.md#tabs) is shared by all tabs.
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

## On a phone

A phone gets a composition of its own, in [src/phone](../src/phone/index.js). The user decided on 2027-01-02 that Circus must feel like an ordinary app there, without parts of the desktop. Messages, files and agents stay the same code. [The drawing](./architecture/map/phone.drawio) has all parts of it.

- **One panel is on the screen.** The chats, one chat, its work and one view of the work follow each other from the left to the right. No panel covers only a part of another one.
- **Only a touch phone gets it,** upright and on the side. Tablets and a narrow window of a computer keep the window with its sidebar.
- **Back is always at the top left.** A swipe does the same, and the panel follows the finger. The back of the phone goes one panel back too: each panel has an entry in the history of the page. Without it, the button of Android would close Circus.
- **A swipe over a wide table or code moves that content first.** At its end, the swipe moves the panel. The columns of a table stay as wide as their longest word.
- **The sidebar and the side panel stay the ones who know what is open.** The phone only follows them, so a command of an agent or a link opens the same things on both. The list of the work is the page of a new tab, because a phone has no row of tabs.
- **Everything is 1.14 times as large,** with the zoom of the window, so the text has 15px. A second set of sizes would get lost at each new element. Messages and fields have 16px: people read them, and an iPhone zooms into a field with less. The user found 1.22 for all too large, above all the buttons.
- **A button looks smaller than its target.** The plates in the message field have 36px and the buttons below it 32px, as in other apps of a phone. A finger still hits 44px, because the target goes over the edge of the plate.
- **A new chat has its field at the lower edge,** in reach of the thumb, as each chat. The greeting stands in the middle of the rest.
- **Each menu and each short window comes from below,** over the whole width, with its rows in reach of the thumb. A press above it, a pull down or the back of the phone closes it. The places that open a menu stay the same: they tell [the sheet](../src/phone/sheet.js), and it does nothing on a computer. A filter in a menu gets the focus only from a press, because it brings the keyboard.
- **Below a message only Copy and the three dots stay.** The other buttons are the first rows of that menu. In the same way, the buttons of the extensions are rows of the menu of the plus.
- **The buttons for selected words stand at the lower edge,** because the phone shows its own menu next to the words. They follow the handles of the selection and leave with it. The comment itself is a sheet on the keyboard. A pull down, a press above it and the back of the phone keep what the user wrote, and × throws it away. The message field has no buttons for its format there.
- **The work has what is open at its top,** such as a file, a web page or a terminal, with a cross to close it, because a phone has no row of tabs. A view that always has a row stays only there.
- **The tree of the files is a sheet** over the changes. The two columns of a change, the steps between the files and the button for another app are not there: they need a wide window or the computer.
- **The settings are two panels:** the list of their pages, with its search, and one page. A page of an extension is the same. The shortcuts are not there, because a phone has no keys.
- **A picture has the whole screen.** Two fingers or two taps enlarge it, one finger moves it. In its full size a swipe opens the next picture, and a pull down closes it. In a picture with comments a tap makes a comment, and a finger draws only with a chosen tool: else each try to move the picture would leave a line.
- **On its side a phone is low and wide.** It still shows one panel, and the plates above the message field share one row.
- **In the graph of the tasks a finger moves the view,** also when it is on a card, and two fingers change the zoom. Only a mouse moves a card.
- **Enter makes a new line,** because the keyboard of a phone has no Shift+Enter. The button sends.
- **Two buttons below the field have all choices.** One shows the agent, its model and its level, and opens one sheet with all three. The other one is only in a new chat and has the folder, the computer and **Open Session**. The user chose this on 2027-01-02 in place of six plates in two rows: no other app for agents has the three as separate buttons. The sheet stays open after a choice, because a change of the agent is often followed by one of the model. The agents stand above the list and not left of it, so that the names of the models have the whole width. For the same reason the providers are headings in one list.
- **The folder and the branch of a chat are above its work,** because a row below the field has no room for them.
- **With the keyboard, the buttons below the field go away in a chat,** as the plates above the field do, so that the last message stays in sight. Pulling the messages down puts the keyboard away.
- **The list of the chats shows one button per project,** the one for a new chat. All else is in the menu of the row, also the archive of a chat, so that a finger does not do it by mistake. The icons of the helpers below a chat only show their state. Settings and Feedback share one line, and on the side the whole list scrolls.
- **A finger that stays is the right button,** except on text, where the phone selects.
- **The page stands still.** Only what is in it scrolls, and it ends at the keyboard.
- **Circus opens where the user was,** because a phone often drops a page that it does not show. So the list opens only when it was open.

`node src/preview.mjs` shows it on a computer at `/phone`, in the sizes of real phones. It has no Safari: try zoom, the keyboard and the gestures of the system on a real phone.

## Search

[Search](./search.md) has the rules of all searches: over all chats in the sidebar, in the open chat, and in the side panel.

The buttons inside a search field are flat, because the field is a recess and a raised plate in it would be a second layer. Their plate comes with the pointer. They keep 4px to each edge of the field, as the buttons of a card do.

## Settings

**Settings** and **Feedback** stay at the bottom of the sidebar, below [Hidden](#hidden) and outside the scroll of the list. Feedback is always below Settings, so both stay in reach even with a long list. Ctrl+, opens the settings too. The name **Circus** at the top has no menu: it held only the settings and the commands, and those have Ctrl+Shift+P. While a page such as the settings is open, the sidebar shows the rows of that page, and **Back** at the top leads out at the first level.

**Instructions** starts empty. The user saves one text for all agents and helpers in Circus, so tools outside Circus do not get it. An explicit **Save** keeps an unfinished edit out of the next chat.

**A project has instructions of its own**, in its row in **Settings → Projects**. **Instructions…** in its menu leads there. They come after those for all projects, and a project inside gets the ones of each project around it too. Both pages have the same [field](../src/instructions/field.js), because it is the same work.

- **Agents change these texts too, so nothing is lost.** Each version stays, with who made it and when. The user opens the difference and brings a former text back. An edit that is not saved stays in the field when the text changes meanwhile. The page then says so, and **Save** replaces the new text only because the user saw this.
- **The chat of the agent shows each change at once**, as a row with the difference, **Undo** and **Show in Settings**. It is [the row of a stored record](../src/memory/change-row.js). Circus does not ask before the change: a question for each rule stops the work, and a press takes the change back.
- **Copy from AGENTS.md puts the text of the file below the present one** and does not save it. Circus never changes the file, because other programs read it. So the page tells that the agents now get both.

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
- **What nobody sees has no example:** passwords, the keys for GIFs and for the web search, the profiles of Workflow and the updates. A voice and the sound of a notification have **Listen**.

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

The user can comment on everything that the side panel or [an answer](./design-chat.md#files-and-pages-in-an-answer) shows, with the same comment window, the same list and the same drawing tools. The buttons for it stand at the right end of the bar that the view has. Only the Browser has a second bar for them. A tab with a row of names has them in this row, and **Select element** is only an icon there. A terminal has its bar below it, because the first line of a screen belongs to its program: the facts are on the left, and the buttons of the comments stand before **Stop**. The drawing tools then open above this bar. A comment belongs to the place that fits its content: words, a line, a cell, an element of a page, a moment of a film or a point on a 3D model.

A comment goes to the agent with the next message. Enter in its window saves it for that. Ctrl+Enter sends only this comment at once, and the draft and the other comments stay. Where the window has **Ask agent**, Ctrl+Enter asks. The buttons say **Add annotation** and **Send now** over the chat and in each view, because **Save** next to **Send** did not say that the comment joins a list. Only for the answer to a question it is **Add to answer**. A comment names the file and the exact place. A drawing goes as a picture with numbers on it, and the text uses the same numbers.

**One word needs one click.** In chat text, Shift+Click opens a comment with the caret in the field. Ctrl+Click starts its microphone, or opens the field if recording is unavailable. Use the word under the pointer, as in the menu of the right button. With the same keys, a drag starts the same action on the full selection when the user releases the mouse button. A drag without a key, a link and Shift+Click to extend a selection keep their usual behavior. Do not use Alt+Shift: Windows can change the keyboard layout before the click.

**A comment can be a recording.** The microphone stands next to **Comment**, in the menu over a selection and in the window. It is there when the message field has one, except in a conversation, where the user talks already and [the finger](./design-voice.md#a-conversation-without-buttons) has its place.

- A recording is a file of the comment, so it takes the same keys and buttons: **Send now** sends it at once, **Add annotation** keeps it for the next message, and the user can write next to it. The window then has no empty field: a press on **Comment** opens it. A second press of the microphone only ends the recording. Escape discards it.
- The agent gets it as a voice message, right after the words or the place that it is about. An agent that does not hear gets the text there. If nobody can make the text, nothing goes, and the window has the reason with **Try again**.
- A press elsewhere does not close the window during a recording, so the user can scroll and look while speaking. When the chat leaves the screen, the recording ends and stays in its comment.
- Several recordings in one message have their own text each, below its player, because each one is about another place.

What was sent stays in its place, pale and read-only. Only [a drawing on a live view](#drawings-on-a-live-view) leaves it. The user can take it off the view at any time: each row of the list has a cross, and the window of the comment has **Remove**. The agent keeps what it got. The cross also reaches a drawing without a comment, which opens no window, and one whose place is out of view.

### Drawings on a live view

A drawing on a picture, a film, a sound or a 3D model belongs to the file and stays there. All other views are live, such as a page, a document, a table or a terminal. There a drawing in the draft hides while the content under it is another one, and leaves the view when it is sent. Other drawings on the same screen that are still in the draft stay.

The reason is that Circus cannot always see a change, for example inside a diagram, a canvas or a frame of another site. A sent drawing would lie over other content for good. The list opens it on the picture that the agent got.
