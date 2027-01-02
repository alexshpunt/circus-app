<!-- Describes: src/sidebar/create.js, src/sidebar/project-edit.js, src/sidebar/private.js, src/sidebar/closed-projects.js, src/settings/projects.js, src/instructions -->
# Projects

Put chats together, set a folder, and keep a project private.

A project is a group of chats in the sidebar. **New project** makes one. A project can have other projects inside. Drag a chat or a project to move it.

The right button on a project opens its menu:

- **Rename**, **Change Icon** and **Change Color** change its look.
- **Set Default Folder** chooses the folder in which new chats of this project start.
- **Instructions…** opens what the agents in this project must know. See below.
- **Private** closes the project to the agents outside of it. See below.
- **Hide** takes the project out of sight.
- **Close Project** takes it out of the sidebar. See below.

**Close Project** stops the agents in the project, and its chats go to **Settings → History**. The project stays with its name, folder, instructions, memory and tasks. To open it again, press **Open** in **Settings → Projects**, or make a new project and choose the same folder: the button is **Open Project** then. The chats stay in History, and **Restore** there brings one back.

**Settings → Projects** lists all projects, also the closed ones. The trash there deletes a project for good, with its instructions, memory and tasks. The question says how many there are. The files on the disk stay.

**Instructions** are rules for all agents in the project, such as how to start the tests. They come after the rules in **Settings → Instructions**, and a project inside another one gets the rules of both. The user writes them in the row of the project in **Settings → Projects** and presses **Save**. Each chat gets a change with its next message. **Copy from AGENTS.md** puts the text of this file in the folder into the field. The file stays, so the agents read it too.

A chat on another machine gets the same instructions, if Circus there is up to date. Only a machine with a chat of the project gets them.

An agent on this computer can change the instructions of its project. Then its answer has the row **Changed the instructions** with the difference and **Undo**. Below the field, the list of changes shows who changed the text and when. **Bring back this text** makes a former one the present one again.

A private project: agents outside of it cannot read its chats and its memory with the commands of Circus, and Linear gets no copy of its tasks. What is in Linear already stays there. Everything inside a private project is private too. It is a rule and not a wall: an agent can still open the files on the disk.

A press on the name of a project folds it. A folded project shows the icons of its active chats. **Settings → Projects** changes this.
