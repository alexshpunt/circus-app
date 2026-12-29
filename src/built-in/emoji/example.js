// A reaction to a message. Settings → Extensions shows it next to the switch.
const centeredSign = require('./centered-sign');

module.exports = ({show}) => show(`<div class="u-wrap"><div class="bubble md"><p>The tests pass, thanks!</p></div></div>
  <div style="display:flex;justify-content:flex-end;margin-top:4px"><span class="reaction">${centeredSign('👍')}</span></div>`,require('./styles') + centeredSign.css);
