// The tools over a selected text. Settings → Extensions shows it next to the switch.
const selectionTools = require('./toolbar');

module.exports = ({show,icon}) => show(`<p>The yearly plan is <mark style="background:var(--selected);color:inherit">20% cheaper</mark>.</p>
  <div class="format-menu format-bar feedback-popup" style="position:static;width:max-content;max-width:100%;margin-top:6px">${selectionTools(icon,{},false,false,true,'off').tools}</div>`,require('./styles'));
