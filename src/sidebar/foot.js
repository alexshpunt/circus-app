// Settings and feedback at the bottom edge of the sidebar. It never scrolls and never moves, so the hand finds it.
const foot = $('#foot');
// Without data-action and data-id: the clicks of the tree are about chats and projects.
foot.innerHTML = `<div class="row section"><button class="primary" title="Settings">${actionIcon('settings')}${text('name','Settings')}</button></div>
  <div class="row section"><button class="primary" id="feedback" title="Feedback">${libraryMark('Comment')}${text('name','Feedback')}</button></div>`;
$('#feedback').onclick = () => chooseFeedback();
function settingsHint() {
  foot.querySelector('button').title = require('shortcuts').title('settings','Settings');
}
settingsHint();
require('shortcuts').watch(settingsHint);
foot.querySelector('button').onclick = () => chat().demo.openSettings();
