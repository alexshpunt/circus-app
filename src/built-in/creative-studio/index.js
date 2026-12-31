// Creative Studio: animations, 3D models, pictures and sounds that scripts make. Files shows a script as what it makes, with the
// icon of its kind, and has a button for these files only.
const {icons} = require('./icons.js');
const samples = require('./samples.js');
const styles = require('./styles.js');
const {createView,pictureOf} = require('./viewer.js');
const KINDS = {anim:'Animation','3d':'3D model','2d':'Picture',sound:'Sound',motion:'Animation'};

module.exports = function showStudio(circus) {
  let store;
  circus.addStyles(styles);
  const works = () => store?.worksOf(circus.chat.id) ?? [];
  /** The work whose main script a path in Files is. */
  const workAt = path => {
    const full = store?.shorten(path);
    return works().find(({at,path}) => at === full || path === full);
  };
  /** In the list of the filter, a picture stands in place of its folder. */
  const placeOf = ({tool,at}) => tool === '2d' ? at.replace(/\/[^/]+$/,'') : at.replace(/\.js$/,'');
  const filter = circus.addFileFilter({name:'Assets',icon:icons.studio,
    files:() => works().map(work => ({path:work.at,name:work.name.split('/').at(-1),kind:KINDS[work.tool],icon:icons[work.tool],place:placeOf(work)})),
    note() {
      if (store?.error) return 'The assets did not come: ' + store.error.message;
      return !store || store.isReading ? 'Looking for the assets…' : 'There are no assets in this folder yet.';
    }});

  const inFiles = new Set();
  const comments = circus.addComments({knows:() => false,picture:([mark]) => pictureOf(mark,{name:mark.artifact}),open() {}});
  circus.addFileKind({picks:false,matches:path => !!workAt(path),draw(box, {path,review}) {
    for (const view of inFiles) if (!view.root.isConnected) {
      view.remove();
      inFiles.delete(view);
    }
    box.classList.add('studio-file');
    const file = workAt(path);
    if (circus.chat.isDemo) return samples.draw(box,file);
    const view = createView({comments,kit:circus.kit},file,{need:run => store.needViewer(file.folder,run),show:() => true,isShown:() => box.checkVisibility(),review});
    inFiles.add(view);
    box.replaceChildren(view.root);
    return {places:view.places,refresh:view.paint};
  }});

  circus.fromWindow(value => {
    store = value;
    filter.update();
    if (store.takeTarget(circus.chat.id)) filter.show();
  });
  circus.addMenuRows(() => works().length ? [{name:'Work in Creative Studio',run:filter.show}] : []);
};
