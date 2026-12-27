// The keys of tabs in the page of a chat. They go to the side panel while the user works in it, and otherwise to
// the chats of the window.
const tabCommand = require('tabs/keys');

/** blocked: a menu or a dialog has the keys. covered: the settings hide all tabs. */
module.exports = function listenToTabKeys({main,panels,blocked,covered}) {
  let inside = false;
  // A menu or a comment is outside of both. It belongs to the place where the user was before.
  const track = ({target}) => {if (main.contains(target)) inside = panels.holds(target)};
  document.addEventListener('pointerdown',track,true);
  document.addEventListener('focusin',track,true);
  // The menu is built once before the chat is in a window.
  const tabs = () => inside && panels.currentPane() ? panels.tabs : window.demo?.projects?.tabs;

  document.addEventListener('keydown',event => {
    const command = tabCommand(event);
    if (!command || blocked()) return;
    track(event);
    const row = tabs();
    if (!row) return;
    event.preventDefault();
    event.stopPropagation();
    if (!covered() && !(event.repeat && command.once)) row.run(command);
  },true);

  return {
    // The commands for the menu View and the command palette.
    actions(item) {
      const row = tabs();
      if (!row) return [];
      const command = (label,key,name,by,off) => item(label,() => row.run({name,by}),key,off);
      return [
        command('New Tab','Ctrl+T','open'),
        command('Close Tab','Ctrl+W','close',0,!row.canClose()),
        command('Reopen Closed Tab','Ctrl+Shift+T','reopen',0,!row.canReopen()),
        command('Next Tab','Ctrl+Tab','step',1),
        command('Previous Tab','Ctrl+Shift+Tab','step',-1)
      ];
    }
  };
};
