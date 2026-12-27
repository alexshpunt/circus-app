# Width of the text

Three dots right after the name of the chat open a menu with **Wide Text**, **Medium Text** and **Narrow Text**. Wide is 80% of the room, at least 660px.

- Medium is at most 740px and narrow at most 560px, about 110 and 80 characters in a line. Both are never wider than the wide text, so in a small pane they can look the same.
- The message field keeps the edges of the text.
- One choice applies to all chats and windows and stays after a restart, because it is a habit of the reader and not a property of a chat.
- The text that the user reads stays in its place during the change, and the end of a chat stays in view.
- With several tabs the dots stand after the last one. A new chat has no text yet, so it has no dots.

The [menu and the stored choice](../src/workspace/text-width.js) belong to the window. The [page of a chat](../src/text-width.js) changes its width, and the widths are in [chat.css](../src/chat.css).
