// The three dots next to the button of the side panel: the card with the settings of this chat. Each section belongs to a
// part of Circus: the width of the text, or an extension such as the voice. Above them are buttons that do something in
// this chat: those of extensions, and the export.

const sheet = require('phone/sheet'),{isPhone} = require('phone/index');

/**
 * button: opens the card. isMenu(node): whether the node is in a menu that a section opened, which lies outside the card.
 * closeMenus(): closes them. rows(): [{name, run}], the buttons above the settings, each time the card opens. Returns {add(section), place()}. A section is {title, scope, box, paint}. scope: which
 * chats it changes, or a function that tells it. paint() runs before the card shows. isShown(): whether the
 * section has a use now, without it always. add() returns the way back, and the last added one is the first.
 */
module.exports = function createChatOptions({button,isMenu,closeMenus,rows}) {
  const card = document.createElement('section'),actions = document.createElement('div'),sections = new Map();
  // The right edge of the open card.
  let end;
  card.className = 'chat-options';
  card.hidden = true;
  card.tabIndex = -1;
  card.setAttribute('role','dialog');
  card.setAttribute('aria-label',button.title);
  actions.className = 'card-actions';
  card.append(actions);
  document.body.append(card);
  button.innerHTML = require('more-icon');

  /**
   * Ends with its button, so it stays over the chat. A real web page in the side panel would cover it. A width of the text
   * can move the button to the right. The card stays then, because the user tries the widths one after the other.
   */
  function place() {
    if (card.hidden) return;
    for (const {name} of sections.values()) name();
    if (isPhone) return sheet.open(card,leave);
    const {right,bottom} = button.getBoundingClientRect(),{width} = card.getBoundingClientRect();
    end = Math.min(end,right);
    require('at-pointer')(card,{x:end - width,y:bottom});
  }
  function paintActions() {
    actions.replaceChildren(...rows().map(({name,run}) => {
      const action = Object.assign(document.createElement('button'),{type:'button',title:name,textContent:name});
      action.onclick = () => {
        leave();
        run();
      };
      return action;
    }));
    actions.hidden = !actions.children.length;
  }
  function open() {
    paintActions();
    for (const [part,{paint,isShown}] of sections) {
      part.hidden = !!isShown && !isShown();
      paint?.();
    }
    card.hidden = false;
    end = Infinity;
    button.setAttribute('aria-expanded','true');
    place();
    card.focus({preventScroll:true});
  }
  function close() {
    if (card.hidden) return;
    sheet.close(card);
    card.hidden = true;
    button.setAttribute('aria-expanded','false');
    closeMenus();
  }
  function leave() {
    close();
    button.focus();
  }
  button.onclick = () => {if (card.hidden) open(); else close()};
  document.addEventListener('pointerdown',({target}) => {
    // What a sheet of a phone does not cover closes it, also when a menu lies over it.
    if (!isPhone && !card.contains(target) && !button.contains(target) && !isMenu(target)) close();
  });
  // A press in another page of the window, such as the sidebar.
  window.addEventListener('blur',close);
  window.addEventListener('resize',place);
  card.addEventListener('keydown',event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    leave();
  });
  return {
    add({title,scope,box,paint,isShown}) {
      const part = document.createElement('div');
      const chats = document.createElement('span'),name = () => {chats.textContent = ` · ${typeof scope === 'function' ? scope() : scope}`};
      part.innerHTML = '<h2></h2>';
      part.firstChild.append(title,chats);
      name();
      part.append(box);
      actions.after(part);
      sections.set(part,{paint,name,isShown});
      return () => {
        sections.delete(part);
        part.remove();
        place();
      };
    },
    place
  };
};
module.exports.css = `
.chat-options {position:fixed;z-index:40;box-sizing:border-box;width:336px;max-width:calc(100vw - 12px);max-height:calc(100vh - 12px);overflow:auto;padding:12px;border-radius:11px;
  background:var(--flat-effect,linear-gradient(var(--rim),transparent 48px)) var(--composer);box-shadow:var(--composer-shadow),var(--shadow);font:var(--font-body);outline:none}
.chat-options>:not([hidden])~div {margin-top:12px;padding-top:12px;border-top:1px solid var(--divider)}
.chat-options h2 {margin:0 0 10px;font:var(--font-body);font-weight:var(--strong,600)}
.chat-options h2 span {font-weight:400;color:var(--muted)}
.chat-options .button-plate {--plate-gap:0px;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr)}
.chat-options .button-plate>button {height:32px}
.chat-options .button-plate>[aria-pressed=true] {font-weight:var(--strong,600)}
`;
