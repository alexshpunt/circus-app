// The way to the settings at the bottom edge of the sidebar. It never scrolls and never moves, so the hand finds it.
const foot = $('#foot');
// Without data-action and data-id: the clicks of the tree are about chats and projects.
foot.innerHTML = `<div class="row section"><button class="primary" title="Settings">${actionIcon('settings')}${text('name','Settings')}</button></div>`;
function settingsHint() {
  foot.querySelector('button').title = require('shortcuts').title('settings','Settings');
}
settingsHint();
require('shortcuts').watch(settingsHint);
foot.querySelector('button').onclick = () => chat().demo.openSettings();
