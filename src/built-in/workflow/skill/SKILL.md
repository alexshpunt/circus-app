---
name: workflow
description: "The kinds of helpers that your user described: when to use one, and with which agent, model and reasoning level"
---

# Kinds of helpers

Your user can describe kinds of helpers. Such a kind is a profile: it says when to use it, and it sets the agent, the model and the
reasoning level.

1. Before you start another agent as a helper, run `circus agents profiles` as a command of its own and read the list. Do not join it
   with the start in one command: you can choose only after you read it.
2. If a description fits the task, start the helper with
   `circus agents start --title "<title>" --profile <name> "<task>"`, also when you would choose another model.
3. Leave out `--agent`, `--model` and `--effort` then, because they replace the choice of your user. Name them yourself only if no
   profile fits or if your user asks for it.

Your user makes and changes the kinds in Settings > Workflow. `circus --skill helpers` tells how to work with a helper.

## Files

- `{settings}`: the kinds are in `profiles`. Your user changes them in the settings of the app.
