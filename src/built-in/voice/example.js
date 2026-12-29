// A voice message with its text. Settings → Extensions shows it next to the switch.
module.exports = ({show}) => show(`<div class="u-wrap"><div class="bubble md"><audio controls></audio>
  <p class="transcript"><em>Show the yearly price first.</em></p></div></div>`,require('./styles'));
