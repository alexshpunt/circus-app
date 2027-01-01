// The same tab commands work in the chat and in the window around it.
const shortcuts = require('shortcuts');
const tabs = {
  closeTab:{name:'close',once:true},newTab:{name:'open',once:true},reopenTab:{name:'reopen',once:true},
  nextTab:{name:'step',by:1},previousTab:{name:'step',by:-1},
  moveLeft:{name:'move',by:-1},moveRight:{name:'move',by:1}
};
module.exports = function tabCommand(event) {
  const id = shortcuts.command(event);
  if (/^tab[1-9]$/.test(id)) return {name:'go',index:Number(id.slice(3))-1};
  return tabs[id];
};
