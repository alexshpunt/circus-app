// The three dots next to the button of the side panel: the card with the settings of this chat. Each section belongs to a
// part of Circus: the width of the text, or an extension such as the voice.

/**
 * button: opens the card. isMenu(node): whether the node is in a menu that a section opened, which lies outside the card.
 * closeMenus(): closes them. Returns {add(section), place(), close()}. A section is {title, scope, box, paint}. scope: which
 * chats it changes. paint() runs before the card shows. add() returns the way back, and the last added one is the first.
 */
module.exports = function createChatOptions({button,isMenu,closeMenus}) {
  const card = document.createElement('section'),sections = new Map();
  card.className = 'chat-options';
  card.hidden = true;
  card.tabIndex = -1;
  card.setAttribute('role','dialog');
  card.setAttribute('aria-label',button.title);
  document.body.append(card);
  button.innerHTML = require('more-icon');

  /** Ends with its button, so it stays over the chat. A real web page in the side panel would cover it. */
  function place() {
    if (card.hidden) return;
    const {right,bottom} = button.getBoundingClientRect();
    require('at-pointer')(card,{x:right - card.getBoundingClientRect().width,y:bottom});
  }
  function open() {
    for (const {paint} of sections.values()) paint?.();
    card.hidden = false;
    button.setAttribute('aria-expanded','true');
    place();
    card.focus({preventScroll:true});
  }
  function close() {
    if (card.hidden) return;
    card.hidden = true;
    button.setAttribute('aria-expanded','false');
    closeMenus();
  }
  button.onclick = () => {if (card.hidden) open(); else close()};
  document.addEventListener('pointerdown',({target}) => {
    if (!card.contains(target) && !button.contains(target) && !isMenu(target)) close();
  });
  // A press in another page of the window, such as the sidebar.
  window.addEventListener('blur',close);
  window.addEventListener('resize',place);
  card.addEventListener('keydown',event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    close();
    button.focus();
  });
  return {
    add({title,scope,box,paint}) {
      const part = document.createElement('div');
      part.innerHTML = '<h2></h2>';
      part.firstChild.append(title,Object.assign(document.createElement('span'),{textContent:` · ${scope}`}));
      part.append(box);
      card.prepend(part);
      sections.set(part,{paint});
      return () => {
        sections.delete(part);
        part.remove();
        place();
      };
    },
    place,
    close
  };
};
module.exports.css = `
.chat-options {position:fixed;z-index:40;box-sizing:border-box;width:336px;max-width:calc(100vw - 12px);max-height:calc(100vh - 12px);overflow:auto;padding:12px;border-radius:11px;
  background:linear-gradient(var(--rim),transparent 48px) var(--composer);box-shadow:var(--composer-shadow),var(--shadow);font-size:13.2px;line-height:19px;outline:none}
.chat-options>div+div {margin-top:12px;padding-top:12px;border-top:1px solid var(--divider)}
.chat-options h2 {margin:0 0 10px;font-size:13.2px;line-height:19px;font-weight:600}
.chat-options h2 span {font-weight:400;color:var(--muted)}
.chat-options .button-plate {--plate-gap:0px;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr)}
.chat-options .button-plate>button {height:32px}
.chat-options .button-plate>[aria-pressed=true] {font-weight:600}
`;
