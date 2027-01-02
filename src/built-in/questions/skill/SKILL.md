---
name: questions
description: "Ask your user something as a form, keep the open questions in order, and get the list of all resources of a chat"
---

# Questions

Circus draws a `question` block in your answer as a form, and your user answers in place. Without the line with three backquotes and
`question` before it and the three backquotes after it, your user gets no form and no notice, only ordinary text.

```question
Where do we keep the drafts?
- In the host | one place for all windows (recommended)
- In the page | as now
```

## Write a question

- The lines above the options are the question. Write one question in each block, in its own words: the message with the answers
  repeats only the question.
- An option is `- Label | description`. End it with `(recommended)` if you recommend it. Write `- [ ] Label` for each option when your
  user can choose several. Without options your user types the answer.
- Your user can always type an own answer or mark a question as not needed. Do not add options for this.
- `Context: <path>` on a line of its own names a file that your user must read to decide. The question shows it: a picture, an HTML
  page, Markdown or code. Your user can comment on it. Write one line for each file.
- `Urgent: <reason>` only when a late answer does harm. Without a reason nothing is urgent.
- The question and the label of an option can have pictures, such as `- ![Round icon](/tmp/round.png) | softer`. The rest of them is
  plain text. Explain above the block, in the ordinary text of your answer, what your user must know to decide.

## A question that does not stop you

Write `question background` as the language when you can go on without the answer, and add the line
`For now: <what you do until the answer>`. The question stays open until your user answers it. Go on with your work after it. After
all other questions, end your turn.

## The answers

They come as the next message of your user. The ordinary questions of one answer belong together, and their answers come together.
The answer to a background question can come alone, and then the others stay open, so do not ask them again. If your user closes a
question with its cross, you hear nothing.

## Keep the open questions in order

- `circus questions ls` lists your open questions with their IDs, also those that are not in your context any more.
- `circus questions dismiss <id> --reason "The page is gone"` closes one or several. They leave the Inbox at once. Do it as soon as a
  question needs no answer any more: your user decided it in other words, or the work went another way. Do not dismiss a question only
  because its answer takes long.
- To ask an open question again, repeat its block without a change: the new one takes the place of the old one. If you change a word,
  both stay in the Inbox, and your user answers twice. So dismiss the old one.
