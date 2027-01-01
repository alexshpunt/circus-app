// Settings → Extensions: a switch for each extension, the built-in ones first.
const {createExample} = require('settings/examples');

/** list: returns [{name, title, example}], see extensions/bundle.mjs. icon, textIcon: draw an icon by its name. */
module.exports = function createExtensionSettings({list,switches,esc,toast,icon,textIcon}) {
  // The styles of an extension that is off are not in the page, so its example brings them.
  function exampleOf({example,name}) {
    let box = '';
    const show = (html, css) => { box = createExample('chat',`<style>${css}</style>${html}`); };
    if (example) new Function('circus',`${example}\n//# sourceURL=/extensions/${name}/example.js`)({show,icon,textIcon});
    return box;
  }
  const box = document.createElement('div');
  box.innerHTML = `<h2>Extensions</h2>
    <p>An extension adds something to the window, and its package can also give the agent a tool. Off removes it from all chats. An example shows what you see of it.</p>
    <div class="settings-extensions settings-with-examples settings-card"></div>`;
  const rows = box.querySelector('.settings-extensions');
  rows.onchange = ({target}) => {
    switches.set(target.dataset.extension,target.checked).catch(error => toast(`The settings were not saved: ${error.message}`));
  };
  function paint() {
    const html = list().map(({name,title}) =>
      `<label class="settings-switch"><input type="checkbox" data-extension="${esc(name)}"><span>${esc(title)}</span></label>`).join('');
    if (rows.shown !== html) {
      rows.innerHTML = rows.shown = html;
      list().forEach((extension,at) => rows.children[at].append(exampleOf(extension)));
    }
    for (const field of rows.querySelectorAll('input')) field.checked = switches.isOn(field.dataset.extension);
  }
  return {id:'extensions',group:'Chat',name:'Extensions',icon:'Puzzle piece',box,paint,known:() => true};
};
