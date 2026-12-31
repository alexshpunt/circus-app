// Files: the documents of the agent and any file of the project in the side panel, with comments as in Changes.
// The tree chooses the file, and a viewer shows it (viewer.js).
const {rowsOf,artifactRows,createTree} = require('files/tree');
const {findPlace} = require('contents/places');
const {readView} = require('panel-find/parts');
const {shown,folderOf,inside,isFull} = require('links/names');
const {createBreadcrumbs} = require('breadcrumbs');
// The least width of the panel that has room for the tree next to the file.
const TREE_ROOM = 660;
// The width for the work with a filter: the tree and a wide view of the file.
const FILTER_ROOM = 960;

/** `viewers` is what files/viewer.js gives. `files` are those of the sample project. A real chat has `disk` in their place (files/disk.js).
 * `shownFiles()` gives the paths of the files that its answers show, the newest first. */
module.exports = function startFiles({viewers,files = [],disk,shownFiles = () => [],artifacts,options,save,panels,composerIcon,steps,openWith,filters,Pop,projectName}) {
  const {fileName,counted,esc} = steps;
  const styles = document.createElement('style');
  styles.textContent = require('files/styles');
  document.head.append(styles);

  const root = document.createElement('section');
  root.id = 'docFiles';
  root.className = 'no-file';
  root.hidden = true;
  root.setAttribute('aria-label','Files');
  root.innerHTML = viewers.markup(`<button type="button" class="files-toggle icon-button" aria-expanded="false" title="File tree" aria-label="File tree">${composerIcon('folder')}</button>
    <div class="file-path"><span></span></div>
    <div class="open-with button-plate" role="group" aria-label="Open in another app"></div>`,'<nav class="file-tree" aria-label="Project files" hidden></nav>');
  const find = selector => root.querySelector(selector);
  const toggle = find('.files-toggle'), treeBox = find('.file-tree'), pathBox = find('.file-path');
  const crumbs = createBreadcrumbs({Pop,leads:true});
  crumbs.element.setAttribute('aria-label','Folders of the file');
  pathBox.prepend(crumbs.element);
  new ResizeObserver(() => crumbs.fit()).observe(pathBox);

  const made = (artifacts?.documents || []).map(({name,...file}) => ({path:name,...file}));
  const rows = [...artifactRows(made),...rowsOf(files,{all:false})];
  // What the machine knows about the folder of the chat.
  let folder, place;
  const viewer = viewers.create({root,isHome:true,changed:drawHead,looked,restore,
    isShown:() => root.isConnected && panels.shows(root.id),
    bring({file}) {
      tree.choose(file);
      tree.mark(file);
      openPanel();
    },
    counted:() => tree.counts(file => notes.annotations.filter(note => viewer.fileOf(note).file === file).length)});
  const {notes,docs,docOf,docAt,fileAt,ready,open} = viewer;
  for (const {file} of rows) if (file) viewer.addDoc(file);

  // Artifacts of a real chat, above its project.
  let shownRows = [],projectRows = [];
  const source = disk && require('files/disk-tree')({disk,fileOf:fileAt,change(next) {
    projectRows = next;
    tree.setRows([...shownRows,...projectRows]);
  }});
  const tree = createTree({element:treeBox,rows,source,show:choose,leave:() => treePlace.leave(),composerIcon,esc,label:'Project files',folded:true,
    filters,fileAt:disk ? fileAt : path => docAt(path)?.file});
  filters.connect(() => {
    tree.readFilters();
    drawHead();
    // A list can identify a restored script after Files has already shown its text.
    const doc = viewer.current();
    if (doc?.kind && doc.kind !== 'added' && filters.lookOf(doc.name)) viewer.look();
  },({name}) => {
    openView();
    tree.filterBy(name);
    treePlace.show();
    panels.widen(FILTER_ROOM);
  });
  const paintOpen = openWith.button(find('.open-with'),() => viewer.current()?.file,() => folder);
  openWith.rows(treeBox,tree,undefined,disk && (row => disk.find(row.path)));
  require('files/double-press')({box:treeBox,fileAt:target => tree.rowOf(target)?.file,
    run:async file => openWith.openDefault(disk ? {...file,facts:await disk.find(file.path)} : file)});
  const treePlace = require('files/tree-place')({root,toggle,box:treeBox,tree:() => tree,options,name:'projectTree',save,
    room:() => TREE_ROOM,full:() => !viewer.current()});

  function openPanel() {
    if (!root.isConnected) document.getElementById('documents').append(root);
    panels.openReview(root,viewer.current()?.source || '','Files','folder',undefined,{by:'files',state:() => {
      const doc = viewer.current();
      return {path:doc?.isText ? undefined : doc?.name,only:tree.filteredBy()};
    }});
  }
  function openView() {
    openPanel();
    viewer.refreshHead();
    notes.refresh();
  }
  // The search of the panel names the file and not the tab.
  panels.addToSearch({name:'Files',owns:key => key === root.id,read() {
    const doc = viewer.current();
    if (!doc || !document.getElementById('tab-' + root.id)) return [];
    return [{name:fileName(doc.name),note:shown(folderOf(doc.name)),icon:'file',lines:() => readView(doc.page),open:openView}];
  }});
  function drawHead() {
    const doc = viewer.current();
    root.classList.toggle('no-file',!doc);
    toggle.disabled = !doc;
    drawPath(doc);
    paintOpen();
    treePlace.place();
  }

  /** The project, the folders and the name of the file. A file from another place has its path in one piece. */
  function drawPath(doc) {
    const project = disk ? fileName(folder?.path ?? '') : projectName,isOther = !!doc && isFull(doc.name),name = pathBox.lastElementChild;
    const folders = doc && !isOther ? folderOf(doc.name).split('/').filter(Boolean) : [];
    crumbs.show(!doc || isOther || !project ? [] : [{name:project,title:'Go to the top of the tree',open:() => goTo('')},
      ...folders.map((name,index) => ({name,title:'Go to this folder in the tree',open:() => goTo(folders.slice(0,index + 1).join('/'))}))]);
    name.textContent = !doc ? project : filters.lookOf(doc.name)?.name ?? (isOther ? shown(doc.name) : fileName(doc.name));
    name.title = doc ? shown(doc.name) : '';
    crumbs.fit();
  }
  function goTo(path) {
    treePlace.show();
    tree.goTo(path);
  }

  // The comments from before, and the question that the example has.
  function restore() {
    if (!notes.isOn()) return;
    if (made.length) notes.annotations.push(artifacts.question(ready(docs[0])));
    for (const mark of notes.documents.entries()) {
      if (disk) {
        viewer.keep(mark);
        continue;
      }
      const entry = docs.find(({name}) => name === mark.artifact);
      // The same file can have a comment in Changes.
      if (!entry || mark.anchor?.rows && !mark.anchor.file) continue;
      ready(entry);
      const note = findPlace(entry,mark);
      if (note) notes.annotations.push(Object.assign(note,{mark,text:mark.sent ? '' : mark.comment},!note.pin && {source:entry.placeOf(note.scope)}));
    }
  }
  /** Puts the files of the answers into the tree. Rows that are still there stay as they are. */
  function showArtifacts() {
    const paths = [...new Set(shownFiles().map(path => inside(path,folder?.path)))];
    const [group,...old] = shownRows;
    if (paths.length === old.length && paths.every((path,index) => path === old[index].path)) return;
    const known = new Map(old.map(row => [row.path,row]));
    const [box,...fresh] = artifactRows(paths.map(fileAt));
    const parents = [group ?? box];
    shownRows = !box ? [] : [parents[0],...fresh.map(({path,file}) =>
      known.get(path) ?? {name:fileName(path),path,within:shown(folderOf(path)),file,parents})];
    tree.setRows([...shownRows,...projectRows]);
  }
  async function looked() {
    showArtifacts();
    if (place !== disk.place()) await enter();
    if (!treeBox.hidden) await source.renew();
  }
  // The chat has a folder now, or another one.
  async function enter() {
    const next = disk.place();
    // The tree says why it is empty. The next look tries again.
    const found = await disk.find('.').catch(() => null);
    if (!found) return;
    folder = found;
    place = next;
    source.reset();
    showArtifacts();
    if (viewer.current()) source.reach(viewer.current().file);
    drawHead();
  }
  if (disk) treeBox.querySelector('input').addEventListener('focus',source.forgetNames);
  function choose(file) {
    const next = docOf(file);
    if (next !== viewer.current()) open(next);
    treePlace.chosen(viewer.current().page);
  }

  if (made.length) document.getElementById('chat').addEventListener('click',event => {
    const href = event.target.closest('a')?.getAttribute('href'), next = href && docs.find(({file}) => file.href === href);
    if (!next) return;
    event.preventDefault();
    open(next);
  });

  viewer.refreshHead();
  restore();
  notes.refresh();
  panels.offer({name:'Files',icon:'folder',facts:[made.length && counted(made.length,'artifact'),!disk && counted(files.length,'file')].filter(Boolean).join(' · '),open:openView});
  if (made.length) open(docs[0]);
  panels.returns('files',({path,only}) => {
    openView();
    tree.filterBy(only);
    const entry = path && docAt(path);
    if (entry) open(entry);
  });
  return {
    ...viewer,
    /** Files can show the comments of each file on the disk, also those from a view that is gone. */
    canTake:mark => !!disk && !!mark.disk,
    /** Opens a file that a link names: `path` in the project, or the full one with `project`. */
    openFile({path,project,line}) {
      const entry = docAt(inside(path,project));
      if (entry) open(entry,{line});
      return !!entry;
    }
  };
};
