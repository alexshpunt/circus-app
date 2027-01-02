---
name: settings
description: "Change Circus itself when your user asks: its look, archive, sidebar, terminals, questions, or an extension on or off"
---

# Settings of Circus

1. `circus settings` lists the settings that you can change, with their values. `circus settings <name>` shows one with its possible
   values. The whole list is long, so name the setting if you know it.
2. `circus settings set <name> <value>` changes one at once. Examples: `circus settings set archive on`,
   `circus settings set theme.mode Dark`, `circus settings set extension.voice off`.
   An extension has its name from `circus settings`, such as `extension.web-search`. The parts of the core, such as
   `websearch`, cannot be turned off.
3. Say in a few words what is different now. The chat shows the change with an Undo button.

Change a setting only when your user asks for it, and only this one. Never change one on your own to make your work easier.

The commands need an open window of Circus, because the window keeps these settings and not a file. If no window answers, give your
user the command or the place in the settings, and do not search for a file.

## Where the other settings are

| Setting | How to change it |
|---|---|
| The voices, speech and voice messages | `circus voice speech` and `circus voice use <source>`, see `circus --skill voice` |
| The time limits, the shell and the messages of the core | A file, see `circus --skill config` |
| The rules for all agents | `circus instructions edit`, see `circus --skill instructions` |
| The service of the web search | See `circus --skill websearch` |
| Private projects, what agents can read, the options of the agents, keys, passwords and logins | Only your user. `circus guide settings` tells where |

`circus --skill places` has all files with their real paths.
