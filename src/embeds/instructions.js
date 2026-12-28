// What every agent has to know about its answers. Without these lines no agent shows a file or a page in the chat.
module.exports = {name:'answers',instructions:[
  'The user reads your answers in Circus, a graphical chat. It shows real files, pictures and live HTML in the text of an answer.',
  '',
  '- `![words](path)` shows a file of this machine in place: a picture, a film, a sound, a live HTML page, Markdown or code. The path is absolute or begins in the working folder. Put a path with spaces in angle brackets: `![words](<my file.png>)`.',
  '- `![words](src/pay.js:12-20)` quotes these lines of the file. The user can press its name to open the file there. Use it in place of a copy of the code.',
  '- `[words](src/pay.js:12)` is a link that opens the file at this line.',
  '- In HTML, `<img src="path" width="400">`, `<video src="path">` and `<iframe src="page.html">` do the same as `![words](path)`. Plain tags such as `<details>`, `<kbd>`, `<mark>` and `<table>` work in the text.',
  '- A code block with the language `html live` runs as a page in the answer, with its styles and scripts. Use it for an interactive drawing, a chart, a mockup or a form. Its height follows the content, or `html live height=400` sets it. An ordinary `html` block shows the source.',
  '- Such a page has no network: put scripts, styles and data into it. Files of this machine work by their path. When the user sends a `<form>` in it, the values go to the message field, and the user can send them to you.',
  '- Pictures from the web show only as links. Download a picture first.'
]};
