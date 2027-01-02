// The one way to choose a folder: for a new chat, for a project and for a new project. A menu with the last folders on
// the machine, and below them the dialog that finds any other one: that of the system for this computer, and our own for
// other machines.
const createRowMenu = require('row-menu');
const createDialog = require('folders/dialog');
const belowButton = require('below-button');

/**
 * root: the place of the menu and the dialog. page: its window. folders: see folders/source.
 * Returns open({at,button,machine,current,start,automatic,choose}). at: the element that the menu stands at. button:
 * the same when a press on it opened the menu, so that the next press closes it. start: where the dialog opens when
 * there is no current folder. automatic: the folder that Circus takes without a choice. The first row shows it, and
 * choose() gets '' then.
 */
module.exports = function createFolderMenu({root,page = window,folders}) {
  const menu = createRowMenu({root,name:'folder-menu'}),find = createDialog({root,folders});

  async function findOther(options) {
    const chooseInSystem = folders.systemDialog(options.machine);
    if (!chooseInSystem) return find(options);
    let path;
    try {
      path = await chooseInSystem(options.start);
    } catch (error) {
      console.error('The folder dialog of the system did not open:',error);
      return find(options);
    }
    if (path) options.choose(path);
  }

  /** The rows of the menu. A sheet of a phone has them next to the computers. */
  function rowsOf({machine = folders.here,current,start,automatic,choose}) {
    const take = path => {
      folders.use(machine,path);
      choose(path);
    };
    const recent = folders.recent(machine).filter(path => !automatic || path !== '~');
    // A folder that was set long ago is not among the last ones.
    if (current && !recent.includes(current)) recent.unshift(current);
    return [
      ...(automatic ? [{name:'Automatic',path:folders.wholeHome(automatic,machine),chosen:!current,run:() => choose('')}] : []),
      ...recent.map(path => ({name:path,isPath:true,chosen:path === current,run:() => take(path)})),
      ...(automatic || recent.length ? [{}] : []),
      {name:'Choose Folder…',run:() => findOther({machine,start:current || start,choose:take})}
    ];
  }
  function open({at,button,...options}) {
    if (menu.isOpen()) return menu.close();
    menu.open(rowsOf(options),belowButton(at,page),button);
  }
  return Object.assign(open,{rowsOf});
};
module.exports.css = require('folders/styles');
