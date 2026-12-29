// The Markdown of Circus: what the user writes and what an agent answers follow the same rules.
/** html: whether the text can have tags. */
module.exports = (html = false) => require('markdown-it')('commonmark',{html,breaks:true,linkify:true}).enable(['strikethrough','linkify']);
