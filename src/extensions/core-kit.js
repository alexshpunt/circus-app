// What Circus gives to the half of an extension for circus, which runs in Node.js: the parts of `kit` that need no page.
const engine = require('editor/engine')(true).enable('table');
module.exports = {
  named:require('embeds/named')(require('embeds/markup')(engine)),
  zip:require('zip')
};
