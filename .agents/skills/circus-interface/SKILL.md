---
name: circus-interface
description: Use when you add, change or fix anything that the user sees in Circus, such as a panel, a card, a list, a menu, a button or an icon.
---

# The interface of Circus

The principles are in [the design](../../../docs/design.md), and the shared elements in [Reuse elements](../../../AGENTS.md#reuse-elements). These rules are for the mistakes that agents make again and again.

## Mockups

Build a mockup of Circus from its real interface: the real screens, rows, buttons and icons. Only the data is invented. The user cannot judge a page that was drawn separately, because it does not show what he gets.

- Write the new part as modules of the product on a branch, with a stand-in for its data. Build [the prototype](../../../docs/prototype.md) from that branch: this page is the mockup. The code goes into the product after the user accepts it.
- Show it with a link to a local server, such as `http://localhost:41790/`, and with screenshots in the answer. Do not put `prototype.html` itself into an answer: the frame there keeps the windows of the prototype apart, so the sidebar and the start state are missing, and the page is only a strip because it has no height of its own.
- Let the page begin with the whole window, its sidebar and the place that you changed, as `#projects` does. Open the link in a browser before you send it.
- Look at the present screen first. Do not leave out its other parts, and do not show a setting again that has a place already.

## Text styles

Take each text style from [the UI kit](../../../docs/design.md#text-styles), also in a mockup: `font:var(--font-body)`, `--font-title` or `--font-code`. Do not write a size, a line height or a font of your own. Show a secondary text in the muted color, not in a smaller size.

## Icons

The interface set has two drawings per name: color and monochrome lines. Circus shows the color with relief. Minimal shows [the same drawing in plain colors](../../../src/flat-icon.js), which the program makes from it. The lines are for the theme field **Icons**. The sets Nerd Fonts, Unicode and Pixel show a character for each name.

- Give each header, card, group, row, menu item, tab and state an icon of the interface set. Take it from [action-icons.js](../../../src/action-icons.js), in an extension with `kit.icon(name)`. A group in the sidebar takes it from [the library](../../../src/sidebar/icon-library.js) with `look: {icon, color}`.
- Use the text set, `kit.textIcon(name)`, only for tools for text, such as Copy and Quote, for the row below the message field and for the bars of the viewers.
- If the interface set has no icon for your purpose, add both drawings, and look at the flat one in Minimal. Put the line drawing in [minimal-icons.js](../../../src/minimal-icons.js), and its characters in [the table](../../../tools/glyphs/names.txt), then run `tools/glyphs/make.py`. An SVG of a module goes through `withGlyph(svg,name)` of [glyphs.js](../../../src/themes/glyphs.js). Look first in the library: a drawing from there, such as **Checkmark circle**, can go into `action-icons.js`. If not, take the color version from Fluent System Icons. Give it its visible part in `ink`, and add its name to [the UI kit](../../../kit/sections/foundations.js).
- The mark of an agent comes from [the pack](../../../src/agents/marks/README.md) through `harnessIcon(id)`. To change or add one, edit its SVG file there.
- Use one icon for one meaning everywhere. An answer that is there is `done`, in a header, in an option and in a step.

## Lists of cards

- Do not repeat the icon of a header on its rows: it says nothing new. A row has an icon of its own only when the rows differ in it, such as the agents of the chats.
- Give all groups of one list the same style: the same kind of header, the same rows, the same place for the note and the buttons. Only the icon, the name and the tint differ.
- Keep the note on the right of a row in one line with an ellipsis. The opened row shows all of it. A note that wraps makes a tall empty card.
- Say in an empty group that it is empty, as **Empty project** in the sidebar.

## Content in an answer

Everything that Circus puts into an answer, a question or a block of an extension can be copied and expanded.

- Add a new kind of content to [kinds.js](../../../src/embeds/kinds.js). It draws only the content and says what Copy gives. The header with Expand, Open and Copy comes from [insert.js](../../../src/embeds/insert.js). Do not build a second one.
- Copy gives the source of the content, and not the part on the screen.
- Add a short and a long sample of the kind to `checks/embeds-kinds.cjs`. The check fails without them.

## Settings

Build each page in [the one layout](../../../docs/design-window.md#settings): groups of rows in cards, controls on the right edge, forms inside their row. Do not give a page a layout of its own.

When a setting changes anything that the user sees, its page always shows the result, before and after. The user must not leave the settings, or go from value to value, to compare.

- A few fixed results, also on and off: show all of them next to each other with `createExamples` from [examples.js](../../../src/settings/examples.js), in an extension with `kit.examples`. A press on an example chooses it, so add no menu and no checkbox.
- Many values, such as a font, a size or a theme: show one live sample that follows the choice, as in [the terminals](../../../src/built-in/terminals/settings.js).
- A list of switches: put an example at each switch with `createExample`. A built-in extension that shows something has an `example.js`.
- Take the markup from the code of the product or from [samples.js](../../../src/sidebar/samples.js). Do not draw a picture of it.
- Add the page and the number of its examples to `checkExamples` in `checks/settings.cjs`.

The reasons are in [the design](../../../docs/design-window.md#settings).

## Before you report

Look at the changed place with real content: a long name, a long note, many rows and no rows, in the light and in the dark theme.
