# Design

This page has the principles of the interface and the reasons for them. The [UI kit](./development.md#ui-kit) shows most of them on live elements. The pages about [chat menus](./chat-menu.md), [project menus](./project-menu.md), [menus in general](./menus.md), [helpers](./helpers.md) and [extensions](./extensions.md) have the details of these parts.

Read this page for each change of the interface, and then the page of the part that you change:

- [Design of a chat](./design-chat.md): messages that wait, where a chat comes from, settings of one chat, exports, a text from an extension, attachments of a draft, suggestions of the agent, lines of extensions, states of an agent, what fills the context, limits of an agent, the chat and History, files and pages in an answer, another agent in a chat
- [Design of the work of the agents](./design-work.md): the plan of the agent, the tasks of the agents, the memory of the agents, mCP servers for the scripts
- [Design of the voice](./design-voice.md): a conversation without buttons, an answer read aloud
- [Design of the window](./design-window.md): the workspace, search, settings, installation of agents, archive, deleted chats, hidden, comments on everything, drawings on a live view
- [Design of the clowns](./design-clowns.md): clowns, routines

## The product

- **A window for agents.** Circus is to a coding agent what a terminal is to a command line program. One chat runs one process of one agent with one session.
- **The agent works as it is.** Models, tools, commands, extensions and session files belong to the agent. Circus shows them and sends the input back. It adds no logic of its own to the agent.
- **No orchestration.** An agent can start [helpers](./helpers.md) through Circus Core. Each helper is one more chat, and the window only shows whose it is.
- **The first message starts the agent.** A new chat has a message field and the choice of a machine, a folder, an agent, a model and a level. There is no separate step to connect. The agent gets the model and the level that the chat shows, also when nobody chose them, because they decide the price and the quality of the work. If the agent keeps others, the chat shows those.
- **One interface for all agents.** The window offers only what the agent can do. For example, it shows the choice of a reasoning level only for a model that has levels.
- **The interface belongs to the user.** [Extensions](./extensions.md) can change everything in the window.
- **Facts, no guesses.** Circus shows what the agent reports. It does not say that an agent hangs, because a long build looks the same. It says how long nothing came.

## Immediate feedback

The interface answers each action on the next paint, also when the work itself is slow.

- Show the pending state at the place where the result will be.
- Do slow work in the background and keep the other controls available.
- Do not show an old state as the current one, or waiting work as done.
- Keep the input after a failure and after a cancellation.
- Ignore a result that comes after a newer request.

A message shows in the chat at once. If the agent does not start, the message stays there with **Try again**, or it goes back to the message field. A message that waits for a login, or for **Retry** after a failed start, keeps its chat in the list also after a new start of Circus. The chat opens by itself then: a message that waits for a login goes out one time as soon as the login is there, as its card says, and a failed start waits for the user. From the archive nothing goes out: the chat shows its message with **Retry**. A message that still waits for its agent survives a reload of the window: the next page sends it. If nobody can tell whether the agent has it already, such as after a restart of the agent host, it goes back to the message field and is not sent twice.

## Minimal intervention

The interface moves only as much as the action needs.

- What the user pressed stays in view and keeps the focus.
- A block that opens scrolls into view by the smallest distance. [reveal.js](../src/reveal.js) does this for all blocks.
- An update during the work keeps the scroll position, the selection, the draft and the blocks that the user opened.
- The chat follows new text until the user scrolls up. **Jump to latest** follows it again.
- **A comment sent while reading earlier messages keeps the place.** The new turns, from that comment on, have their own scroll and the message field on the right. The reader can drag the divider. The side panel keeps its view and width. **Jump to latest** or a scroll to the end on the left brings the columns together at the end. The cross brings them together at the reading place.
- When there is room for only one column, **Jump to latest** shows the new replies and **Back to reading** returns. The cross keeps the end. A resize keeps both places, and the last column in use stays in view. An answer that ends does not close either view.
- This starts only for a comment in the chat, not a plain message or a comment in a side panel. **After a chat annotation** under the three dots can set all chats to jump instead.
- **An answer moves the chat only when it was the last one.** While other questions of the chat are open, it stays, also when the agent begins to write. The user goes from question to question, and each jump to the end took them away from the next one. After the last answer the chat goes to its end, as after a message. A question does not count here when the user wrote something else after it, or one old question would hold the chat for ever.
- A list does not grow or fold while the user reads it.

## Overlays

A menu, a popup or a dialog has a shadow and lies above all other content, also above headers that stay at the top. This is true while the user scrolls and resizes the window. Check both what is painted on top and what gets the pointer.

**Dim the area that a modal dialog blocks.** A shadow alone can make a dialog look like a window that the user can move aside. For example, **Feedback** dims the whole window. A dialog that blocks only one chat dims only that chat. Leave the background of a nonmodal menu or tooltip unchanged.

All modal dialogs use the same `--modal-backdrop` from [the kit](../src/kit.css) through [dialog-styles.js](../src/dialog-styles.js). Check the result in both light and dark modes. The build check refuses a separate backdrop.

**A press outside closes it and is a cancel**, as Escape is. The user need not aim at a button to leave. Nothing of a dialog is used then, also not a typed name.

- The press must begin and end outside. So a selection of text that ends beside the dialog does not close it.
- Only the top one closes: the first press closes an open menu in a dialog, and the next one the dialog.
- [modal.js](../src/modal.js) does this for each dialog, and `node src/build.mjs --check` refuses a dialog that opens without it.
- A card that shows each choice at once, such as the color of a project, keeps the choice, see [the menu of a project](./project-menu.md). [A recording](./design-window.md#comments-on-everything) goes on.

In a row of buttons, the three dots stand after all others, also after those of extensions. A button that acts comes first, and the last one holds what has no button of its own.

A menu under a button opens below it. If there is no room, it opens above. It keeps its direction while the user filters the list.

A card for one thing has no heading and no label with the name of this thing. The user has just pressed **Change Icon**, so the word Icon above the icons says nothing new. The name stays for a screen reader. Labels are for a place with several choices, such as **New project** with its name, icon and color.

### Tips

A tip teaches a shorter way at the moment when the user took the long one. A list of all keys does not do this: nobody reads it at the moment when it helps.

- **A tip stands where the action was:** in the window of the comment, or at the button that the user pressed. Without such a place it stands above the message field. A card in a corner is far from the eyes and covers other work.
- **It looks like nothing else.** A plate with a violet tint, the lamp, the word **Tip** and keys drawn as caps. A plain row of text in a window looked like a part of this window. Amber and red stay for what waits or failed, because a tip needs no answer.
- **It answers why.** The title is what the user gets, the next line is what to do, and the last one says what happens then and which steps the user saves. “Faster: hold Shift and click a word” does not say what gets faster.
- **The third long way brings it,** because one press can be an accident. The pen on a page is different: the tip comes when the first page opens, because nobody finds it by a detour.
- **At most one tip a day, and each one at most three times.** The assistants of old office programs came again and again, and the users learned to hate them. Who used the short way in the last 14 days does not get its tip.
- **It takes no focus and blocks nothing.** A tip at a button leaves after 20 seconds or at a press elsewhere. It waits while a menu is open.
- **The user can turn off one tip in the tip itself,** with **Undo**, and all of them in Settings → Tips.
- **The counts stay on this computer.** Circus sends them nowhere.

In code: [catalogue.js](../src/tips/catalogue.js) has the texts, and [watch.js](../src/tips/watch.js) the long ways.

## Choices

One of several values is chosen in a menu and not in a row of buttons. Buttons that stand next to each other look like actions, grow into a wall with each new value and do not say which question they answer.

- The one exception is the [width of the text](./text-width.md): three short values under their heading, which the user tries one after the other.
- A button shows the current value and opens the menu below it. A long list has a filter.
- A choice from many in groups, such as a model or a voice, has [one form](../src/choice-menu.js): the groups on the left, their rows on the right, and the facts about the marked row below.
- The button is as wide as its longest value, and a number field as its longest number. A wide empty control promises a long text. The width does not change with the choice. A very long name ends with an ellipsis. Only a control under a picture of its value, such as the sample of a theme, takes the width of the picture.
- A row of a font is drawn in that font, and a row of a theme shows its colors.
- A number has a [number field](../src/number-field.js): the user types it or steps through it. Fixed sizes to press are not enough.
- Yes or no is a checkbox. A choice that a checkbox makes for the user stays in its place, dim, with the value in use.

## Menus at the pointer

A menu of the right button opens at the pointer. It does not open at the row or the block, because that place can be far from the hand. The menu key has no pointer, so then the menu opens below the element. [at-pointer.js](../src/at-pointer.js) places all such menus.

## Relief

In Circus, the relief of an element shows what it does. Minimal uses a light fill for a surface and a line between rows instead. Only the message field and what floats, such as a menu, have an edge and a shadow. It keeps the same focus rings, hover and selection states. Terminal has the flat structure of Minimal and draws [only what characters can draw](#terminal).

In Minimal, small actions without a plate give the extra space to the adjacent text. Keep the 16 px icon and the focus ring. With a mouse, use a 24 px target and a 4 px gap in the composer. The shared icon button includes the gap in its 28 px target. Use 44 px targets for touch. Send keeps its fill and size.

| Element | Look |
| --- | --- |
| Text and the buttons next to it | Flat thin lines in 25% of the text color, in the full color under the pointer |
| Everything in the interface that can be pressed | Raised. Pushed in while it is held down or on |
| A card, such as a project or a chat | Raised, also when it is open |
| Content that opens in place, and fields | Sunken |
| The chosen tab of a row | A sheet of paper that goes over into its view. The other tabs are flat |
| A message of the user | A flat sheet with one sharp corner. No other element has this shape |
| Code, output and summaries in the chat | One quiet recess, never inside another one |

- **The main action is wider** than its neighbors, as Send in the message field and Play in the player. A group has one main action, or none if all are equal. Only the main action of the whole view has the fill color.
- **One depth for every recess.** A field, a pushed button, a chosen row and code have the same shade and the same line.
- **The accent is transparent.** A layer lets the color of its parent through. The share of transparency sets how much the element stands out.
- **A nested card keeps the color of its parent.** A change in lightness shows the level. In dark mode the child must not be darker than the parent. Mix a color of its own with the parent color. Limit the change in lightness so the text stays readable.

The tokens are in [kit.css](../src/kit.css).

## Tabs

Every row of tabs has one look, in the header of the window and in a view alike: the chats, the side panel, the sheets of a workbook, the emoji and the GIFs. The element is [look.js](../src/tabs/look.js), and nothing else draws a tab.

- The chosen tab has the color of what it opens and lies over the line of its bar, so the user sees which content belongs to it. A raised plate would look like a button next to the real buttons of the bar.
- The bar is a little darker than the view. A bar inside a view is lighter than the header, so two rows below each other do not look like one.
- The other tabs are flat and get a plate under the pointer. A color of the user or the state of an agent fills this plate.
- With several panes only the tab in use has the blue line at its top.
- A tab has a cross only when it can close.
- **The first tab stands two gaps from the edge in every row,** and the plate of the plus 2px behind the last tab. The user decided this on 2027-01-02, because the header and the rows in the views had different distances. [look.js](../src/tabs/look.js) has both.
- **What can have a tab of the side panel gets no second row of tabs inside a view.** Each terminal is an ordinary tab. Until 2027-01-02 the tab Terminals had a row of its own, and the user saw two rows, two plus buttons and two ways to close. The cost is one more press for the next terminal: the plus, and then **Terminal**.
- **The cross says what it does.** It reads **End** when the thing ends with its tab, such as a terminal of the user, and **Close** when it goes on.
- A row below its view hangs from it, as the sheets of a workbook do.
- A choice moves nothing: each name keeps the room of its bold form.
- A name is whole while the row has room. In a short row the long names of the other tabs get shorter, and then the one of the chosen tab. Then the row scrolls, fades at the end where more tabs are, and keeps the chosen tab in view.
- **The title of a chat is its tab, also when the chat is alone.** A press shows the chat and does nothing more. The user decided this on 2027-01-01: the title looked like a button, and it was not clear that it is a tab. A chat alone has no cross, because there is nothing to go back to, and its name keeps the same room on both sides. The user also decided on 2027-01-01 that the first tab stands two gaps from the sidebar, for a chat and for a tab without an agent.
- **The menu of the tab of a chat is the menu of its row in the sidebar,** so that the user does not go there for a rename or a restart. The rows of the tab, such as **Close**, stand before Archive and Delete, and a chat alone has them only when one of them works. A card or a question of the menu opens below the tab, also without a sidebar.

## Cursors

The cursors of Windows are white with a thin dark line, and on the paper they get lost. So Circus draws the cursor over a text and the cursors that resize: dark, with a white edge that keeps them visible on a dark terminal.

- The pictures are the tokens `--cursor-…` in [kit.css](../src/kit.css). Take the token, not the word `text` or `col-resize`.
- The browser cannot use a picture where it chooses the cursor itself. So [kit.css](../src/kit.css) names each kind of text to read or to select. Add a new kind there.
- A drawn cursor is as large as the one of Windows at the usual size: with its edge, 9 × 17 px over a text, 23 px long on a line. A larger one covers the text and looks like a fault.
- A drawn cursor does not follow the size and the color from the settings of Windows. The arrow and the hand stay those of Windows.
- The edges of the window, web pages and the HTML pages of an answer keep their own cursors.

## Text styles

All text of the interface takes one of the styles of [kit.css](../src/kit.css), which **Type** in the UI kit shows. A view with sizes of its own looks foreign next to the chat.

- `--font-body` is for all text: messages, rows, tabs, controls, notes and times.
- `--font-title` is for the title of a panel or of a page in it. `--font-code` is for code, commands and paths.
- `--font-large` is for a short text that stands alone in an empty window, such as the greeting of a new chat.
- `--font-small` stays in the tooltips, menus and hints that have it. A new view does not take it.
- Weight and color show what is more important: a name is semibold, and a note is muted. Write `font-weight:var(--strong,600)` for a name, because Minimal has the lighter 500. The user chose it on 2027-01-02. Segoe UI draws 500 as semibold, so [the theme](../src/themes/look.js) takes the variable file of Segoe there. Windows 10 does not have this file and keeps the semibold. A smaller size does not show this.
- If no style fits, ask the user before you add one to the UI kit. [A check](../checks/text-sizes.test.mjs) refuses new sizes in `src/` and names the exceptions, such as an emoji, a sample page and the headings of a document.

## Gaps and sizes

- Leave 8px on each side of the text or placeholder in a field, and never less than 4px to the visible edge. In a field with buttons or attachments, draw the ring around the whole field, not the text inside. Use `--field-outline` for focus and the thin `--field-mark` for the last answer that takes comments. Only keyboard focus needs the stronger ring. A focus ring is 1px everywhere. The user decided this on 2027-01-01: a 2px ring around a card looked heavy.

- A small raised button has 8px to every edge of its bar or popup, and 4px to the next button. The token is `--edge-gap`. In a card of the sidebar the gap to the edges is 4px. In a card with two lines the button stands in the middle of the height and keeps 4px on the right, so that it is in one column with the button of its group.
- The edge of the side panel and each line between two panes take the pointer 5px on both sides, above everything in the panel.
- Neighbors that belong together form one plate, such as the machine, the folder and **Open Session…** below the message field: one line of 1px divides them, and only the outer corners are round. A new part joins the plate, also in a narrow window. A round corner in the middle would make it look like a stranger.
- The buttons that finish a card, a form or a dialog stand next to each other on the right, and the main one is the last. So a question, a permission and a comment end at the same edge as the message field with its Send. The forms of the agents and the cards of an error or a login had them on the left until 2026-12-31.
- Equal buttons have the same plate and the same icon size everywhere. [icon-button.js](../src/icon-button.js) is the only button with just an icon.
- Icons in one row are drawn in the same way. A row of line icons, such as the buttons of a message, takes no solid one, because it looks like a selected or filled button.
- Icons of one set must look equally large. Measure the visible drawing, because the box can have empty margins.
- [The check of the insets](../checks/insets.cjs) measures the painted plates and refuses other values.

## One element for one purpose

Before you add an element, look for one that does the same work, in the UI kit and in `src/`. The cross, the chevron, the slider, the dialog, [the field for text](#one-field-for-text), the shelf of attachments, the comment window and [the row above the message field](../src/field-row.js) exist once. A second version drifts away from the first, and the user has to learn both.

Every button has a tooltip, because an icon alone does not say what it does.

### One field for text

Each field in which the user writes free text is the message field: [the same element](../src/editor/answer-field.js) with files, a recording and the emoji. It is so for the answer to a question, for the change of a message that was sent and for a message that waits. The user decided this on 2027-01-02. A field with less looks like the same thing and then refuses what the user does everywhere else. And who cannot type, or does not want to, must be able to speak in every place and not only in one.

- **A place only takes away.** If a text goes where no file can go, the field there has no plus. Nothing is added or drawn in another way for one place.
- **Dictation stays in each field.** Where a recording cannot go, its words go into the field. So [a field that holds only text](../src/editor/text-field.js), such as the instructions in the settings, the prompt of the work summaries, the task of a clown or a message in Feedback, has the microphone **Dictate** and the emoji, but no files and no GIFs. The words also arrive when the user opened another page meanwhile.
- **No emoji in a dialog of the sidebar.** The dialog covers the whole page, so the list of the emoji cannot open above it.
- **The window of a comment keeps its own tools.** It has the same files and the same recording, but its reactions stand in place of the emoji.
- **A secret has no microphone,** because a service could get it with the recording.
- **A conversation by voice stays in the message field,** because it belongs to the chat and not to one answer.
- **Send works during a recording.** The recording ends and goes along. If it got lost, nothing goes, and the field says why.
- **A short value is another thing.** A name, an address, a key, a number and a search have a field of one line without buttons.

## Custom color

A chat, a project and a mark on a picture take any color from one [picker](../src/panels/color-picker.js). A chat and a project open it from the end of one [row of colors](../src/color-choice.js).

- **The picker** has a field for saturation and brightness, a bar for the hue and one line with the value. The button before the value names its format and opens the list: HEX, RGB, HSL, HSB and OKLCH. It is a menu and not a row of buttons, because five names do not fit into a narrow sidebar. All pickers keep the last format.
- **Any value goes in as it is.** The field reads all these formats, with commas or spaces, and also the names of CSS. A pasted value brings its own format with it, so the user never chooses the format before. The text does not change under the cursor. After the field loses the focus, it shows the color in the usual form. A value that is not complete changes nothing.
- **No transparency.** The color is mixed with the paper anyway, so the transparency of a pasted value is left out.

## Three sets of icons

- **Interface icons have six sets.** Relief is the color drawings from Fluent System Icons. [Flat](../src/flat-icon.js) is the same drawings in plain colors, made from them by the program: ten hues with three tones each, no gradient, no light and no depth. Line is the monochrome [line drawings](../src/minimal-icons.js). All share a name and a 16 px box. The theme field **Icons** chooses the set. Its automatic value is Relief in Circus, Flat in Minimal and Nerd Fonts in Terminal. The user decided on Flat for Minimal on 2027-01-02, because gray outlines have no character and all look alike.
- **Nerd Fonts, Unicode and Pixel are sets of characters.** They have one color, as letters do. The user wanted all three to choose from on 2027-01-02. Each name has its characters in [a table](../tools/glyphs/names.txt), and [a program](../tools/glyphs/make.py) draws them as paths from open sources. So nobody installs a font, and a character looks the same on each computer. The logos of the best-known agents are `✻`, `>_`, `π`, `Λ` and `▣` in all three. An icon without a character, such as the mark of another agent or the icon of an extension, shows its lines. [A module](../src/themes/glyphs.js) makes the SVG a mask with the character, so a change of the set draws nothing again.
- **An icon with two drawings works in each set.** An extension that supplies its own SVG uses `--color-drawing` and `--line-drawing` to show one drawing at a time. To have a flat drawing too, it uses `--relief-drawing` and `--flat-drawing` in place of `--color-drawing`. The logos of editors have only two: their colors belong to the brand.
- **Chats and projects take their icons from one library.** The picker, the sidebar and the chat header use the same drawings. Changing the style does not change the stored choice or recolor an uploaded picture. In Circus, the color of a chat or project belongs to its card. In Minimal, a chat with a color has a light fill. With line icons, the color tints the icon.
- **Agent marks are a pack of SVG files, one for each set.** [The pack](../src/agents/marks/README.md) has each agent that Circus can add, so anyone can use a mark or redraw it. Circus does not load the icons of the registry, because the window gets no pictures from the web and they have only one color. The user decided this on 2027-01-02. A mark keeps the colors of its brand in Relief. Flat has an own drawing only where the color one has a gradient. A mark that is only black or white takes the color of the text in each set, so it is clear on each paper.
- **Clown portraits follow the set too.** With line icons, the shape of the hat identifies the clown without color, and emoji in the picker, reactions and annotations use Noto Emoji. The text of a message keeps its own emoji.
- **The search over the library is in English and Russian**, as the one of the emoji. Each icon has [words](../src/sidebar/icon-words.js) of its own next to its name. The field has the focus when the panel opens. Enter takes the first icon, and the card stays open, because the row or the header already shows the choice.
- **The color set in the icon picker shows parts of one picture**, not an image for each icon. For the browser, an image of an SVG is a document of its own, which takes 1 ms. A place with a few icons that repeat, such as the sidebar, has images.
- **Text has thin lines in the color of the text**, such as Copy, Quote and the row below the message field.

Signs without a body, such as arrows, the plus, the cross and the buttons of the window, are plain in both places.

## Look

Circus, Light, Paper and the automatic accent keep the original warm paper and cream sidebar. Paper Dark uses [Gruvbox Dark Medium](#paper-dark). Minimal uses flat edges, plain colors, a system font with lighter names, closer spacing and two simple faces. Paper is plain there too: a white page, one light gray beside it and black text, or the same in near black. Its warm colors belong to Circus. Both styles use the same components, keyboard behavior and states. Choose a palette and its light or dark colors separately from the style. A chat keeps its own icon and color.

### Terminal

Terminal is for people who like a console. The user asked for it on 2027-01-02. It has one monospaced font, a line around each part, the tree of the sidebar as lines, and the row in use in reverse. A message of the user stands on the right after a prompt, bold and without a bubble.

- **Only what characters can draw.** The style looks as if the screen had nothing but the characters of Unicode: letters, lines, full cells and the shades `░▒▓`. So there is no blur, no gradient, no fade, no transparency and no round corner. A level between two colors is a plain color or a shade of cells. A progress bar is a row of cells, a chevron is `▾`, a state is a letter, and a long text ends with `…`. The user decided this on 2027-01-02, because one soft edge is enough to make the style look like a costume.
- **The icons are characters too**, those of Nerd Fonts at first, because people who like a console know them.
- **The rule is for the look and not for the use.** Text, scrolling, selection, the mouse, menus and pictures in an answer work as in the other styles.
- **Screen: Old monitor** draws the lines and the glow of an old tube over the window. It is the one exception from the rule, because it shows the glass and not the characters. It is off at first, and the row shows only for this style.
- **The accent of some palettes is too near to the page for letters.** Use `--clear-accent` for an accent in text and for a ground in reverse.
- **`data-flat` marks each style without relief.** Write a rule for the structure of Minimal and Terminal with it, and a rule for the look of one style with `data-style`. [terminal.css](../src/themes/terminal.css) has only what differs from Minimal.

### Coding palettes

Paper, Mist, Sage and Graphite are palettes of Circus. The others come from popular themes of editors, such as Solarized, Dracula and Nord, and each has a light and a dark side. All are in [palettes.js](../src/themes/palettes.js).

- **One palette colors the window, the code and the terminals.** The user can give the code and the terminals a palette of their own, and keep the terminals light or dark. All of this is one theme in **Settings → Themes**, so a saved theme and a theme file have it too. Before 2027-01-01 the terminals had their own themes on their own page. The first start after that moves the old choice into the theme.
- **A color that is too weak gets the nearest legible shade.** Many of these palettes have comments and quiet text below 4.5:1, and here such text is small. Only the lightness moves, and only as far as needed. The terminals keep the original 16 colors, because programs choose their own pairs.
- **The code keeps the surface of the window,** also with a palette of its own. So its colors become legible on the page of the window.
- **The dark side has the structure of [Paper Dark](#paper-dark).** The surfaces between the page and the text are mixed from both, so a new palette needs no rules of its own in `kit.css`.
- **The page and the sidebar are the original ones,** where the other project has both. Some are almost the same color, so the contrast check asks there only that a surface differs.
- **What another project lacks is ours:** the light side of Nord comes from its light shades, and the light side of Palenight is Material Lighter. Graphite is a palette of Circus with the colors of an earlier theme of the terminals.

### Paper Dark

Paper Dark has the structure of Paper Light in the colors of Gruvbox Dark Medium. The shades of a dark palette are close to each other and a shadow does not show on them, so four rules keep the parts apart:

- **The sidebar is the ground.** It is `#1d2021`, and the page is the lighter `#282828`. A light sidebar leaves no room for the cards on it.
- **Each card is one step lighter than its parent,** along the shades of Gruvbox. One common limit for all levels made the third and the fourth level look the same.
- **A color replaces the color below it more than in the light.** Violet and the warm brown of the paper, or olive in violet, cancel each other to a dirty gray. So a card takes a larger share of its own color, and its lightness comes only from its level.
- **The pattern of the sidebar is almost invisible.** The cards let it through, and strong lines look like dirt there.

Code has the roles of the Gruvbox theme of VS Code, in the steps, the files, the quotes and the code blocks of an answer: red words, green strings, purple numbers and constants, aqua calls, yellow types and orange properties. Red and the gray of comments are lighter than there, to stay legible on the lines of a diff. Mist, Sage and Paper Light have two colors for the same roles.

The main button has the blue of Gruvbox, because a button made from the cream of the text is a muddy green.

The text is the cream of Gruvbox, `#ebdbb2`, and not a white. The second text, such as the name of a chat in the sidebar, is `#d5c4a1`, and the quiet text is `#bdae93`. A lighter cream had the contrast of Paper Light, but next to the other colors it looked white. So the contrast check asks less here: 7:1 for text, and 5.5:1 for a chat on the cards of the sidebar. The colors of projects and chats have the low saturation of Gruvbox too. It has no violet, so this one is ours.

The [contrast check](../checks/lib/theme-contrast.cjs) uses fixed ratios from Circus with Paper Light and its automatic accent. Each built-in combination must meet those ratios for the same text, fields, controls, icons and states. Only the text of Paper Dark and of the coding palettes has a lower limit, 7:1. A change to Paper must not move the reference. The check takes the palettes of Circus and three coding palettes. After a change of a surface or a palette, run it with `PALETTES=all`.

Compare each layer with the surface directly behind it. The [file check](../checks/lib/file-contrast.cjs) samples the chat and an open file at the same height on the gradient. It checks the header, buttons, text, rules and code against their own backgrounds. It also checks the message above the file and the draft field at the bottom, where the paper has almost the color of the sidebar. The [sidebar check](../checks/lib/sidebar-contrast.cjs) reads the painted cards, including the tint of the parent.

The theme preview and the sidebar header use the same tent. The Circus tent has curved sides. The Minimal tent has straight sides, and Terminal uses it too. In the greeting Terminal has a tent and a clown of letters. All use a lighter shade of the edition color on dark backgrounds so the tent stays visible. The same rule applies to the costumes in the greeting, the wait and the chat. The eyes and the mouth stay dark against the light face. In Minimal the moving figure uses the outline of its chat icon and keeps the same movements.

The kit defines the tokens on each theme root, not just the document. This lets a preview show another theme and keeps the window, its shadow trees and its chat frames in sync. Use semantic tokens, not the colors of the default theme. [Theme files](../src/built-in/guide/pages/settings.md#themes) contain differences from a built-in style, never selectors or executable code.

The app that shows each commit looks like the finished one, because the user judges the real look in it. Only its name, Circus Dev, and a teal plate with the word DEV on its Windows icon tell them apart. The plate has letters and a wide shape, so it does not look like a number of new messages. Until 2027-01-02 the tent and the headers were teal, and the app felt different from the finished one.

The Windows icons of all apps have a cream outline, because the dark tent was hard to see on a dark desktop. The tent inside the window has none: it gets a lighter shade on a dark background.

### Panels

**No panel is plain white.** Each large surface has the paper of the chat. In Circus, both Light and Dark use a fixed gradient. The first 14% has a touch of the chat color on the paper of the current mode. The rest changes to the sidebar color. Minimal keeps a flat background, and with Paper it is white: the user decided this exception on 2027-01-02. The rule applies to the chat, a new chat, the side panel with all its views, and the pages of the window, such as Settings. The user decided this on 2027-01-01.

A view paints nothing, or `var(--paper-fill,var(--bg))` when it must cover what lies below it, such as a bar over text that scrolls. The fill is fixed to the window, so such a bar does not show as a strip. [chat.css](../src/chat.css) defines it. `--bg` alone is for what is no panel: a menu, a dialog, a card or a field. A file that has a white page of its own, such as a sheet or a web page, keeps it, and so does a terminal with other colors than the window.
