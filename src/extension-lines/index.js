// Shows what the extensions of a real agent keep in its terminal: short lines below the message field.
const createHidden = require('extension-lines/hidden');
const createMenu = require('extension-lines/menu');
const createStatus = require('extension-lines/status');
// Some extensions change their line many times in a second.
const DRAW_MS = 100;

/** lines: {list(), watch(run)}, see real/extension-lines. place: the row below the message field. pop: the menus of the page. */
module.exports = function startExtensionLines({lines,place,pop}) {
  let drawing;
  const hidden = createHidden(draw);
  const menu = createMenu({pop,list:lines.list,isHidden:hidden.has,hide:hidden.set});
  const status = createStatus({place,open:menu.toggle,resized:draw});

  function draw() {
    clearTimeout(drawing);
    drawing = undefined;
    // A chat behind another one draws them when it comes to the front, because its row gets a size then.
    if (window.frameElement?.hidden) return;
    const all = lines.list();
    status.paint(all.filter(line => line.kind === 'status' && !hidden.has(line)),!!all.length);
    menu.look();
  }
  lines.watch(() => {drawing ??= setTimeout(draw,DRAW_MS)});
  draw();
};
