# Width of the text

Three dots right after the name of the chat open a menu with **Wide Text**, **Medium Text** and **Narrow Text**. Chosen by the user: a line has 120, 100 or 80 characters.

- That is 780, 650 and 520px. A character of Russian text in Segoe UI takes 6.5px on average. English letters are narrower, so an English line has about 15% more.
- Where the pane has less room, the text takes all of it, so the widths can look the same there.
- The message field keeps the edges of the text.
- One choice applies to all chats and windows and stays after a restart, because it is a habit of the reader and not a property of a chat.
- The text that the user reads stays in its place during the change, and the end of a chat stays in view.
- With several tabs the dots stand after the last one. A new chat has no text yet, so it has no dots.

The [menu and the stored choice](../src/workspace/text-width.js) belong to the window. The [page of a chat](../src/text-width.js) changes its width, and the widths are in [chat.css](../src/chat.css).
