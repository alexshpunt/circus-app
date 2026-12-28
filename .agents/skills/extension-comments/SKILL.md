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
| A page of `addPage` with content of its own | `addComments().addContent`. `addPage` brings no comments |
| Files or texts of the chat | `addComments().addFiles` |
| A new kind of file | `addFileKind`. Name the exact places with `parts`, `data-scope` and `data-quote` |
| A web page through `webPages` | `addComments().addContent` with `createPageMarks`, and `insideSource` in the script of the page. Follow [site-notes.js](../../../src/built-in/browser/site-notes.js) and [the script inside the page](../../../src/built-in/browser/inside/index.js) |
| A canvas or another content without text and elements | `addComments().addContent`, with `places` in its document. Follow the canvas in [annotations-switch.cjs](../../../checks/annotations-switch.cjs) |
| Only controls, such as a page of Settings | Nothing. Controls take no comments |

If the comments belong to something else than the next message, such as an answer, make a place with `createTarget` and give it as `into`. `createShelf` shows its comments.

The options of each call are in [api.js](../../../src/extensions/api.js), [comments.js](../../../src/extensions/comments.js), [contents/index.js](../../../src/contents/index.js) and [places.js](../../../src/contents/places.js).

## Rules

Leave everything about a comment to the annotator, also when the extension needs only a small part of it.

- Do not listen for selected text, draw highlights, open a window for a comment, add a pen or store comments in the extension. Use the call from the table.
- Do not write the text of a comment for the agent. A content gives the words of its place with `places.words` and `places.facts`.
- Do not import or name the extension Annotations, and do not look at its switch. Without it the calls do nothing. If a press on the content makes a mark, ask `notes.isOn()` first.
- Do not call `addAnnotator`. Only one extension can have it.
- If no call fits the content, extend the shared interface in `src/extensions` and `src/contents`. Do not build a way around it in the extension.

These facts are easy to miss:

- `addComments()` turns off the automatic comments of **all** tabs and views of the extension, not only of the one that uses it. After this call, give each of its other tabs and views a content of its own with `addContent`.
- The automatic comments know one document for each tab, with the name of the tab. The agent gets this name, the scope and the quote, and nothing else. Set `data-scope` on the element around the words, or put a heading `h1` or `h2` above them. Without them the agent reads only "Start".
- If one tab shows several things in turn, such as one of many terminals, the automatic comments mix them up: a comment goes to the same words of another thing. Use `addContent` with a document of its own for each thing, as the Browser does for each address.

## Check it

Add these steps to the check of the extension in `checks/`. [extension-comments.cjs](../../../checks/extension-comments.cjs) has examples for a block, a view and a tab.

1. Comment on the words of each thing that the extension shows. If it has a page or a canvas, also mark a place in it.
2. Let the extension draw its content again. The comment stays on its words.
3. If the tab shows several things in turn, go to another one with the same words. The comment is not there, and a press on it in the message opens the right thing.
4. Send the message, and read what the agent gets. A reader who does not see the screen must know which thing the comment is about.
5. Turn Annotations off in Settings. The extension works as before.
