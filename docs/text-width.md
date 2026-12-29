# Width of the text

Three dots at the right end of the header of a chat, next to the button of the side panel, open the card **Settings of this chat**. **Text width** there has **Wide**, **Medium** and **Narrow**. Chosen by the user: a line has 160, 120 or 80 characters.

- That is 1040, 780 and 520px. A character of Russian text in Segoe UI takes 6.5px on average. English letters are narrower, so an English line has about 15% more.
- Where the pane has less room, the text takes all of it, so the widths can look the same there.
- The message field keeps the edges of the text.
- One choice applies to all chats and windows and stays after a restart, because it is a habit of the reader and not a property of a chat.
- The text that the user reads stays in its place during the change, and the end of a chat stays in view.
- The three widths stand next to each other, because the user tries them one after the other and sees the text change. The card stays open for that.
- The card ends at the right edge of its button, so it stays over the chat. A web page in the side panel would cover it.
- A new chat has no text yet, so it has no dots. They are also hidden while the side panel covers the text.

The [section of the card](../src/text-width.js) belongs to the page of a chat, which changes its width. The [card](../src/chat-options.js) also has [the voice of this chat](./extensions.md#the-voice-of-one-chat). The window [keeps the choice](../src/workspace/text-width.js) for all chats. The widths are in [chat.css](../src/chat.css).
