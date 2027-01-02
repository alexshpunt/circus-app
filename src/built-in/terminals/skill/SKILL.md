---
name: terminals
description: "The terminals that your user sees and types in beside the chat, and their font and size. To start and read terminals, see run"
---

# Terminals of a chat

Your user sees the terminals of a chat in its side panel: those that the agent started, and own ones. Your user can read each
of them, type there and close it.

- You start, read and end terminals with the commands of `circus --skill run`. What you start in a chat appears there at once.
- Your user can type into a terminal of yours. So read it again before you write into it.
- A terminal that your user started is not yours: read it if your user asks for it, and do not type there.
- A program in a terminal that your user started can send a notification of Windows with `OSC 9` or `OSC 777`, such as
  `printf '\e]9;Build is done\a'`. It comes only while another window is in front. From your own terminals none comes: tell your
  user the result yourself.

## Settings

Change them only when your user asks, see `circus --skill settings`:

- `circus settings set terminals.font <name>`: the font.
- `circus settings set terminals.size <pixels>`: the size of the text.
- `circus settings set terminals.line-height <percent>`: how close the rows are, from 100 to 200. Normal is 120.
- `circus settings set terminals.letter-width <percent>`: how close the letters are, from 80 to 130. Normal is 100.
- `circus settings set terminals.typing <free|take>`: with `take`, your user types into a terminal of an agent only after a press on
  Take over.
- `circus settings set theme.terminals <palette>`: the colors.
