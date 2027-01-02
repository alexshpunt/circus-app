// What is open in the work of a chat and has no row of its own there, such as a file, a web page or a terminal. A phone has no row of tabs.
const ownColors = require('own-colors'),{cross} = require('cross');

/** rows(): [{key, name, icon, closing}], closing: the words of its cross. open(key), close(key). */
module.exports = function createOpenTabs({view,rows,open,close,composerIcon}) {
  const list = Object.assign(document.createElement('div'),{className:'view-rows open-rows'});
  list.setAttribute('role','group');
  list.setAttribute('aria-label','Open');
  view.querySelector('.view-rows').before(list);
  function paint() {
    const all = rows();
    list.hidden = !all.length;
    list.replaceChildren(...all.map(({key,name,icon,closing}) => {
      const row = Object.assign(document.createElement('div'),{className:'open-row'});
      row.innerHTML = `<button class="view-row">${ownColors(composerIcon(icon))}<span></span></button><button class="icon-button">${cross}</button>`;
      const [main,shut] = row.children;
      main.querySelector(':scope>span:last-child').textContent = name;
      shut.title = closing;
      shut.setAttribute('aria-label',closing);
      main.onclick = () => open(key);
      shut.onclick = () => {
        close(key);
        paint();
      };
      return row;
    }));
  }
  return paint;
};
