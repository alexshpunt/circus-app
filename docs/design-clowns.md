# Design of the clowns

The agents that stay, with their routines. [Design](./design.md) has the principles that count for every part.

## Clowns

A clown is an agent that stays. It has a name, a folder of its own and one chat, and it takes any work.

- **The clowns stand in a panel like a project,** with the same frame, indent and fold. When it is folded, it shows the clowns that work or need the user, as a folded project shows its chats. It has no menu, and nothing can move into it.
- **The button New clown is always there,** also while Circus Core restarts. Only a Circus Core from before the clowns has none.
- **A chat can become a clown.** Its menu has **Make Clown**, which asks for a name and a look. The same chat goes on as the clown, with its history, its agent and its folder: the user decided on 2027-01-01 that no copy is made. The chat leaves its project, and the clown is bound to it. A clown from a private project stays closed to other agents. The entry rests while the agent works, and a helper or a chat of another computer has none.
- **A clown can go on with another agent in the same chat,** as [each chat](./design-chat.md#another-agent-in-a-chat) can. It keeps its name, its folder, its notes and its routines, and its face gets the mark of the new agent.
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
