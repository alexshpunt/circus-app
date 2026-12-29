// Examples in the settings: what the user gets with each value of a setting. They have the styles of the real place in a
// shadow root, because those need ids such as #main. Nothing in an example acts or takes the focus.
const SIDEBAR = `${require('sidebar/styles')}${require('agents/row-styles')}${require('sidebar/helper-styles')}
  nav {position:relative;height:auto;border:0;background:none} nav>#tree#tree {display:block;padding:8px} nav>.confirm {width:100%;max-width:none}`;
const CHAT = ':host {font:13.2px/18.7px "Segoe UI",system-ui,sans-serif;color:var(--text)} #main,#chat {display:block;position:static;height:auto;min-height:0;padding:0;overflow:visible;background:none} audio {display:block;width:300px;max-width:100%} #main .summarized>time:empty {display:none}';
const sheets = {};
// An extension that starts later brings more styles for the chat.
let chatStyles = () => [...document.querySelectorAll('style')].map(({textContent}) => textContent).join('\n');
function sheetOf(place) {
  const css = place === 'sidebar' ? SIDEBAR : chatStyles() + CHAT;
  if (sheets[place]?.css === css) return sheets[place].sheet;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  sheets[place] = {css,sheet};
  return sheet;
}

/** place: 'sidebar' or 'chat', whose styles the markup needs. */
function createExample(place, html) {
  const box = document.createElement('div');
  box.className = 'example in-'+place;
  box.inert = true;
  // Closed, because nothing that looks for a button or a text of the page may find those of an example.
  const root = box.attachShadow({mode:'closed'});
  root.adoptedStyleSheets = [sheetOf(place)];
  root.innerHTML = place === 'sidebar' ? `<nav>${html}</nav>` : `<div id="main" class="flat"><div id="chat">${html}</div></div>`;
  return box;
}

let groups = 0;
/**
 * All values of a setting next to each other. options: [{value, name, html}], or a function that gives them. The examples
 * come with the first show(), so a start of the window does not wait for them. choose(value): a press on an example takes
 * it. Without choose they only show the difference, and another control has the choice.
 * Returns {box, show(value, isOff)}.
 */
function createExamples({label,place,options,choose,width = 240}) {
  const box = document.createElement('fieldset'),group = 'examples-'+ ++groups;
  box.className = 'examples';
  box.style.setProperty('--example-width',width+'px');
  box.innerHTML = '<legend></legend>';
  box.firstChild.textContent = label;
  let items;
  const draw = () => (typeof options === 'function' ? options() : options).map(({value,name,html}) => {
    const item = document.createElement(choose ? 'label' : 'div'),caption = document.createElement('span');
    item.className = 'example-choice';
    caption.className = 'example-name';
    caption.append(name);
    if (choose) {
      item.title = name;
      const field = Object.assign(document.createElement('input'),{type:'radio',name:group,value});
      field.onchange = () => choose(value);
      caption.prepend(field);
    } else caption.insertAdjacentHTML('beforeend','<small>In use now</small>');
    item.append(createExample(place,html),caption);
    return {value,item};
  });
  return {box,show(now, isOff = false) {
    if (!items) {
      items = draw();
      box.append(...items.map(({item}) => item));
    }
    box.disabled = isOff;
    for (const {value,item} of items) {
      item.classList.toggle('chosen',value === now);
      const field = item.querySelector('input');
      if (field) field.checked = value === now;
    }
  }};
}

const css = `
.examples {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(var(--example-width),100%),1fr));gap:12px 16px;min-width:0;margin:0;padding:0;border:0}
.examples legend {margin-bottom:8px;padding:0}
.example-choice {display:grid;grid-template-rows:1fr auto;gap:8px;min-width:0}
label.example-choice {cursor:pointer}
.example {min-width:0;overflow:hidden;border-radius:8px;background:var(--bg);box-shadow:0 0 0 1px var(--divider)}
.example.in-sidebar {background:var(--sidebar-paper)}
.example.in-chat {padding:12px}
label.example-choice:hover>.example {box-shadow:0 0 0 1px var(--muted)}
.example-choice.chosen>.example {box-shadow:0 0 0 2px var(--chosen-ink)}
.example-choice:has(:focus-visible)>.example {outline:2px solid var(--row-focus);outline-offset:3px}
.example-name {display:flex;align-items:center;gap:8px;min-width:0}
.example-name input {flex:none;width:16px;height:16px;margin:0;accent-color:var(--chosen-ink);cursor:pointer}
#settings .example-name input:focus-visible {outline:none}
.example-name small {margin-left:auto;color:var(--muted);font-size:13px}
.example-choice:not(.chosen) small {visibility:hidden}
.examples:disabled .example-choice {opacity:.6;cursor:default}
`;
/** The page of the UI kit has no styles of the chat, so it gives them. */
const takeStyles = css => { chatStyles = () => css; };
module.exports = {createExample,createExamples,takeStyles,css};
