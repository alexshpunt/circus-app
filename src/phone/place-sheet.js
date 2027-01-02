// Where a new chat on a phone works: one button with its folder and its computer, and one sheet to choose both or to open an earlier session.
const escape = text => String(text).replace(/[&<>"]/g,char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[char]);

/**
 * row: the row below the field. machines(): [{name, desc, off, chosen, run}]. folder(): its name as the user sees it.
 * folders(): the rows of the folder menu, see folders/index.js. openSession(): the list of the earlier sessions.
 * Returns paint(), which every change of these calls.
 */
module.exports = function createPlaceSheet({Pop,row,icon,machines,folder,folders,openSession}) {
  const button = Object.assign(document.createElement('button'),{className:'chip phone-choice launcher',title:'Folder and computer'});
  row.append(button);
  let root,rows = [],shown;

  function paintSheet() {
    rows = [];
    const rowOf = item => {
      const name = item.isPath ? `<span class="name path"><bdi dir="ltr">${escape(item.name)}</bdi></span>` : `<span class="name">${escape(item.name)}</span>`;
      return `<button type="button" class="pop-row${item.chosen ? ' chosen' : ''}" ${item.chosen === undefined ? '' : `role="radio" aria-checked="${item.chosen}"`}
        data-n="${rows.push(item) - 1}" title="${escape(item.name)}" ${item.off ? 'disabled' : ''}>${name}${item.desc ? `<span class="key">${escape(item.desc)}</span>` : ''}</button>`;
    };
    const part = (name,items) => `<div role="group" aria-label="${name}"><div class="pop-head">${name}</div>${items.filter(({name}) => name).map(rowOf).join('')}</div>`;
    const all = machines();
    const html = (all.length > 1 ? part('Computer',all) : '') + part('Folder',folders()) + part('Or go on',[{name:'Open Session…',run:openSession}]);
    if (html === shown) return;
    shown = html;
    root.innerHTML = html;
  }
  const view = {
    className:'place-sheet',
    mount(element) {
      root = element;
      shown = undefined;
      root.setAttribute('aria-label',button.title);
      paintSheet();
    },
    key:() => false
  };
  button.onclick = () => {
    Pop.open({anchor:button,view});
    root.onclick = event => {
      const item = rows[event.target.closest('button:enabled')?.dataset.n];
      if (!item || Pop.anchor !== button) return;
      // A row that is not one of several leads to another window.
      if (item.chosen === undefined) Pop.close(true);
      item.run();
    };
  };

  return function paint() {
    const path = folder(),name = path.replace(/[\\/]+$/,'').split(/[\\/]/).pop() || path,machine = machines().find(({chosen}) => chosen)?.name;
    button.innerHTML = `${icon('folder')}<span class="name">${escape(name)}</span>${machine ? `<span class="more">· ${escape(machine)}</span>` : ''}`;
    button.setAttribute('aria-label',[path,machine].filter(Boolean).join(', '));
    if (Pop.isOpen() && Pop.anchor === button) paintSheet();
  };
};
