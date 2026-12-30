// Shows what the extensions of a real agent keep in its terminal: short lines below the message field and blocks above it.
const createHidden = require('extension-lines/hidden');
const createMenu = require('extension-lines/menu');
const createStatus = require('extension-lines/status');
const createWidgets = require('extension-lines/widgets');
// Some extensions change their line many times in a second.
const DRAW_MS = 100;

/**
 * lines: {list(), watch(run)}, see real/extension-lines. below: the row below the message field. above: the place for blocks.
 * pop: the menus of the page. icon, cross: the HTML of the icons. toast(text) tells the user something.
 */
module.exports = function startExtensionLines({lines,below,above,pop,icon,cross,toast}) {
  let drawing;
  const hidden = createHidden(draw);
  const menu = createMenu({pop,list:lines.list,isHidden:hidden.has,hide:hidden.set});
  const status = createStatus({place:below,open:menu.toggle,resized:draw});
  const widgets = createWidgets({place:above,icon,cross,hide(line) {
    hidden.set(line,true);
    status.focus();
    toast('Hidden. The button at the end of the row below brings it back.');
  }});

  function draw() {
    clearTimeout(drawing);
    drawing = undefined;
    // A chat behind another one draws them when it comes to the front, because its row gets a size then.
    if (window.frameElement?.hidden) return;
    const all = lines.list(),wanted = kind => all.filter(line => line.kind === kind && !hidden.has(line));
    status.paint(wanted('status'),!!all.length);
    widgets.paint(wanted('widget'));
    menu.look();
  }
  lines.watch(() => {drawing ??= setTimeout(draw,DRAW_MS)});
  draw();
};
