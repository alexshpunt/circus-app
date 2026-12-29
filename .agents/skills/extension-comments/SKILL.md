---
name: extension-comments
description: Use when you write or change a Circus extension that shows something to the user, or that handles comments, drawings or selected text.
---

# Comments in an extension

What an extension shows, the user can annotate as everything else in Circus. All comments go through the one annotator, [the built-in extension Annotations](../../../src/built-in/annotations/index.js). The extension only shows its content and says where a place in it is. [Files and comments](../../../docs/extensions.md#files-and-comments) has the reasons.

## Select the call

Use the first row that fits each thing that the extension shows. An extension can need several rows.

| The extension shows | Do this |
| --- | --- |
| A block in an answer, a tab or a view with ordinary text and elements | Nothing. `addBlock`, `addTab`, `addTabs` and `addView` bring the comments |
| A tab with a row of its own, such as names or buttons | Give the row as `bar` to `create()` of `addTabs`. The buttons of the comments stand at its end |
| One of several things in turn in a tab, such as one of many terminals | `tab.shows({id, name})` before you draw a thing, and `open(id)` of `addTab` goes to it. Follow [the terminals](../../../src/built-in/terminals/tab.js) |
| A page of `addPage` with content of its own | `addComments().addContent`. `addPage` brings no comments |
| Files or texts of the chat | `addComments().addFiles` |
| A new kind of file | `addFileKind`. Name the exact places with `parts`, `data-scope` and `data-quote` |
| A web page through `webPages` | The option `comments:{tab}` of `webPages.connect`. A script of the extension in the page goes into the option `inside`. For pages of any address, follow [the Browser](../../../src/built-in/browser/site.js) |
| A canvas or another content without text and elements | `addComments().addContent`, with `places` in its document. Follow the canvas in [annotations-switch.cjs](../../../checks/annotations-switch.cjs) |
| Only controls, such as a page of Settings | Nothing. Controls take no comments |

If the comments belong to something else than the next message, such as an answer, make a place with `createTarget` and give it as `into`. If the user must still be able to comment without it, give it as `beside`: the comment goes with the message, and its window has a button for the other place. `createShelf` shows the comments of the place. For a part of the chat, such as the message above a question, use `addRoute`: it says for an element of the chat which place the window offers.

The options of each call are in [api.js](../../../src/extensions/api.js), [comments.js](../../../src/extensions/comments.js), [contents/index.js](../../../src/contents/index.js) and [places.js](../../../src/contents/places.js).

## Rules

Leave everything about a comment to the annotator, also when the extension needs only a small part of it.

- Do not listen for selected text, draw highlights, open a window for a comment, add a pen or store comments in the extension. Use the call from the table.
- Do not write the text of a comment for the agent. A content gives the words of its place with `places.words` and `places.facts`.
- Do not import or name the extension Annotations, and do not look at its switch. Without it the calls do nothing. If a press on the content makes a mark, ask `notes.isOn()` first.
- Do not call `addAnnotator`. Only one extension can have it.
- If no call fits the content, extend the shared interface in `src/extensions` and `src/contents`. Do not build a way around it in the extension.

These facts are easy to miss:

- A part of a tab with comments of its own, from `addContent` or `addFiles`, keeps them. The rest of the tab keeps the automatic ones. If the own content fills the whole box, call `addContent` before the tab opens for the first time, or the tab gets both.
- The agent gets the name of the tab and of the thing from `shows`, the scope and the quote, and nothing else. For a part of the content, set `data-scope` on the element around the words, or put a heading `h1` or `h2` above them. Without all of these the agent reads only "Start".
- The `id` in `shows` must stay the same after a restart, because a comment can wait in the draft. Two things can have the same name, but not the same `id`.
- An option, a card name or another text inside a button takes no comment.
- During a voice conversation each mark goes to the agent at once, without a window. The extension does nothing for this. If it wants to know of the conversation, it uses the event `conversation` and `message.isTalking()`.

## Check it

Add these steps to the check of the extension in `checks/`. [extension-comments.cjs](../../../checks/extension-comments.cjs) has examples for a block, a view and a tab, [comment-places.cjs](../../../checks/comment-places.cjs) for several things in one tab, and [extension-pages.cjs](../../../checks/extension-pages.cjs) for a web page.

1. Comment on the words of each thing that the extension shows. If it has a page or a canvas, also mark a place in it.
2. Let the extension draw its content again. The comment stays on its words.
3. If the tab shows several things in turn, go to another one with the same words. The comment is not there, and a press on it in the message opens the right thing.
4. Send the message, and read what the agent gets. A reader who does not see the screen must know which thing the comment is about.
5. Turn Annotations off in Settings. The extension works as before.
