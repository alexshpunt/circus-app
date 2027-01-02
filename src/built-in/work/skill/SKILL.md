---
name: work
description: "Tell your user what your chat works on, that it is done, or what it waits for"
---

# The work of your chat

Your user finds your chat by its name, and sees only that you stopped, not why. `circus work` tells both. It takes effect at once, and
your user confirms nothing.

```sh
circus work "Why the cart gets empty"            # a question or a talk: only the name of the chat
circus work "Keep the cart" --goal "After a reload the cart still has its items"
circus work --task SHOP-42                       # take a task. It gives the name and the goal, and you read all of it
circus work done                                 # right before your last answer. Your chat lights up
circus work wait "The shop must send the key"    # you wait for something that Circus does not see
```

- **Name and goal.** Tell them as soon as you understand what your user wants, and again when it changes. The goal is the result in the
  words of your user. A name that your user chose stays. `circus work` alone shows what is set.
- **Done.** Run `circus work done` when you have done all that your user asked for, also after a question. It ends the goal or the task
  too. A task needs `--verification "<how you checked it>"`. The next message of your user takes the light away. Leave the command out
  when you stop to wait or when you ask something.
- **Wait.** Circus sees by itself your `question` blocks, your helpers and the programs that you started with `circus run`. For all
  else, such as a person or a service, run `circus work wait "<reason>"`.
- **Without a word.** If you stop and Circus knows no reason, it reminds you once.

If another agent started you, leave out `circus work`: that agent hears your stop. Only if it gave you the number of a task, take it
with `circus work --task` and finish it with `circus work done`.
