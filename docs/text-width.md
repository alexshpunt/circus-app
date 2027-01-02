# Width of the text

Three dots at the right end of the header of a chat, next to the button of the side panel, open the card **Settings of this chat**. **Text width** there has **Wide**, **Medium** and **Narrow**. Chosen by the user: a line has 160, 120 or 80 characters.

- That is 1040, 780 and 520px. A character of Russian text in Segoe UI takes 6.5px on average. English letters are narrower, so an English line has about 15% more.
- Where the pane has less room, the text takes all of it, so the widths can look the same there.
- The message field keeps the edges of the text.
- There are two choices: one for a chat alone, **Wide** at first, and one for a chat with its side panel open, **Narrow** at first. A press changes the one for the current state, and the card says which one that is. The user reads wide text, but wants the room for the panel while it is open.
- Both choices apply to all chats and windows and stay after a restart, because they are a habit of the reader and not a property of a chat.
- The text that the user reads stays in its place during the change, and the end of a chat stays in view.
- The three widths stand next to each other, because the user tries them one after the other and sees the text change. The card stays open for that.
- The card ends at the right edge of its button, so it stays over the chat. A web page in the side panel would cover it.
- A new chat has no text yet, so it has no dots. They are also hidden while the side panel covers the text.

## Width of the side panel

**The side panel takes all the room that the text of the chat leaves.** In a window of 1920px with a list of chats of 400px it has 403px beside wide text, 663px beside medium and 923px beside narrow text. Before, it had 40% of the space, so empty space stayed beside narrow text and the user dragged the edge in each chat.

- The panel has at least 320px and leaves at least 361px for the chat. Where both do not fit, the text gets narrower.
- **The panel is never narrower than its header needs** for all its buttons and one whole tab with its cross. This comes before every other width: the one of a small view, the one that the user dragged and the 361px of the chat. Before, the tab went under the next button, and the user could not reach its cross. The button of an update lies over the same header, so a narrow panel gets wider while an update waits. With several tabs the row scrolls, and the chosen tab stays outside of the fades at its ends. Panes next to each other share the header and have [their own least width](../src/panels/tiles.js).
- **The last choice of the user counts.** A width that the user dragged stays for this chat, also after a restart and in another window size. A press on a size in the card replaces it, also a press on the size that the text already has: the panel is automatic again. A double click on the edge does the same. Other chats keep the width that the user dragged there.
- A choice for the chat without its panel does not change the panel.
- The widths from the time before this rule are not used any more. The user dragged them because there was no automatic width.
- There are no presets for the width of the panel. The three widths of the text take their place.

### Small views

**Usage takes only the 400px that it needs, or a little more next to the button of an update, and the text stays as it is in a chat alone.** With all the room it was a wide sheet with a few short lines, and the text of the chat got narrow for nothing.

- **The view that opens the panel decides, and only at that moment.** After that nothing jumps: another tab, also one with more to show, keeps the width. When the user closes the panel, the next view decides again.
- A double click on the edge gives the view in use its own width at once, for example to Files in a panel that Usage opened.
- A width that the user dragged for a small view stays for the small views of this chat. The other views keep theirs.
- The card under the three dots says **side panel small** then, and changes the width of the text for a chat alone.
- The small views with their widths are in `SMALL` in [panels.js](../src/panels/panels.js). All other views, such as Files, Changes, a web page or a terminal, gain from each pixel.

## Where it is

The [section of the card](../src/text-width.js) belongs to the page of a chat, which changes its width. The [card](../src/chat-options.js) also has [the voice of this chat](./extensions.md#the-voice-of-one-chat). The window [keeps the choices](../src/workspace/text-width.js) for all chats. The widths of the text are in [chat.css](../src/chat.css), and [panels.js](../src/panels/panels.js) sets the width of the panel. [header-room.js](../src/panels/header-room.js) measures what its header needs.
