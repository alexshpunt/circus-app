// Web links in the chat, in History and in documents: what a press opens, and the menu of the right button.
const WEB = /^https?:/i, MAIL = /^mailto:/i;
const openers = [];
let openOutside = url => window.open(url,'_blank','noopener'),openMenu = () => {};
// The last one that came opens the links.
const inside = () => openers.at(-1);

// Links of the draft are text. A relative link belongs to the app itself.
function linkAt(target) {
  const link = target.closest?.('a[href]');
  if (!link || link.isContentEditable) return null;
  const address = link.getAttribute('href');
  return WEB.test(address) || MAIL.test(address) ? link : null;
}

function open(href,outside) {
  if (!WEB.test(href) && !MAIL.test(href)) return;
  if (!inside() || MAIL.test(href) || outside) openOutside(href);
  else inside()(href);
}

/**
 * pages: the real web pages of the Windows app. openElsewhere: opens an address in the browser of the system. Without both, a press
 * on a link is the work of the browser around.
 */
function start({pages,openElsewhere = pages?.openOutside,Pop,composerIcon,textIcon,ico,copy}) {
  if (openElsewhere) openOutside = openElsewhere;

  function rowsOf({href}) {
    const copyRow = (name,text) => ({name,lead:ico('copy'),run:() => copy(text)});
    if (MAIL.test(href)) return [
      {name:'Write an email',lead:textIcon('outside'),run:() => openOutside(href)},{sep:true},
      copyRow('Copy address',decodeURIComponent(href.slice('mailto:'.length).split('?')[0]))
    ];
    return [
      ...inside() ? [{name:'Open in Circus',lead:composerIcon('browser'),key:pages && 'Click',run:() => inside()(href)}] : [],
      {name:'Open in your browser',lead:textIcon('outside'),key:pages && 'Ctrl+click',run:() => openOutside(href)},
      {sep:true},
      copyRow('Copy link',href)
    ];
  }
  openMenu = (href,{anchor,point}) => Pop.open({anchor,point,items:rowsOf({href}),width:240,onPick:item => item.run()});
  document.addEventListener('contextmenu',event => {
    const link = !event.defaultPrevented && linkAt(event.target);
    if (!link) return;
    event.preventDefault();
    // The menu key has no pointer. Then the menu opens below the link.
    const point = event.button === 2 && {x:event.clientX,y:event.clientY};
    openMenu(link.href,{anchor:link,point});
  });

  if (!openElsewhere) return;
  function follow(event) {
    const link = !event.defaultPrevented && event.button <= 1 && linkAt(event.target);
    if (!link) return;
    event.preventDefault();
    open(link.href,event.ctrlKey || event.button === 1);
  }
  document.addEventListener('click',follow);
  document.addEventListener('auxclick',follow);
}

module.exports = {
  start,
  /** Opens a web or mail address as a press on its link does. outside: in the browser of the system. */
  open,
  /** Opens the menu of the right button for an address that is no link of the page. point: {x, y}, or nothing for a place below the anchor. */
  menu:(href, place) => openMenu(href,place),
  /** An extension says how it opens an address inside Circus. Returns the function that takes it back. */
  opensInside(open) {
    openers.push(open);
    return () => openers.splice(openers.indexOf(open),1);
  }
};
