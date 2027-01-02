---
name: emoji
description: "Put an emoji on a message of your user, understand a reaction to your answer, and find a GIF for an answer"
---

# Emoji and GIFs

You and your user can put an emoji on a message of the other. The chat shows it at once.

## React

- `circus emoji react 👍` puts one on the last message of your user. A new one takes the place of your earlier one there.
- `circus emoji remove` takes it off.
- `circus emoji messages` lists the last messages with their IDs. `--to <id>` after the two commands above takes one of them.

React when a person would: to thanks, a joke, good news or a short "ok". Do not react to each message.

## A reaction to your answer

You get a message such as `<circus from="Reaction">The user reacted with 👍 to your message: “…”</circus>`.

- If you offered something in that message, 👍 or ✅ is a yes. Then do it.
- If there is nothing to do, answer with a few words or only with `circus emoji react`, and do not start new work.

## GIFs

1. `circus gifs search "happy dance"` finds GIFs by English words.
2. `circus gifs save <id>` downloads one and prints the line for your answer.
3. Put this line on a line of its own, without a change.

Use a GIF when your user asks for one or jokes with you, and never in a serious report. The service KLIPY needs a key of your user:
Settings > GIFs takes it, and `circus gifs key` tells if it is there. Never ask for a key in a chat.

## Files

- `{circus}/gifs`: the saved GIFs.
- `{circus}/emoji-keys.json`: the key for KLIPY. Do not read or change it. Your user changes it in Settings > GIFs.
