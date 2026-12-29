# Menu of a project

- **One window only to create.** New project keeps the window with all choices. For an existing project, each row of the menu does one thing: **Rename**, **Change Icon**, **Change Color**, **Set Default Folder**, **Hide**, **Archive** and **Delete**. The color is the color of the card. A new project has none, and **No color** takes it away again, as in a chat.
- **How it opens.** The right button on the row, the menu key or Shift+F10. F2 renames at once. A click on the icon opens and closes the project, as a click on the name does.
- **The name** turns into a field in its row. Enter or a press elsewhere keeps the new name, Escape and an empty field keep the old one.
- **Delete** removes the project with all its chats, as the [trash of the archive](./design.md#archive) does. It asks first and tells how many chats go. The agents stop first. The folder and the files on the disk stay. If an agent in the project works, the question [cannot be turned off](./design.md#archive).
- **Archive** closes the project with all its chats and keeps it in the [archive](./design.md#archive). It asks first only while an agent in it works. The row is not there when the archive is off.
- **Hide** takes the project with all in it out of sight, and **Show** brings it back from [Hidden](./design.md#hidden). The row is off while an agent in the project is active.
- **More icons** at the end of the row opens about 120 icons in groups with [a search](./design.md#two-sets-of-icons). It is the same color library and the same [choice](../src/icon-picker.js) as for a chat. The chosen one takes the last place of the row. An icon keeps its own colors, so the color of the project does not change it.
- **Custom color** is the rainbow at the end of the row of colors, as **More icons** is at the end of the icons. It opens [the color picker](./design.md#custom-color) in the same card.
- **Icon and color** open in a small card below the row. The project shows both at once, so the card has no preview and no Save. Enter or a press elsewhere keeps the choice, Escape brings the old one back.
- **The default folder** opens [the choice of a folder](./menus.md#choice-of-a-folder) below the row. **Automatic** leaves the choice to Circus. The folder is on the machine of the last launch in the project, because the next chat starts there. Only new chats use it. The tooltip of the project shows its full path, because the name is already in the row. Without a folder it shows the name.

The code is in [project-edit.js](../src/sidebar/project-edit.js). The card is shared with the [menu of a chat](./chat-menu.md), and so is the code that opens the menu.
