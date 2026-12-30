// The parts of the card under the name of a chat that Circus and its extensions add: the width of the text, the voice, and
// actions such as Export…. The card itself is panels/chat-settings.js.

/**
 * place: the element for the settings. actions: the one for the buttons, with the own ones of Circus. rows(): [{name, run}],
 * the actions of extensions, each time the card opens. leave(): closes the card.
 * isMenu(node): whether the node is in a menu that a section opened, which lies outside the card. closeMenus(): closes them.
 * Returns {add(section), paint(), paintScopes(), isMenu, closeMenus}. A section is {title, scope, box, paint}. scope: which chats it
 * changes, or a function that tells it. paint() runs before the card shows. add() returns the way back, and the last added one is the first.
 */
module.exports = function createChatOptions({place,actions,rows,leave,isMenu,closeMenus}) {
  const sections = new Map();
  let shown = [];

  function paintActions() {
    for (const button of shown) button.remove();
    shown = rows().map(({name,run}) => {
      const button = Object.assign(document.createElement('button'),{type:'button',title:name,textContent:name});
      button.onclick = () => {
        leave();
        run();
      };
      return button;
    });
    actions.prepend(...shown);
  }
  const paintScopes = () => {for (const {name} of sections.values()) name()};
  return {
    add({title,scope,box,paint}) {
      const part = document.createElement('div');
      const chats = document.createElement('span'),name = () => {chats.textContent = ` · ${typeof scope === 'function' ? scope() : scope}`};
      part.innerHTML = '<h2></h2>';
      part.firstChild.append(title,chats);
      name();
      part.append(box);
      place.prepend(part);
      sections.set(part,{paint,name});
      return () => {
        sections.delete(part);
        part.remove();
      };
    },
    paint() {
      paintActions();
      paintScopes();
      for (const {paint} of sections.values()) paint?.();
    },
    paintScopes,isMenu,closeMenus
  };
};
module.exports.css = `
#chatSections>div,#chatActions {padding-top:12px;border-top:1px solid var(--divider)}
#chatSections {display:grid;gap:12px}
#chatSections:empty {display:none}
#chatSections h2 {margin:0 0 10px;font-size:13.2px;line-height:19px;font-weight:600}
#chatSections h2 span {font-weight:400;color:var(--muted)}
#chatSections .button-plate {--plate-gap:0px;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr)}
#chatSections .button-plate>button {height:32px}
#chatSections .button-plate>[aria-pressed=true] {font-weight:600}
#chatActions {display:flex;flex-wrap:wrap;gap:8px}
#chatActions>button {min-height:32px;padding:0 12px;border-radius:6px;background:var(--raised-fill);box-shadow:var(--raised-edge);cursor:pointer}
#chatActions>button:hover {background:var(--raised-hover)}
#chatActions>button:active {background:var(--sunken-fill);box-shadow:var(--sunken-edge)}
`;
