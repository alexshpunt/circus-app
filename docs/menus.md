# Menus

The menu of the right button and the menu under a button are one element, [row-menu.js](../src/row-menu.js).

| Part | Rule |
| --- | --- |
| Head | Only in a menu of the right button on a row or on the tab of a chat. The menu covers it, so the head names the object: its icon, its name and its color as a quiet band. A state stands at the right, in the words of the sidebar. |
| Row | Flat at rest, a raised plate under the pointer or with the focus, sunken while it is held down. These are the reliefs of all other buttons. |
| Icon | From the [color set](../src/action-icons.js). Every row of a menu has one, or none has. The menu of a tab of the side panel has none. The menu of [the tab of a chat](./design.md#tabs) is that of its row, so its tab rows have icons too. |
| Value | An icon shows what is set now where it can: **Change Icon** has the icon of the project. **Change Color** always has a palette, because the head already shows the color, and the crossed circle for no color read as a command that is forbidden. A value in words stands at the right, such as the default folder. A value that the menu must ask for, such as the address of an agent, comes into the open menu. The menu does not wait for it. |
| Chosen | Where one row of the menu is always set, such as the folder of a new chat, that row stays sunken and bold. The menu opens with the focus on it. |
| Key | Plain muted text at the right. It cannot be pressed, so it has no plate. |
| Delete | Red and the last, below a line. |
| Not possible now | The row stays in its place and is pale, so the others do not move. |

The text has the size of the sidebar: 13.2px for the head and the rows, 12px for keys, values and states. At 14px the menu looked larger than the interface around it.

A menu higher than the window scrolls.

The menu fades in for 90 ms. With reduced motion it shows at once.

A new menu of the right button takes [context-menu.js](../src/context-menu.js) and gives it rows. The place is always [at the pointer](./design.md#menus-at-the-pointer). The first item can be the head, see the types in row-menu.js. The section **Menus** of the UI kit shows all parts and states.

The menu of a picture has its own code, because its row changes to “Copied”, and takes the same styles.

The lists with a search and the compact menus of the caption and the panels have a look of their own. They stand in the same section of the kit.

A closed menu is empty. The gradients of the color icons have fixed names, and an icon elsewhere would take its color from the hidden menu and disappear.

## Text in a chat

A right-click inside a selection keeps it and replaces the comment tools with the [text menu](../src/chat-text-menu.js). Outside the selection it selects the word under the pointer. In empty space **Copy** is off, so the user cannot copy a word from the nearest line by mistake. **Select all** stays inside the loaded conversation. Links, files and pictures keep their own menus.

## Choice of a folder

A new chat, the default folder of a project and the window for a new project use the same menu, [folders/index.js](../src/folders/index.js).

- **The last folders come first.** The menu has the last eight folders that the user chose or started a chat in, for each machine apart. Until there are eight, the folders of the chats in the sidebar fill the list. Folders of helpers do not count, because the user did not choose them.
- **Automatic shows its folder.** The word alone does not tell where a chat will start. So the whole path stands next to it, in the menu and on the button of the window for a new project. It is the folder of the nearest project around it, and without one the home of the machine. In a project where a chat already ran, it is the folder of the last launch.
- **Choose Folder…** is the last row. For this computer it opens the [folder dialog of Windows](../windows/FolderDialog.cs), because the user knows it and it has the drives, the favorites and the search. It shows the folders of Windows and of WSL. The agents run in WSL, so `C:\dev` becomes `/mnt/c/dev`. The app refuses a folder that WSL cannot open, such as a network folder, and shows the dialog again.
- **A project without a folder takes over the folder of the nearest project around it**, because a nested project is mostly there or next to it. The dialog starts there too. If that project has none, Circus looks further up. It skips a project on another machine. Without any folder it is the home. The menu still shows **Automatic** as chosen, because the project follows: when the outer project gets another folder, new chats in the inner one start there too. A folder that the user chose for a chat in the inner project stays.
- **Another machine has a dialog of Circus**, because the dialog of Windows cannot see its folders. The prototype shows this dialog for all machines.
- **In the dialog of Circus, the path and the list are one.** A press on a folder opens it and puts it into the path. A typed name filters the list. The dialog refuses a path that is not a folder on the machine, and it keeps what the user typed.
- In the dialog of Circus, folders with a dot at the start show only after the user types the dot.
