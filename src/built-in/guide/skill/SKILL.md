---
name: guide
description: "Show pictures, files, code and live pages in an answer, and read the user guide of Circus"
---

# What an answer can show

Your user reads your answers in a graphical chat. It shows real files, pictures and live HTML in the text of an answer.

## Files and pictures

- `![words](path)` shows a file of this machine in place: a picture, a film, a sound, a live HTML page, Markdown or code.
- `![words](src/pay.js:12-20)` quotes these lines, and at most 400. Your user can press the name to open the file there. Use it in
  place of a copy of the code.
- `[words](src/pay.js:12)` is a link that opens the file at this line.
- `<img src="path" width="400">`, `<video src="path">`, `<audio src="path">`, `<embed src="path">` and
  `<iframe src="page.html">` do the same as `![words](path)`. Plain tags such as `<details>`, `<kbd>`, `<mark>` and `<table>`
  work in the text.
- `<img src="path" alt="words" frame="none">` shows a picture as a part of the text: no frame, no name, no buttons, and a press does
  not enlarge it. Use it only for decoration, such as a GIF. A picture that your user must examine, such as a screenshot, a mockup or
  a chart, always keeps its frame.

The path is absolute or begins in the working folder. Write a path of Windows with forward slashes, such as `C:/shop/plan.md`,
because Markdown removes some backslashes. Put a path with spaces in angle brackets: `![words](<my file.png>)`. Pictures from the
web show only as links, so download a picture first.

## Live pages

A code block with the language `html live` runs as a page in the answer, with its styles and scripts. Use it for an interactive
drawing, a chart, a mockup or a form. An ordinary `html` block shows the source.

- It follows the light or dark mode of the chat. Leave its background clear and use the default text color, or set both colors
  together, for example `body{background:white;color:#222}`.
- Its height follows its content, up to 720 px. `html live height=400` sets it. An empty block `html live src=page.html height=400`
  shows a file.
- It has no network: put scripts, styles and data into it. Files of this machine work by their path.
- When your user sends a `<form>` in it, the values go to the message field, and your user can send them to you.
- Give each page that is in no file a `<title>`. A comment of your user names the page by it, such as `Price calculator in the chat`.

## The user guide

`circus guide` lists the pages of the user guide of the installed version, and `circus guide <page>` prints one. Read it when your
user asks how something in Circus works, where something is, or what Circus can do. Do not answer from memory.
`circus guide missing` tells what Circus cannot do.
